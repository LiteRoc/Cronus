import mongoose from 'mongoose';
import { decisions, monthPattern, validDecision } from '../services/expectedBilling.js';

const { Schema } = mongoose;
const reference = { type: Schema.Types.ObjectId, required: true };
const evidence = { type: String, required: true, trim: true };
const month = { type: String, match: monthPattern, required: true };

const decision = new Schema({
  assetId: reference,
  from: month,
  // Explicit null means confirmed open. An omitted end is unresolved.
  until: { type: String, match: monthPattern },
  state: { type: String, required: true, enum: decisions },
  annualCents: { type: Number, min: 0, validate: Number.isSafeInteger },
  reason: evidence,
  evidence,
  decidedBy: reference,
  decidedAt: { type: Date, required: true },
}, { _id: false, strict: 'throw' });

const revision = new Schema({
  approvedBy: reference,
  approvedAt: { type: Date, required: true },
  evidence,
  confirmedMonths: { type: [month], default: [] },
  inventoryKey: String,
  action: { type: String, enum: ['decision', 'confirm'] },
  effectiveMonth: { type: String, match: monthPattern },
  changedAsset: Schema.Types.ObjectId,
  invoiceChecks: [{ _id: false, month, fingerprint: String, evidence,
    status: { type: String, enum: ['complete', 'no-recurring'] } }],
  items: { type: [decision], required: true, default: undefined,
    validate: { validator: items => items.every(item => item && validDecision(item)),
      message: 'Invalid pricing period, evidence or annual charge' } },
}, { strict: 'throw' });

// The admin writer appends complete revisions with optimistic version checks.
const schedule = new Schema({
  facilityId: { ...reference, immutable: true },
  contractId: { ...reference, immutable: true },
  revisions: { type: [revision], required: true, validate: rows => rows.length > 0 },
}, { collection: 'equipmentBillingSchedules', strict: 'throw',
  optimisticConcurrency: true, autoCreate: false, autoIndex: false });
schedule.index({ facilityId: 1, contractId: 1 }, { unique: true });

export default mongoose.model('EquipmentBillingSchedule', schedule);
