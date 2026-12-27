import { resolveAuthorizedFacilityId } from '../../middleware/tenantScope.js';

const messages = new Map([
  [400, 'Invalid financial request'], [401, 'Authentication required'],
  [403, 'Financial access denied'], [404, 'Record unavailable'],
  [409, 'Financial request conflict'], [503, 'Financial service unavailable'],
]);

export class FinancialError extends Error {
  constructor(status) {
    super(messages.get(status));
    this.status = status;
  }
}

export function check(condition, status = 400) {
  if (!condition) throw new FinancialError(status);
}

export function identifier(value, status = 400) {
  check(typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value), status);
  return value.toLowerCase();
}

// Future route adapter. Do not serialize driver, validation or provider errors.
export function financialHandler(operation) {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      return res.json(await operation(req));
    } catch (error) {
      const status = error instanceof FinancialError ? error.status : 503;
      return res.status(status).json({ error: messages.get(status) });
    }
  };
}

async function grant(req, actor, facilityId, write, denied) {
  const headers = { 'x-facility-id': facilityId, 'x-cronus-grant-scope': 'investigation' };
  try {
    resolveAuthorizedFacilityId({ user: req.user, headers });
  } catch {
    throw new FinancialError(denied);
  }
  let result;
  try {
    result = await req.core.get('/auth/financial-access', { headers, timeout: 4000, maxRedirects: 0 });
  } catch (error) {
    result = error.response;
  }
  check(![401, 403, 404].includes(result?.status), denied);
  check(result?.status === 200, 503);
  const data = result.data;
  check(data?.actorId === actor && data.facilityId === facilityId &&
    (data.access === 'editor' || (!write && data.access === 'viewer')), denied);
  return identifier(data.organizationId, denied);
}

// Additional sites must come from stored scope or a server-resolved workspace.
// A selected site is mandatory even for administrators. No cross-request cache.
export async function authorize(req, flags, write = false) {
  const actor = identifier(req.user?.id, 401);
  const selected = identifier(req.headers?.['x-facility-id']);
  check(flags.reads === true && (!write || flags.writes === true), 403);
  check(req.user.role && req.user.role !== 'qa' && (!write || req.user.role === 'admin'), 403);
  const organizationId = await grant(req, actor, selected, write, 403);
  async function verify(sites) {
    check(Array.isArray(sites) && sites.length > 0, 404);
    const ids = Array.from(sites, value => identifier(String(value), 404)).sort();
    check(ids.includes(selected) && new Set(ids).size === ids.length, 404);
    for (const site of ids) {
      if (site !== selected) check(await grant(req, actor, site, write, 404) === organizationId, 404);
    }
    if (write && ids.length > 1) check(flags.sharedWrites === true, 403);
    return ids;
  }
  return { actor, selected, organizationId, verify };
}
