const User = require('../models/User');

const validId = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);

// Always resolve the current account. A role, cached login or client-supplied
// permission is never a financial grant.
async function resolveAccess(req) {
  const actor = req.user?.id;
  const selected = req.headers['x-facility-id'];
  if (!validId(actor) || !validId(selected)) return null;
  const facilityId = selected.toLowerCase();
  const account = await User.findById(actor)
    .select('role facilities facilityId +financialAccess').lean();
  if (!account || account.role !== req.user.role || account.role === 'qa') return null;
  const assigned = [account.facilityId, ...(account.facilities || [])]
    .some(id => String(id) === facilityId);
  if (account.role !== 'admin' && !assigned) return null;
  const access = ['viewer', 'editor'].includes(account.financialAccess)
    ? account.financialAccess : 'none';
  return { actorId: String(account._id), facilityId, access };
}

async function financialAccess(req, res) {
  res.set('Cache-Control', 'private, no-store');
  try {
    const decision = await resolveAccess(req);
    return decision ? res.json(decision) : res.sendStatus(403);
  } catch {
    return res.sendStatus(503);
  }
}

module.exports = { financialAccess, resolveAccess };
