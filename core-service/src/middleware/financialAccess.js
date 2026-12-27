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
  const grant = { actorId: String(account._id), facilityId, access };
  if (req.headers['x-cronus-grant-scope'] !== 'investigation') return grant;
  if (access === 'none') return null;
  const Facility = require('../models/Facility');
  const site = await Facility.findById(facilityId).select('organizationId').lean();
  if (!site?.organizationId || !validId(String(site.organizationId))) return null;
  // Global admins still need an account assignment in this organization.
  if (!assigned && !await Facility.exists({
    organizationId: site.organizationId,
    _id: { $in: [account.facilityId, ...(account.facilities || [])].filter(Boolean) },
  })) return null;
  return { ...grant, organizationId: String(site.organizationId) };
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
