import { contractLastInstant } from './contractDates.js';
import { vendorSnapshot, vendorPeriods } from './vendorPeriods.js';
import { termWindow } from './vendorAgreements.js';
import { isPreventiveMaintenance } from './workOrderClassification.js';
import {resolveCurrentContractCoverage,resolveVendorResponsibility,inspectVendorCoverage} from './currentContractCoverage.js';
import {canonicalCosts} from './workOrderCostAdapter.js';
// src/services/contractOverviewService.js
import mongoose from "mongoose";
import Contract from "../models/Contract.js";

const laborHoursFromTimeLogs = (logs = []) => {
  if (!Array.isArray(logs)) return 0;
  // timeSpent is minutes
  return logs.reduce((sum, l) => sum + (Number(l.timeSpent || 0) / 60), 0);
};

const travelHoursFromTravelLogs = (logs = []) => {
  if (!Array.isArray(logs)) return 0;
  // travelTime is minutes
  return logs.reduce((sum, l) => sum + (Number(l.travelTime || 0) / 60), 0);
};

const asNumber = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

const daysBetweenUTC = (start, end) => {
  const s = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const e = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  return Math.max(0, Math.ceil((e - s) / (24 * 60 * 60 * 1000)));
};

const overlapDaysUTC = (rangeStart, rangeEnd, segStart, segEnd) => {
  const s = new Date(Math.max(rangeStart.getTime(), segStart.getTime()));
  const e = new Date(Math.min(rangeEnd.getTime(), segEnd.getTime()));
  if (e <= s) return 0;
  return daysBetweenUTC(s, e);
};

// Pro-rate an annual cost across a date range (simple day-based proration)
const prorateAnnualCost = (annualCost, rangeStart, rangeEnd, segStart, segEnd) => {
  const overlapDays = overlapDaysUTC(rangeStart, rangeEnd, segStart, segEnd);
  if (overlapDays <= 0) return 0;
  const daily = asNumber(annualCost, 0) / 365.25;
  return daily * overlapDays;
};

async function fetchWorkOrdersAnalytics(coreClient, assetIds, startISO, endISO) {
  if (!assetIds?.length) return [];
  const { data } = await coreClient.get("/workorders", {
    params: {
      assetIds: assetIds.join(","),
      start: startISO,
      end: endISO,
      dateField: "reportingDate",
      mode: "analytics",
    },
  });
  if (!Array.isArray(data?.items)) throw new Error('Canonical Work Order analytics unavailable');
  return data.items;
}

async function fetchAssetsBatch(coreClient, assetIds) {
  if (!assetIds?.length) return [];
  const { data } = await coreClient.post("/assets/batch", { assetIds });
  // core returns { assets: [...] }
  return data?.assets ?? [];
}

// Query each historical set only within its own inclusive request-date range.
export function vendorWindows(contract, link, from, until) {
  return vendorPeriods(link).flatMap(period => {
    const {start, end} = termWindow(period, from, until);
    if (end <= start) return [];
    return [{ assetIds: resolveVendorResponsibility(contract, period).assetIds,
      rangeStart: new Date(start), rangeEnd: new Date(end - 1) }];
  });
}

// Core analytics engine used by both contract overview + vendorLink overview
export async function buildAssetAnalyticsOverview({
  coreClient,
  assetIds,
  rangeStart,
  rangeEnd,
  laborRate,
  travelRate,
  vendorWindows,
}) {
  const workOrders = [];
  for (const window of vendorWindows ?? [{assetIds,rangeStart,rangeEnd}]) {
    workOrders.push(...await fetchWorkOrdersAnalytics(
    coreClient,
      window.assetIds,
      window.rangeStart.toISOString(),
      window.rangeEnd.toISOString()
    ));
  }

  const economic=canonicalCosts(workOrders);
  const partsUsed=workOrders.reduce((n,w)=>n+(w.partsUsed||[]).length,0);
  const laborHoursYTD=workOrders.reduce((n,w)=>n+laborHoursFromTimeLogs(w.timeLogs),0);
  const travelHoursYTD=workOrders.reduce((n,w)=>n+travelHoursFromTravelLogs(w.travelLogs),0);
  const isClosed = (wo) => {
    const status = String(wo.status || "").trim().toLowerCase();
    return (
      Boolean(wo.closedAt || wo.completionDate) ||
      status === "closed" ||
      status === "completed" ||
      status === "archived"
    );
  };

  const totalWOs = workOrders.length;
  const closedCount = workOrders.filter(isClosed).length;
  const openCount = totalWOs - closedCount;
  const avgResponse =
    totalWOs > 0
      ? Math.round(
          (workOrders.reduce((sum, wo) => sum + asNumber(wo.responseTimeHours), 0) /
            totalWOs) *
            10
        ) / 10
      : 0;

  const pmWOs = workOrders.filter(isPreventiveMaintenance);
  const completedPMs = pmWOs.filter(isClosed).length;
  const overduePMs = pmWOs.filter(
    (wo) => !isClosed(wo) && wo.dueDate && new Date(wo.dueDate) < new Date()
  ).length;
  const pmCompliance =
    pmWOs.length > 0 ? Math.round((completedPMs / pmWOs.length) * 100) : 100;

  const assetCosts=economic.assetCosts;
  const partsCost=economic.components.internalParts.total;
  const laborCostYTD=economic.components.internalLabor.total;
  const travelCostYTD=economic.components.internalTravel.total;
  const costToServeYTD=economic.scopes.directMaintenance.total;
  return {
    workOrders,
    assetCosts,
    workOrdersSummary: {
      totalYTD: totalWOs,
      avgResponseTimeHours: avgResponse,
      openCount,
      closedCount,
    },
    pmSummary: {
      compliancePercent: pmCompliance,
      dueThisYear: pmWOs.length,
      completedThisYear: completedPMs,
      overdue: overduePMs,
    },
    parts: {
      totalUsed: partsUsed,
      totalPartCost: partsCost,
    },
    labor: {
      hoursYTD: Number(laborHoursYTD.toFixed(2)),
      costYTD: laborCostYTD,
      blendedRate: null,
    },
    travel: {
      hoursYTD: Number(travelHoursYTD.toFixed(2)),
      costYTD: travelCostYTD,
      blendedRate: null,
    },
    performance: {
      economics: economic.scopes,
      costToServeYTD: costToServeYTD,
    },
  };
}

export { prorateAnnualCost };

export const getContractOverviewService = async ({
  contractId,
  tenantFilter,
  user,
  coreClient,
}) => {
  // 1) Contract
  const contract = await Contract.findOne({ _id: contractId, ...tenantFilter }).lean();
  if (!contract) return null;

  // 2) Covered assets (IDs)
  const coveredAssetsIds = resolveCurrentContractCoverage(contract).assetIds;

  // 3) Fetch work orders (Option A: by contractId + contract date range)
  const now = new Date();
  const contractStart = contract.startDate ? new Date(contract.startDate) : null;
  const contractEnd = contract.endDate ? contractLastInstant(contract) : null;

  const rangeStart = contractStart || new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0));
  const rangeEnd = contractEnd && contractEnd < now ? contractEnd : now;

  let workOrders = [];
  const { data } = await coreClient.get(`/workorders/by-contract/${contractId}`, {
    params: {
      start: rangeStart.toISOString(),
      end: rangeEnd.toISOString(),
      dateField: "reportingDate",
    },
  });

  if (!Array.isArray(data?.workOrders)) throw new Error('Canonical Work Order analytics unavailable');
  workOrders = data.workOrders;

  // 4) Fetch asset details from core-service (you already do this; keep it)
  let assets = [];
  if (coveredAssetsIds.length) {
    try {
      const { data } = await coreClient.post("/assets/batch", { assetIds: coveredAssetsIds });
      assets = Array.isArray(data) ? data : (data?.assets ?? []);
    } catch (e) {
      console.warn("assets/batch failed (overview continues):", e?.response?.data ?? e.message);
      assets = [];
    }
  }

  // 5) Metrics

  const economic=canonicalCosts(workOrders);
  // Work Order Stats
  const totalWOs = workOrders.length;


  const last30Days = workOrders.filter(
    (wo) => new Date(wo.requestDate ?? wo.completionDate) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  ).length;

  const openCount = workOrders.filter(
    (wo) => wo.status !== "Completed" && wo.status !== "Archived"
  ).length;
  const closedCount = workOrders.filter(
    (wo) => wo.status === "Completed"
  ).length;

  const avgResponse =
    totalWOs > 0
      ? Math.round(
          (workOrders.reduce((s, w) => s + (w.responseTimeHours || 0), 0) / totalWOs) * 10
        ) / 10
      : 0;

  // PM Summary
  const pmWOs = workOrders.filter(isPreventiveMaintenance);
  const completedPMs = pmWOs.filter(
    (wo) => wo.completionDate || wo.closedAt || wo.status === "Completed"
  ).length;
  const overduePMs = pmWOs.filter(
    (wo) =>
      !(wo.completionDate || wo.closedAt || wo.status === "Completed") &&
      wo.dueDate &&
      new Date(wo.dueDate) < new Date()
  ).length;

  const pmCompliance =
    pmWOs.length > 0 ? Math.round((completedPMs / pmWOs.length) * 100) : 100;

  const partsUsed=workOrders.reduce((n,w)=>n+(w.partsUsed||[]).length,0);
  const partsCost=economic.components.internalParts.total;
  const laborHoursYTD=workOrders.reduce((n,w)=>n+laborHoursFromTimeLogs(w.timeLogs),0);
  const travelHoursYTD=workOrders.reduce((n,w)=>n+travelHoursFromTravelLogs(w.travelLogs),0);
  const laborCostYTD=economic.components.internalLabor.total;
  const travelCostYTD=economic.components.internalTravel.total;
  const assetCosts=economic.assetCosts;
  const costToServeYTD=economic.scopes.directMaintenance.total;
  // Asset Enrichment
  const enrichedAssets = assets.map((a) => ({
    _id: a._id,
    ctrlNumber: a.ctrlNumber,
    manufacturer: a.manufacturer,
    model: a.model,
    serialNumber: a.serialNumber ?? "",
    age: a.manufactureDate
      ? Math.floor((Date.now() - new Date(a.manufactureDate)) / (365.25 * 24 * 60 * 60 * 1000))
      : null,
  }));
  
  // 5.5) Vendor Links enrichment (UI-ready)
  const vendorLinks = (contract.vendorLinks ?? []).map(link => vendorSnapshot(link));

  // Fetch vendor name snapshots if missing (optional)
  const vendorIds = [...new Set(vendorLinks.map(vl => String(vl.vendorId)).filter(Boolean))];

  const vendorNameById = new Map();
  await Promise.all(
    vendorIds.map(async (vid) => {
      try {
        const { data: v } = await coreClient.get(`/vendors/${vid}/history`);
        vendorNameById.set(vid, v?.name ?? "");
      } catch (e) {
        vendorNameById.set(vid, "");
      }
    })
  );

  // Batch fetch ALL assets referenced by vendorLinks (so we don't N+1 calls)
  const vendorAssetIds = [
    ...new Set(
      vendorLinks.flatMap(vl => resolveVendorResponsibility(contract,vl).assetIds)
    ),
  ].filter((id) => mongoose.Types.ObjectId.isValid(id));

  let vendorAssets = [];
  if (vendorAssetIds.length) {
    try {
      vendorAssets = await fetchAssetsBatch(coreClient, vendorAssetIds);
    } catch (e) {
      console.warn("vendor assets/batch failed:", e?.response?.data ?? e.message);
      vendorAssets = [];
    }
  }

  const vendorAssetById = new Map(vendorAssets.map(a => [String(a._id), a]));

  const enrichedVendorLinks = vendorLinks.map((vl) => {
    const responsibility=resolveVendorResponsibility(contract,vl);
    const coveredIds = responsibility.assetIds;

    const coveredAssets = coveredIds
      .map((id) => vendorAssetById.get(id))
      .filter(Boolean)
      .map((a) => ({
        _id: a._id,
        ctrlNumber: a.ctrlNumber ?? "",
        manufacturer: a.manufacturer ?? "",
        model: a.model ?? "",
        serialNumber: a.serialNumber ?? "",
        facilityId: a.facilityId ?? null,
        departmentId: a.departmentId ?? null,
      }));

    return {
      _id: vl._id,
      hasHistory: vl.hasHistory, revisionCount: vl.revisionCount,
      cancelled: vl.cancelled, recordedEnd: vl.recordedEnd,
      datesUnverified: vl.datesUnverified, lastAssetIds: vl.lastAssetIds,
      vendorId: vl.vendorId,
      nameSnapshot: vl.nameSnapshot || vendorNameById.get(String(vl.vendorId)) || "",
      coverageType: vl.coverageType,
      startDate: vl.startDate,
      endDate: vl.endDate,
      agreementNumber: vl.agreementNumber,
      description: vl.description,
      renewedFrom: vl.renewedFrom,
      annualCost: vl.annualCost ?? null,
      notes: vl.notes ?? "",
      coveredAssetIds: [...new Set((vl.coveredAssetIds ?? []).map(String))], // retain anomalous evidence for explicit disposition
      responsibility,
      coveredAssetsCount: coveredIds.length,
      coveredAssets, // ✅ UI-ready
    };
  });

  // 6) Response 
  const workOrdersList = workOrders
    .slice()
    .sort((a, b) => new Date(b.createdAt || b.requestDate) - new Date(a.createdAt || a.requestDate))
    .slice(0, 25)
    .map((wo) => ({
      _id: wo._id,
      assetId: wo.assetId,
      workOrderNumber: wo.workOrderNumber,
      type: wo.type || wo.workOrderType,
      status: wo.status,
      createdAt: wo.createdAt || wo.requestDate,
    }));


  return {
    contract: {
      _id: contract._id,
      contractNumber: contract.contractNumber,
      name: contract.name,
      type: contract.type,
      status: contract.status,
      startDate: contract.startDate,
      endDate: contract.endDate,
      totalValue: contract.totalValue,
      coveredAssets: coveredAssetsIds,
      coverage: {...resolveCurrentContractCoverage(contract),vendorResponsibility:inspectVendorCoverage(contract)},

      amendments: contract.amendments ?? [],
      amendmentSeq: contract.amendmentSeq ?? 0,

      vendorLinks: enrichedVendorLinks
    },

    assets: enrichedAssets,
    assetCosts,

    workOrders: {
      totalYTD: totalWOs,
      avgResponseTimeHours: avgResponse,
      openCount,
      closedCount,
    },

    pmSummary: {
      compliancePercent: pmCompliance,
      dueThisYear: pmWOs.length,
      completedThisYear: completedPMs,
      overdue: overduePMs,
    },

    parts: {
      totalUsed: partsUsed,
      totalPartCost: partsCost,
    },

    labor: {
      hoursYTD: Number(laborHoursYTD.toFixed(2)),
      costYTD: laborCostYTD,
      blendedRate: null,
    },

    travel: {
      hoursYTD: Number(travelHoursYTD.toFixed(2)),
      costYTD: travelCostYTD,
      blendedRate: null,
    },

    performance: {
      economics: economic.scopes,
      costToServeYTD: costToServeYTD,
    },

    risk: {
      score: 0,
      label: "Watch",
      reasons: [],
    },

    workOrdersList,
  };
};

export const getVendorLinkOverviewService = async ({
  contractId,
  linkId,
  tenantFilter,
  coreClient,
}) => {
  const contract = await Contract.findOne({ _id: contractId, ...tenantFilter }).lean();
  if (!contract) return null;

  if (contract.type !== "customer") {
    return { error: "vendorLinks are only supported on customer contracts" };
  }

  const original = (contract.vendorLinks || []).find((vl) => String(vl._id) === String(linkId));
  const link = original && vendorSnapshot(original);
  if (!link) return { error: "Vendor link not found" };

  const laborRate = null;
  const travelRate = null;

  const now = new Date();
  const ytdStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0));

  const responsibility=resolveVendorResponsibility(contract,link);
  const assetIds = responsibility.assetIds;

  const assets = await fetchAssetsBatch(coreClient, assetIds);
  const enrichedAssets = assets.map((a) => ({
    _id: a._id,
    manufacturer: a.manufacturer,
    model: a.model,
    serialNumber: a.serialNumber ?? "",
    ctrlNumber: a.ctrlNumber ?? "",
    facilityId: a.facilityId ?? null,
    departmentId: a.departmentId ?? null,
  }));

  const window = termWindow(link, ytdStart, now);
  const analytics = await buildAssetAnalyticsOverview({
    coreClient,
    vendorWindows: vendorWindows(contract,original,ytdStart,now),
    assetIds: window.end > window.start ? assetIds : [],
    rangeStart: new Date(window.start),
    rangeEnd: new Date(window.end - 1),
    laborRate,
    travelRate,
  });

  return {
    vendorLink: {
      _id: link._id,
      vendorId: link.vendorId,
      nameSnapshot: link.nameSnapshot,
      coverageType: link.coverageType,
      startDate: link.startDate,
      endDate: link.endDate,
      agreementNumber: link.agreementNumber,
      description: link.description,
      renewedFrom: link.renewedFrom,
      annualCost: link.annualCost ?? 0,
      coveredAssetIds: (link.coveredAssetIds ?? []).map(String),
      responsibility,
    },
    assets: enrichedAssets,
    assetCosts: analytics.assetCosts,
    workOrders: analytics.workOrdersSummary,
    pmSummary: analytics.pmSummary,
    parts: analytics.parts,
    labor: analytics.labor,
    travel: analytics.travel,
    performance: analytics.performance,
  };
};

