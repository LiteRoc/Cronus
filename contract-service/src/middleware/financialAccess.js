import { resolveAuthorizedFacilityId } from './tenantScope.js';
import { currentGrant } from './currentGrant.js';

const pick = (record, fields) => Object.fromEntries(fields.split(' ').filter(k => record?.[k] !== undefined)
  .map(k => [k,record[k]]));
function operationalContract(row) {
  return {
    ...pick(row, '_id contractNumber facilityId name type status startDate endDate coveredAssets coverage serviceProviderType serviceProviderId linkedVendor linkedCustomer'),
    vendorLinks: (row.vendorLinks || []).map(link => pick(link,
      '_id vendorId nameSnapshot vendorName coverageType startDate endDate datesUnverified coveredAssetIds cancelled renewedFrom')),
    amendments: [],
  };
}
function operationalView(body) {
  if (Array.isArray(body)) return body.map(operationalContract);
  if (!body.contract) return operationalContract(body);
  return {
    contract: operationalContract(body.contract),
    assets: (body.assets || []).map(a => pick(a,'_id ctrlNumber manufacturer model serialNumber status departmentId')),
    workOrders: pick(body.workOrders,'totalYTD avgResponseTimeHours openCount closedCount'),
    pmSummary: pick(body.pmSummary,'compliancePercent dueThisYear completedThisYear overdue'),
    parts: pick(body.parts,'totalUsed'),
    labor: pick(body.labor,'hoursYTD'), travel: pick(body.travel,'hoursYTD'),
    workOrdersList: (body.workOrdersList || []).map(w => pick(w,'_id workOrderNumber assetId status requestDate completionDate workOrderType')),
  };
}

export function requireFinancialAccess(level) {
  if (!['operational','viewer','editor'].includes(level)) throw new Error('Invalid financial permission');
  return async (req,res,next) => {
    res.set('Cache-Control','private, no-store');
    let facilityId, access = 'none';
    if (level !== 'operational' && !/^[a-f0-9]{24}$/i.test(req.headers['x-facility-id'] || '')) {
      return res.sendStatus(req.path.endsWith('/value') ? 403 : 400);
    }
    if (req.headers['x-facility-id']) {
      try { facilityId = resolveAuthorizedFacilityId(req); }
      catch { return res.sendStatus(403); }
      try { access = await currentGrant(req, facilityId); }
      catch (error) {
        if (level !== 'operational') return res.sendStatus([401,403].includes(error.response?.status) ? 403 : 503);
      }
    }
    if (access === 'editor' || (access === 'viewer' && level !== 'editor')) {
      req.financialScope = { facilityId, access };
    } else if (level === 'operational') {
      const json = res.json.bind(res);
      res.json = body => json(res.statusCode >= 400 ? { error:'Contract unavailable' } :
        operationalView(JSON.parse(JSON.stringify(body))));
    } else return res.sendStatus(403);
    return next();
  };
}
