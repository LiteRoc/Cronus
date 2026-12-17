export class BillingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const categories = ['recurring', 'adjustment', 'service', 'pass-through', 'parts', 'project', 'other', 'unclassified'];
function check(ok, message, status) {
  if (!ok) throw new BillingError(message, status);
}
function fields(value, allowed) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(k => allowed.includes(k)), 'Unexpected billing fields.');
}
function text(value = '', limit = 200, required = false) {
  check(typeof value === 'string' && value.length <= limit && (!required || value.trim()),
    'Check required text and field lengths.');
  return value.trim();
}
function day(value, required = false) {
  const date = text(value, 10, required);
  if (date) check(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date, 'Invalid calendar date.');
  return date;
}
function period(input) {
  const periodStart = day(input.periodStart), periodEnd = day(input.periodEnd);
  check((!periodStart && !periodEnd) || (periodStart && periodEnd && periodStart <= periodEnd),
    'Enter both service dates in order, or leave both blank.');
  return { periodStart, periodEnd };
}
function cents(value) {
  check(Number.isSafeInteger(value) && Math.abs(value) <= 1e12, 'Enter a valid amount in whole cents.');
  return value;
}
function parse(input, credit) {
  fields(input, ['documentNumber', 'documentDate', 'dueDate', 'periodStart', 'periodEnd', 'paymentStatus',
    'sourceSystem', 'sourceDocumentId', 'evidence', 'notes', 'documentTotalCents', 'lines']);
  const sourceSystem = input.sourceSystem ?? 'QuickBooks';
  const paymentStatus = input.paymentStatus ?? 'unknown';
  check(['QuickBooks', 'manual'].includes(sourceSystem) &&
    ['unknown', 'open', 'partial', 'paid'].includes(paymentStatus), 'Invalid source or payment status.');
  const documentDate = day(input.documentDate, true), dueDate = day(input.dueDate);
  check(!dueDate || dueDate >= documentDate, 'Due date precedes issue date.');
  const documentTotalCents = cents(input.documentTotalCents);
  check(credit ? documentTotalCents < 0 : documentTotalCents > 0, 'Invoices must be positive and credits negative.');
  check(Array.isArray(input.lines) && input.lines.length && input.lines.length <= 100, 'Enter 1 to 100 lines.');
  const lines = input.lines.map(item => {
    fields(item, ['description', 'amountCents', 'category', 'originalLineId', 'periodStart', 'periodEnd']);
    const amountCents = cents(item.amountCents);
    if (credit) {
      check(item.category === 'credit' && validId(item.originalLineId) && amountCents < 0,
        'Each negative credit must reference an original line.');
    } else {
      check(categories.includes(item.category) && !item.originalLineId &&
        (amountCents > 0 || (item.category === 'adjustment' && amountCents < 0)), 'Invalid invoice line.');
    }
    return { description: text(item.description, 300, true), category: item.category, amountCents,
      originalLineId: credit ? item.originalLineId : undefined, ...period(item) };
  });
  return { documentNumber: text(input.documentNumber, 80, true), documentDate, dueDate, ...period(input),
    paymentStatus, sourceSystem, sourceDocumentId: text(input.sourceDocumentId, 100),
    evidence: text(input.evidence, 500), notes: text(input.notes, 1500), documentTotalCents, lines };
}

function balanced(data) {
  check(data.lines.reduce((sum, line) => sum + line.amountCents, 0) === data.documentTotalCents,
    'Line amounts must match the printed total before verification.');
  check(!data.lines.some(l => l.category === 'unclassified'), 'Classify each line before verification.');
}

// MongoDB enforces uniqueness between groups. Check within a group as well.
function validateGroup(group) {
  const invoice = group.documents.find(d => d.kind === 'invoice' && d.status === 'verified');
  const remaining = new Map(invoice?.data.lines.map(l => [String(l._id), l.amountCents]));
  const keys = new Map();
  for (const doc of group.documents) {
    const data = doc.data;
    const identity = ['number:' + doc.kind + ':' + data.documentNumber.toUpperCase()];
    if (data.sourceDocumentId) identity.push(data.sourceSystem + ':' + data.sourceDocumentId.toUpperCase());
    for (const key of identity) {
      // Only revisions of the same logical document may reuse a number.
      const previous = keys.get(key);
      check(!previous || doc.supersedes?.equals(previous), 'Duplicate billing reference.', 409);
      keys.set(key, doc._id);
    }
    if (doc.kind !== 'credit' || !['draft', 'verified'].includes(doc.status)) continue;
    check(invoice, 'Void linked credits before changing the original invoice.', 409);
    for (const line of data.lines) {
      const id = String(line.originalLineId);
      check(remaining.has(id), 'Choose a line on this verified invoice.');
      if (doc.status === 'verified') {
        const balance = remaining.get(id) + line.amountCents;
        check(balance >= 0, 'Credit exceeds the remaining line balance.', 409);
        remaining.set(id, balance);
      }
    }
  }
  const net = group.documents.reduce((s, d) => s + (d.status === 'verified' ? d.data.documentTotalCents : 0), 0);
  check(net >= 0, 'Credits exceed the invoice total.', 409);
  group.keys = [...keys.keys()];
}

export function changeBilling(group, body, actor) {
  fields(body, ['action', 'version', 'documentId', 'data', 'reason']);
  const { action, version, documentId, data } = body;
  const event = { action, actor, at: new Date(), reason: text(body.reason, 500,
    action === 'void' || action === 'supersede') };
  if (group.isNew) {
    check(action === 'create' && !documentId, 'Start with a new invoice.');
    group.documents.push({ kind: 'invoice', data: parse(data, false), status: 'draft', history: [event] });
  } else {
    check(Number.isInteger(version) && group.__v === version, 'Billing changed. Refresh and retry.', 409);
    const doc = validId(documentId) && group.documents.id(documentId);
    check(doc, 'Billing document unavailable.', 404);
    const credit = doc.kind === 'credit';
    if (action === 'credit') {
      check(!credit && doc.status === 'verified', 'Choose a verified invoice.', 409);
      group.documents.push({ kind: 'credit', data: parse(data, true), status: 'draft', history: [event] });
    } else if (action === 'edit') {
      check(doc.status === 'draft', 'Only drafts can be edited.', 409);
      doc.history.push({ ...event, before: doc.data.toObject() });
      doc.data = parse(data, credit);
    } else if (action === 'verify') {
      check(doc.status === 'draft' && !data, 'Verify the saved draft.', 409);
      balanced(doc.data);
      doc.status = 'verified';
      doc.history.push(event);
    } else if (action === 'void') {
      check(['verified', 'draft'].includes(doc.status) && !data, 'Document already closed.', 409);
      doc.status = 'voided';
      doc.history.push(event);
    } else if (action === 'supersede') {
      check(doc.status === 'verified', 'Only verified documents can be superseded.', 409);
      const replacement = parse(data, credit);
      balanced(replacement);
      doc.status = 'superseded';
      doc.history.push(event);
      group.documents.push({ kind: doc.kind, status: 'verified', data: replacement, supersedes: doc._id,
        history: [{ ...event, action: 'verified replacement' }] });
    } else throw new BillingError('Unknown billing action.');
  }
  validateGroup(group);
}
