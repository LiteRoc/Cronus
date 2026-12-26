import { linkedWorkOrders } from '../services/linkedWorkOrders.js';
import { aggregateScope, canonicalCosts } from '../services/workOrderCostAdapter.js';
import Schedule from '../models/EquipmentBillingSchedule.js';
import { billingGroups, billingSnapshot } from '../services/billingSnapshot.js';
import { previewReconciliation } from '../services/monthlyReconciliation.js';
import { contractEndExclusive } from '../services/contractDates.js';
import { vendorPeriods, dayString, vendorSnapshot } from '../services/vendorPeriods.js';
import { commercialFields, validateAgreement, agreementEstimate } from '../services/vendorAgreements.js';
//src/controllers/contractController.js

import mongoose from "mongoose";
import { 
  getContractOverviewService, 
  getVendorLinkOverviewService,
  vendorWindows,
 } from "../services/contractOverviewService.js";
import Contract from '../models/Contract.js';
import { sendError, sendSuccess } from "../utils/apiResponse.js";
import { buildTenantFilter, resolveAuthorizedFacilityId } from "../middleware/tenantScope.js";
import { buildCoreLookup } from "../services/coreLookupService.js";
import { makeCoreClient, withForwardedHeaders } from "../services/coreAPIClient.js";
import { generateContractNumber } from "../services/contractNumberService.js";
import { computeAmendmentImpact } from "../services/amendmentImpactService.js";
import {
  applyApprovedAmendmentToContract,
  transitionAmendment,
  validateAmendmentDraftInput,
} from "../services/amendmentLifecycleService.js";
import { calculateAnnualValueAsOf, proratedValueBetween, calculateCalendarYearRevenueAsOf } from "../services/contractValueService.js";
import { fetchAssetsByIds } from "../services/coreAssetService.js";

import { resolveCurrentContractCoverage, resolveVendorResponsibility, inspectVendorCoverage, normalizeAssetIds, assertResponsibilityContained, validateVendorAssetAdditions, sendCoverageError } from '../services/currentContractCoverage.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(String(id));

async function fetchVendorSnapshot(coreClient, vendorId) {
  const { data } = await coreClient.get(`/vendors/${vendorId}`);
  return {
    vendorId: String(vendorId),
    nameSnapshot: data?.name ?? "",
  };
}

// GET - Contract Overview
export const getContractOverview = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const { id: contractId } = req.params;


    const overview = await getContractOverviewService({
      contractId,
      tenantFilter,
      user: req.user,
      //headers: req.headers // needed to forward x-facility-id
      coreClient: req.core, // pass in the scoped Axios instance
    });

    if (!overview) {
      return res.status(404).json({ error: "Contract not found" });
    }

    res.status(200).json(overview);
  } catch (error) {
    console.error("Error generating contract overview:", 
      error?.response?.status,
      error?.response?.data || error
    );
    res.status(500).json({ error: "Failed to fetch contract overview" });
  }
};

// GET - List All Contracts
export const getAllContracts = async (req, res) => {
  console.log('Incoming request for all Contract from:', req.user);
    try {
      const tenantFilter = buildTenantFilter(req);
      console.log('tenantFilter:', tenantFilter);

      const contracts = await Contract.find(tenantFilter).lean();
    
    console.log(`Found ${contracts.length} contracts`);
    res.status(200).json(contracts.map(currentAgreementView));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch contracts' });
  }
};

// GET - Asset ContractId for Work Orders
export const getAssetContract = async (req, res) => {
  try {
    console.log('Mongoose DB name:', mongoose.connection.name);
    console.log("x-facility-id header:", req.headers['x-facility-id']);

    const { assetId } = req.params;
    if (!isValidId(assetId)) {
      return res.status(400).json({ error: "Invalid asset ID" });
    }
    const facilityId = resolveAuthorizedFacilityId(req);
    const dateParam = req.query.date || new Date();
    const date = new Date(dateParam);
    date.setUTCHours(0, 0, 0, 0); // 🛠 force 00:00 UTC

    console.log('Matching assetId:', assetId, '| Type:', typeof assetId);
    console.log('Query date:', date.toISOString());

    const contract = await Contract.findOne({
      facilityId,
      coveredAssets: mongoose.Types.ObjectId.createFromHexString(assetId),
      status: 'active',
      $expr: {
        $and: [
          { $lte: ['$startDate', date] },
          { $gte: ['$endDate', date] }
        ]
      }
    })
    .select('_id name startDate endDate type')
    .lean();

    if (!contract) {
      console.log('No matching contract found for asset/date.');
      const fallback = await Contract.find({
        facilityId,
        coveredAssets: assetId.toString(),
        status: 'active'
      }).select('startDate endDate name _id').lean();
      console.log('Possible contracts:', fallback);
      return res.json({ contractId: null });
    }

    console.log('Matched contract:', contract._id);
    res.json({ contractId: contract._id });
  } catch (err) {
    console.error('Error in getAssetContract:', err);
    res.status(500).json({ error: 'Failed to lookup asset contract' });
  }
};

// GET - Asset Coverage
export const getAssetCoverage = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const { assetId } = req.params;

    const lookup = buildCoreLookup(req.core);
    const assetObjectId = mongoose.Types.ObjectId.createFromHexString(assetId);

    // Parse + normalize date
    const dateParam = req.query.date || new Date();
    const asOf = new Date(dateParam);

    if (Number.isNaN(asOf.getTime())) {
      return res.status(400).json({ error: "Invalid date query param" });
    }

    asOf.setUTCHours(0, 0, 0, 0); // normalize to 00:00 UTC

    // 1) Find the active contract (as-of date) that currently covers this asset
    const activeContract = await Contract.findOne({
      ...tenantFilter,
      status: "active",
      coveredAssets: assetObjectId,
      $expr: {
        $and: [{ $lte: ["$startDate", asOf] }, { $gte: ["$endDate", asOf] }],
      },
    })
      .select("_id name type linkedVendor linkedCustomer startDate endDate status serviceProviderType serviceProviderId " +
        "vendorLinks.vendorId vendorLinks.nameSnapshot vendorLinks.coverageType vendorLinks.startDate vendorLinks.endDate " +
        "vendorLinks.datesUnverified vendorLinks.coveredAssetIds vendorLinks.termChanges.effectiveDate " +
        "vendorLinks.termChanges.cancelled vendorLinks.termChanges.coveredAssetIds")
      .lean();

    // 2) Find any contracts that have ever referenced this asset
    const contractsTouchingAsset = await Contract.find({
      ...tenantFilter,
      $and: [tenantFilter, {$or: [{ coveredAssets: assetObjectId }, { "amendments.items.assetId": assetObjectId }]}],
    })
      .select("_id name status startDate endDate amendments.date amendments.status amendments.changeType amendments.items.assetId amendments.items.coverageCode")
      .lean();

    // 3) Build amendment “receipt” timeline for just this asset
    const amendmentHistory = contractsTouchingAsset
      .flatMap((c) =>
        (c.amendments || []).flatMap((am, idx) => {
          const matchingItems = (am.items || []).filter(
            (it) => it.assetId?.toString() === assetId
          );
          if (!matchingItems.length) return [];

          return [
            {
              contractId: c._id.toString(),
              contractName: c.name,

              amendmentIndex: idx,
              amendmentDate: am.date,
              amendmentStatus: am.status || null,
              changeType: am.changeType,
              items: matchingItems.map(({ assetId, coverageCode }) => ({ assetId, coverageCode })),
            },
          ];
        })
      )
      .sort((a, b) => {
        const da = a.amendmentDate ? new Date(a.amendmentDate).getTime() : 0;
        const db = b.amendmentDate ? new Date(b.amendmentDate).getTime() : 0;
        return da - db;
      });

    // 4) Hydrate customer/vendor display names for the active contract (if present)
    let activeContractHydrated = null;

    if (activeContract) {
      const [linkedCustomerName, linkedVendorName] = await Promise.all([
        lookup("customer", activeContract.linkedCustomer),
        lookup("vendor", activeContract.linkedVendor),
      ]);

      const { vendorLinks, ...operational } = activeContract;
      activeContractHydrated = {
        ...operational,
        responsibilities: (vendorLinks || []).flatMap(link => vendorPeriods(link))
          .filter(period => period.coveredAssetIds?.some(id => String(id) === String(assetObjectId)) &&
            (period.datesUnverified || !period.startDate || !period.endDate ||
              (dayString(period.startDate) <= dayString(asOf) && dayString(asOf) <= dayString(period.endDate))))
          .map(({ vendorId, nameSnapshot, coverageType, startDate, endDate, datesUnverified }) => ({
            vendorId, nameSnapshot, coverageType, startDate, endDate,
            datesUnverified: Boolean(datesUnverified || !startDate || !endDate),
          })),
        linkedCustomer: activeContract.linkedCustomer || null,
        linkedCustomerName,
        linkedVendor: activeContract.linkedVendor || null,
        linkedVendorName,
      };
    }

    return res.json({
      assetId,
      asOfDate: asOf.toISOString(),
      isCovered: Boolean(activeContractHydrated),

      activeContract: activeContractHydrated,

      contractsTouchingAsset: contractsTouchingAsset.map((c) => ({
        _id: c._id,
        name: c.name,
        status: c.status,
        startDate: c.startDate,
        endDate: c.endDate,
      })),

      amendmentHistory,
    });
  } catch (err) {
    console.error("getAssetCoverage failed:", err);
    return res.status(500).json({ error: "Failed to get asset coverage" });
  }
};

// GET - Get a single Contract
function currentAgreementView(contract) {
  if (!contract.vendorLinks?.some(link => link.termChanges?.length)) return contract;
  return { ...contract, vendorLinks: contract.vendorLinks.map(link => vendorSnapshot(link)) };
}

export const getOneContract =  async (req, res) => {
    try {
      //console.log("Incoming request for contract:", req.params.id);
      const tenantFilter = buildTenantFilter(req);
      const { id } = req.params;

      const contract = await Contract.findOne({
        _id: id,
        ... tenantFilter
      }).lean();
      if (!contract) return res.status(404).json({ error: 'Contract not found' });

      res.status(200).json(currentAgreementView(contract));
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch contract' });
  }
};

// POST - Create Contract
export const createContract = async (req, res) => {
  try {
    const facilityId = resolveAuthorizedFacilityId(req);

    const contractNumber = await generateContractNumber();

    const {
      name,
      type,
      linkedVendor,
      linkedCustomer,
      startDate,
      endDate,
      totalValue,
      coveredAssets,
      // amendments   // 🚫 don’t accept on create for now
    } = req.body;

    if (!name || !type || !startDate || !endDate || typeof totalValue !== "number") {
      return res.status(400).json({ error: "Missing required fields (name, type, startDate, endDate, totalValue)." });
    }

    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
      return res.status(400).json({ error: "Invalid startDate or endDate." });
    }
    if (e < s) {
      return res.status(400).json({ error: "endDate must be after startDate." });
    }

    const newContract = new Contract({
      contractNumber,
      name,
      type,
      linkedVendor: linkedVendor || null,
      linkedCustomer: linkedCustomer || null,
      startDate: s,
      endDate: e,
      totalValue,
      coveredAssets: Array.isArray(coveredAssets) ? coveredAssets : [],
      amendmentSeq: 0,
      amendments: [],

      facilityId,
      createdBy: req.user.id,

      // 🔒 lifecycle: always draft on creation
      status: "draft",
    });

    await newContract.save();

    return res.status(201).json({
      message: "Contract created successfully",
      contract: newContract,
    });
  } catch (error) {
    console.error("Error creating contract:", error);
    return res.status(500).json({ error: "Failed to create contract" });
  }
};

// POST - Submit Contract
export const submitContract = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    if (contract.status !== "draft" && contract.status !== "in_review") {
      return res.status(400).json({ error: `Contract must be draft/in_review to submit (current: ${contract.status})` });
    }

    contract.status = "submitted";
    contract.submittedAt = new Date();
    contract.submittedBy = req.user.id;

    await contract.save();
    return res.json(contract);
  } catch (err) {
    console.error("submitContract failed:", err);
    return res.status(500).json({ error: "Failed to submit contract" });
  }
};

// POST - Approve Contract
export const approveContract = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    if (contract.status !== "submitted") {
      return res.status(400).json({ error: `Contract must be submitted to approve (current: ${contract.status})` });
    }

    contract.status = "approved";
    contract.approvedAt = new Date();
    contract.approvedBy = req.user.id;

    await contract.save();
    return res.json(contract);
  } catch (err) {
    console.error("approveContract failed:", err);
    return res.status(500).json({ error: "Failed to approve contract" });
  }
};

// POST - Decline Contract
export const declineContract = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    if (contract.status !== "submitted") {
      return res.status(400).json({ error: `Contract must be submitted to decline (current: ${contract.status})` });
    }

    const { reason } = req.body;

    contract.status = "declined";
    contract.declinedAt = new Date();
    contract.declinedBy = req.user.id;
    contract.declineReason = reason || "";

    await contract.save();
    return res.json(contract);
  } catch (err) {
    console.error("declineContract failed:", err);
    return res.status(500).json({ error: "Failed to decline contract" });
  }
};

// POST - Terminate Contract
export const terminateContract = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    if (contract.status !== "active") {
      return res.status(400).json({ error: `Only active contracts can be terminated (current: ${contract.status})` });
    }

    const { reason } = req.body;

    contract.status = "terminated";
    contract.terminatedAt = new Date();
    contract.terminatedBy = req.user.id;
    contract.terminationReason = reason || "";

    await contract.save();
    return res.json(contract);
  } catch (err) {
    console.error("terminateContract failed:", err);
    return res.status(500).json({ error: "Failed to terminate contract" });
  }
};


// POST - Apply an Amendment to a contract
export const applyAmendment = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);

    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      return res.status(400).json({ error: "Invalid amendment index" });
    }

    const amendment = contract?.amendments?.[idx];
    if (!amendment) return res.status(404).json({ error: "Amendment not found" });
    if (amendment.status !== "approved") {
      return res.status(400).json({ error: `Amendment must be approved to apply (current: ${amendment.status})` });
    }

    applyApprovedAmendmentToContract(contract, idx, req.user.id);

    await contract.save();
    return sendSuccess(res, contract);
  } catch (err) {
    if (sendCoverageError(res,err)) return;
    console.error("applyAmendment failed:", err);
    return sendError(res, err, 500);
  }
};

// POST - Create Draft Amendment
export const createDraftAmendment = async (req, res) => {
  try {
    const draft = validateAmendmentDraftInput(req.body);
    const tenantFilter = buildTenantFilter(req);
    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });
    if (!["draft", "approved", "active"].includes(contract.status)) {
      return res.status(400).json({ error: "Cannot add amendment in this contract state" });
    }

    const nextSequence = Number(contract.amendmentSeq ?? 0) + 1;
    const amendmentIndex = contract.amendments.length;
    const amendmentNumber = `${contract.contractNumber}.${nextSequence}`;
    contract.amendmentSeq = nextSequence;
    contract.amendments.push({
      ...draft,
      amendmentNumber,
      status: "draft",
      createdAt: new Date(),
      createdBy: req.user.id,
    });

    await contract.save();
    return res.status(201).json({
      amendmentIndex,
      amendmentNumber,
      amendment: contract.amendments[amendmentIndex],
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || "Failed to create amendment" });
  }
};

// POST - Submit Amendment
export const submitAmendment = async (req, res) => {
  const tenantFilter = buildTenantFilter(req);
  const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
  console.log('Incoming request to approve amendment:', 
    { contractNumber: contract?.contractNumber, amendmentIdx: req.params.idx }
  );

  if (!contract) return res.status(404).json({ error: "Contract not found" });

  const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      return res.status(400).json({ error: "Invalid amendment index" });
    }
  const amendment = contract?.amendments[idx];
  if (!amendment) return res.status(404).json({ error: "Amendment not found" });
  if (amendment.status !== 'draft')
    return res.status(400).json({ error: "Only draft amendments can be submitted" });

  transitionAmendment(contract, idx, "submitted", req.user.id);

  await contract.save();
  res.json(contract);
};

// POST - Approve Amendment
export const approveAmendment = async (req, res) => {
  const tenantFilter = buildTenantFilter(req);
  const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
  console.log('Incoming request to approve amendment:', 
    { contractNumber: contract?.contractNumber, amendmentIdx: req.params.idx }
  );

  if (!contract) return res.status(404).json({ error: "Contract not found" });

  const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      return res.status(400).json({ error: "Invalid amendment index" });
    }
  const amendment = contract?.amendments[idx];

  if (!amendment) return res.status(404).json({ error: "Amendment not found" });
  if (amendment.status !== 'submitted')
    return res.status(400).json({ error: "Only submitted amendments can be approved" });

  transitionAmendment(contract, idx, "approved", req.user.id);

  await contract.save();
  res.json(contract);
};

// POST - Decline Amendment
export const declineAmendment = async (req, res) => {
  const tenantFilter = buildTenantFilter(req);
  const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
  if (!contract) return res.status(404).json({ error: "Contract not found" });

  const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      return res.status(400).json({ error: "Invalid amendment index" });
    }
  const amendment = contract?.amendments[idx];

  if (!amendment) return res.status(404).json({ error: "Amendment not found" });
  if (amendment.status !== 'submitted')
    return res.status(400).json({ error: "Only submitted amendments can be declined" });

  const { reason } = req.body;

  transitionAmendment(contract, idx, "declined", req.user.id, { reason });

  await contract.save();
  res.json(contract);
}

// DELETE - Delete a Contract
export const deleteContract = async (req,res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const deleted = await Contract.findOneAndDelete({ _id: req.params.id, ...tenantFilter });
    if (!deleted) return res.status(404).json({ error: 'Contract not found' });
    res.status(200).json({ message: 'Contract deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete contract' });
  }
};

// POST - Void Amendment (internal cancel)
export const voidAmendment = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      return res.status(400).json({ error: "Invalid amendment index" });
    }

    const amendment = contract.amendments[idx];
    if (!amendment) return res.status(404).json({ error: "Amendment not found" });

    // Only allow voiding BEFORE application
    if (!["draft", "submitted", "approved"].includes(amendment.status)) {
      return res.status(400).json({
        error: `Cannot void amendment in status "${amendment.status}"`,
      });
    }

    transitionAmendment(contract, idx, "voided", req.user.id);

    await contract.save();
    return res.json(contract);
  } catch (err) {
    console.error("voidAmendment failed:", err);
    return res.status(500).json({ error: "Failed to void amendment" });
  }
};

// GET - Preview Apply Amendment
export const previewApplyAmendment = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);

    const contract = await Contract.findOne({ _id: req.params.id, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    const idx = Number(req.params.idx);
    if (!Number.isInteger(idx) || idx < 0) {
      return res.status(400).json({ error: "Invalid amendment index" });
    }

    const amendment = contract.amendments?.[idx];
    if (!amendment) return res.status(404).json({ error: "Amendment not found" });

    // Plain clone (avoid mutating mongoose doc)
    const plainBefore = contract.toObject({ depopulate: true });

    // Pure impact engine
    const impact = computeAmendmentImpact(plainBefore, idx);

    const addedAssetIds = impact?.diff?.addedAssetIds ?? [];
    const removedAssetIds = impact?.diff?.removedAssetIds ?? [];

    const coreClient = makeCoreClient(req);

    let addedAssets = [];
    let removedAssets = [];

    // enrich via core-service
    try {
      [addedAssets, removedAssets] = await Promise.all([
      fetchAssetsByIds(coreClient, addedAssetIds),
      fetchAssetsByIds(coreClient, removedAssetIds),
    ]);
    } catch (e) {
      console.warn(
        "asset batch lookup failed (preview continues):", 
        e?.response?.data ?? e.message);
    }

    console.log("preview asset enrich:", {
      addedAssetIdsCount: addedAssetIds.length,
      removedAssetIdsCount: removedAssetIds.length,
      addedAssetsCount: addedAssets.length,
      removedAssetsCount: removedAssets.length,
    });

    

    console.log("CORE_API_URL env is:", process.env.CORE_API_URL);
    console.log("coreClient baseURL is:", coreClient.defaults.baseURL);


    // "After" plain contract (still no DB writes)
    const plainAfter = impact.nextContract;
    plainAfter.amendments[idx] = { ...plainAfter.amendments[idx], status: "applied" };

    let reconciliation;
    const facilityId = req.headers?.['x-facility-id'];
    if (req.user?.role === 'admin' && plainAfter.type === 'customer' &&
        typeof facilityId === 'string' && /^[a-f\d]{24}$/i.test(facilityId) &&
        facilityId === String(contract.facilityId)) {
      try {
        const scope = { facilityId, contractId: contract._id };
        const stored = await Schedule.findOne(scope).select({ revisions: { $slice: -1 } }).lean();
        const prior = stored?.revisions.at(-1);
        if (prior?.confirmedMonths.length) {
          const groups = await billingGroups(scope);
          const snapshot = await billingSnapshot({ contract: plainAfter, scope, prior, groups, core: req.core });
          reconciliation = previewReconciliation({ contract: plainAfter, groups, snapshot,
            confirmedMonths: prior.confirmedMonths, generatedAt: new Date() });
        } else {
          reconciliation = { total: 0, comparable: 0, review: [] };
        }
      } catch {
        reconciliation = null;
      }
    }

    const effectiveDate = new Date(amendment.date);
    if (Number.isNaN(effectiveDate.getTime())) {
      return res.status(400).json({ error: "Amendment has invalid date" });
    }

    // Financials as-of effective date (before/after)
    const annualBefore = calculateAnnualValueAsOf(plainBefore, effectiveDate);
    const annualAfter = calculateAnnualValueAsOf(plainAfter, effectiveDate);

    // Remaining term exposure from effective date → contract end
    const endDate = contractEndExclusive(plainBefore);
    const remainingBefore = proratedValueBetween(plainBefore, effectiveDate, endDate);
    const remainingAfter = proratedValueBetween(plainAfter, effectiveDate, endDate);

    // UI-friendly summary blocks
    const before = {
      totalValue: Number(plainBefore.totalValue ?? 0),
      coveredAssetsCount: impact.diff.coveredAssetsCountBefore,
      annualValueAsOfEffectiveDate: annualBefore.annualValueAsOf,
      remainingTermValueFromEffectiveDate: remainingBefore,
    };

    const after = {
      totalValue: Number(plainAfter.totalValue ?? 0),
      coveredAssetsCount: impact.diff.coveredAssetsCountAfter,
      annualValueAsOfEffectiveDate: annualAfter.annualValueAsOf,
      remainingTermValueFromEffectiveDate: remainingAfter,
    };

    return sendSuccess(res, {
      contractId: String(contract._id),
      contractNumber: contract.contractNumber ?? null,

      amendmentIndex: idx,
      reconciliation,
      coverageDisposition:inspectVendorCoverage(plainAfter),
      amendmentStatus: amendment.status ?? null,
      effectiveDate: effectiveDate.toISOString(),
      changeType: impact.changeType,

      // keep these flat for UI convenience
      totalDelta: impact.totalDelta,
      diff: {
        ...impact.diff,
        addedAssetIds,
        removedAssetIds,
        addedAssets,
        removedAssets,
      },

      before,
      after,

      deltas: {
        totalValue: after.totalValue - before.totalValue,
        coveredAssetsCount: after.coveredAssetsCount - before.coveredAssetsCount,
        annualValueAsOfEffectiveDate:
          after.annualValueAsOfEffectiveDate - before.annualValueAsOfEffectiveDate,
        remainingTermValueFromEffectiveDate:
          after.remainingTermValueFromEffectiveDate - before.remainingTermValueFromEffectiveDate,
      },
    });
  } catch (err) {
    console.error("previewApplyAmedment failed:", err);
    return sendError(res, err, 400);
  }
};

// POST - Create a vendor Link
export const addVendorLink = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const { id: contractId } = req.params;

    const {
      vendorId,
      coverageType = "full",
      coveredAssetIds = [],
      notes
    } = req.body ?? {};

    if (!isValidId(contractId)) return res.status(400).json({ error: "Invalid contractId" });
    if (!isValidId(vendorId)) return res.status(400).json({ error: "Invalid vendorId" });

    const contract = await Contract.findOne({
      _id: contractId,
      ... tenantFilter
    });
    if (!contract) return res.status(404).json({ error: 'Contract not found' });
    if (contract.type !== "customer") {
      return res.status(400).json({ error: "vendorLinks are only supported on customer contracts" });
    }

    // validate vendor exists in core-service + snapshot name
    let vendorSnap;
    try {
      vendorSnap = await fetchVendorSnapshot(req.core, vendorId);
    } catch (e) {
      return res.status(400).json({
        error: "Vendor not found in core-service",
        details: e?.response?.data ?? e?.message,
      });
    }

    if (!['full','pm-only','parts-only','labor-only','t&m','other'].includes(coverageType)) return res.status(400).json({error:'Invalid coverageType'});
    const cleanAssetIds = await validateVendorAssetAdditions({contract,assetIds:coveredAssetIds,coreClient:req.core,facilityId:resolveAuthorizedFacilityId(req)});

    const fields = commercialFields(req.body);
    const { renewedFrom } = req.body;
    if (renewedFrom !== undefined && (typeof renewedFrom !== 'string' || !isValidId(renewedFrom))) {
      return res.status(400).json({ error: 'Invalid previous agreement' });
    }
    if ((renewedFrom || fields.agreementNumber) &&
        (!fields.startDate || !fields.endDate || fields.annualCost === undefined)) {
      return res.status(400).json({error:'Enter both dates and an annual cost for the agreement'});
    }
    contract.vendorLinks = contract.vendorLinks ?? [];
    contract.vendorLinks.push({
      datesUnverified: req.body.datesUnverified === true,
      vendorId: vendorSnap.vendorId,
      nameSnapshot: vendorSnap.nameSnapshot,
      coverageType,
      ...fields,
      renewedFrom,
      notes: notes ?? "",
      coveredAssetIds: cleanAssetIds,
      invoices: [],
    });

    validateAgreement(contract, contract.vendorLinks.at(-1));
    await contract.save();
    const created = contract.vendorLinks[contract.vendorLinks.length - 1];
    return res.status(201).json({ success: true, data: created, coverage:inspectVendorCoverage(contract) });
  } catch (err) {
      if (sendCoverageError(res,err)) return;
      console.error("addVendorLink failed:", err?.response?.data ?? err);
      return res.status(500).json({ error: "Failed to create Vendor Link" });
  }
};

// PATCH - Update Vendor Link
function datedTerms(contract, link) {
  if (link.termChanges?.length) return true;
  const scope = resolveVendorResponsibility(contract,link);
  return !!(link.startDate && link.endDate && !link.$isDefault('annualCost') &&
    link.annualCost != null && scope.assetIds.length && !scope.invalidReferenceCount && !scope.outOfCoverageAssetIds.length);
}

export const updateVendorLink = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const { id: contractId, linkId } = req.params;

    if (!isValidId(contractId)) return res.status(400).json({ error: "Invalid contractId" });
    if (!isValidId(linkId)) return res.status(400).json({ error: "Invalid linkId" });

    const contract = await Contract.findOne({ _id: contractId, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });
    if (contract.type !== "customer") {
      return res.status(400).json({ error: "vendorLinks are only supported on customer contracts" });
    }

    const link = contract.vendorLinks?.id(linkId);
    if (!link) return res.status(404).json({ error: "Vendor link not found" });

    const {
      coverageType,
      notes,
      // allow changing vendorId? usually no; if yes, validate like addVendorLink
    } = req.body ?? {};

    await validateVendorAssetAdditions({contract,assetIds:[],coreClient:req.core,facilityId:resolveAuthorizedFacilityId(req)});
    if (!link.termChanges?.length) assertResponsibilityContained(contract, normalizeAssetIds(link.coveredAssetIds ?? []));
    if (coverageType !== undefined && !['full','pm-only','parts-only','labor-only','t&m','other'].includes(coverageType)) return res.status(400).json({error:'Invalid coverageType'});
    const fields = commercialFields(req.body ?? {});
    if (datedTerms(contract,link) && (
      (fields.annualCost !== undefined && fields.annualCost !== link.annualCost) ||
      (fields.startDate && +fields.startDate !== +link.startDate) ||
      (fields.endDate && +fields.endDate !== +link.endDate) ||
      (coverageType !== undefined && coverageType !== link.coverageType))) {
      if (fields.endDate && +fields.endDate !== +link.endDate && !link.termChanges?.length)
        validateAgreement(contract, {...link.toObject(), ...fields});
      return res.status(409).json({ error: 'Use Record change for dated terms' });
    }
    if (req.body?.datesUnverified !== undefined) {
      if (typeof req.body.datesUnverified !== 'boolean') return res.status(400).json({ error: 'Invalid date review flag' });
      link.datesUnverified = req.body.datesUnverified;
    }
    if (coverageType !== undefined) link.coverageType = coverageType;
    link.set(fields);
    if (!link.termChanges?.length) validateAgreement(contract, link);
    if (notes !== undefined) link.notes = notes ?? "";

    await contract.save();

    return res.json({ success: true, data: link, coverage:inspectVendorCoverage(contract) });
  } catch (error) {
    if (sendCoverageError(res,error)) return;
    console.error("updateVendorLink failed:", error?.response?.data ?? error);
    return res.status(500).json({ error: "Failed to update vendor link" });
  }
}

// POST - Add/remove covered assets
// body: { add?: string[], remove?: string[] }
export const updateVendorLinkAssets = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const { id: contractId, linkId } = req.params;

    if (!isValidId(contractId)) return res.status(400).json({ error: "Invalid contractId" });
    if (!isValidId(linkId)) return res.status(400).json({ error: "Invalid linkId" });

    const contract = await Contract.findOne({ _id: contractId, ...tenantFilter });
    if (!contract) return res.status(404).json({ error: "Contract not found" });
    if (contract.type !== "customer") {
      return res.status(400).json({ error: "vendorLinks are only supported on customer contracts" });
    }

    const link = contract.vendorLinks?.id(linkId);
    if (!link) return res.status(404).json({ error: "Vendor link not found" });

    if (datedTerms(contract,link)) return res.status(409).json({ error: 'Use Record change for dated equipment changes' });
    const addIds = await validateVendorAssetAdditions({contract,assetIds:req.body?.add === undefined ? [] : req.body.add,coreClient:req.core,facilityId:resolveAuthorizedFacilityId(req)});
    const removeIds = normalizeAssetIds(req.body?.remove === undefined ? [] : req.body.remove, 'remove');
    if (addIds.some(id=>removeIds.includes(id))) return res.status(400).json({error:'An Asset cannot be added and removed in the same request',code:'ambiguous_asset_mutation'});
    const before = normalizeAssetIds(link.coveredAssetIds ?? []);
    const current = new Set(before);
    for (const id of addIds) current.add(id);
    for (const id of removeIds) current.delete(id); // absent removals are explicitly idempotent
    const after = [...current];
    assertResponsibilityContained(contract, after);
    if (before.join(',') !== after.join(',')) {
      link.responsibilityHistory.push({beforeAssetIds:before,afterAssetIds:after,changedBy:req.user.id,changedAt:new Date()});
    }
    link.coveredAssetIds = after;
    if (addIds.some(id => !before.includes(id))) validateAgreement(contract, link);

    await contract.save();

    return res.json({
      success: true,
      data: {
        linkId: String(link._id),
        coveredAssetIds: link.coveredAssetIds.map(String),
        added: addIds,
        removed: removeIds,
      },
      coverage:inspectVendorCoverage(contract),
    });
  } catch (error) {
    if (sendCoverageError(res,error)) return;
    console.error("updateVendorLinkAssets failed:", error?.response?.data ?? error);
    return res.status(500).json({ error: "Failed to update vendor link assets" });
  }
}

// GET /contracts/:id/vendor-links/:linkId/overview
export const getVendorLinkOverview = async (req, res) => {
  try {
    const tenantFilter = buildTenantFilter(req);
    const { id: contractId, linkId } = req.params;

    const result = await getVendorLinkOverviewService({
      contractId,
      linkId,
      tenantFilter,
      coreClient: req.core,
    });

    if (!result) return res.status(404).json({ error: "Contract not found" });
    if (result?.error) return res.status(404).json({ error: result.error });

    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error("getVendorLinkOverview failed:", error?.response?.data ?? error);
    return res.status(500).json({ error: "Failed to fetch vendor link overview" });
  }
};

// GET /contracts/:id/profitability?asOf=YYYY-MM-DD
export const getContractProfitability = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Authentication required" });
    if ((req.user.role !== 'admin' && !(req.method === 'GET' && req.financialScope?.access))) return res.status(403).json({ error: "Forbidden" });
    const facilityId = req.headers["x-facility-id"];
    if (typeof facilityId !== "string" || !/^[a-f0-9]{24}$/i.test(facilityId) || !/^[a-f0-9]{24}$/i.test(req.params.id)) {
      return res.status(400).json({ error: "A valid Contract and selected Facility are required" });
    }
    const asOf = req.query.asOf;
    const now = asOf === undefined ? new Date() : new Date(String(asOf));
    if (asOf !== undefined && (typeof asOf !== "string" || !Number.isFinite(+now) || now.toISOString().slice(0, 10) !== asOf)) {
      return res.status(400).json({ error: "Invalid as-of date. Use YYYY-MM-DD." });
    }
    res.setHeader("Cache-Control", "no-store");
    const { id: contractId } = req.params;

    const contract = await Contract.findOne({ _id: contractId, facilityId }).lean();
    if (!contract) return res.status(404).json({ error: "Contract not found" });

    if (contract.type !== "customer") {
      return res.status(400).json({ error: "Profitability is intended for customer contracts" });
    }

    const ytdStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0));

    // Customer contract window (for proration)
    const contractStart = contract.startDate ? new Date(contract.startDate) : ytdStart;
    const contractEnd = contract.endDate ? new Date(contract.endDate) : now;

    const contractAssetIds = resolveCurrentContractCoverage(contract).assetIds;

    // Include the selected UTC day. Keep agreement proration on its existing timeline.
    const through = asOf === undefined ? +now + 1 : +now + 86400000;
    const start = new Date(Math.max(+ytdStart, +contractStart));
    const end = new Date(Math.min(through, +contractEndExclusive(contract)));
    const linked = await linkedWorkOrders(contract, req.core, start, end);
    const economics = canonicalCosts(linked).scopes;
    const vendorOrders = new Set();

    // 2) Vendor payouts (YTD proration) + leakage cost on vendor-covered assets
    const vendorLinks = Array.isArray(contract.vendorLinks) ? contract.vendorLinks : [];

    let vendorPayoutYTD = 0;
    let vendorCoveredAssetIds = new Set();
    const byVendor = [];

    for (const original of vendorLinks) {
      const vl = vendorSnapshot(original);
      const payout = agreementEstimate({startDate:contractStart,endDate:contractEnd,vendorLinks:[original]}, ytdStart, now).total;
      vendorPayoutYTD = payout === null || vendorPayoutYTD === null ? null : vendorPayoutYTD + payout;

      const ids = resolveVendorResponsibility(contract,vl).assetIds;

      const windows = vendorWindows(contract, original, ytdStart, new Date(through));
      windows.forEach(w => w.assetIds.forEach(id => vendorCoveredAssetIds.add(id)));
      const vendorRows = linked.filter(row => {
        const date = new Date(row.requestDate ?? row.completionDate);
        return windows.some(w => date >= w.rangeStart && date <= w.rangeEnd &&
          w.assetIds.includes(String(row.assetId)));
      });
      // Overlapping agreements may share a row. Count it once in customer totals.
      vendorRows.forEach(row => vendorOrders.add(row));

      byVendor.push({
        linkId: String(vl._id),
        vendorId: String(vl.vendorId),
        nameSnapshot: vl.nameSnapshot ?? "",
        annualCost: vl.annualCost ?? null,
        agreementNumber: vl.agreementNumber ?? "",
        coverageType: vl.coverageType,
        payoutYTD: payout,
        coveredAssetsCount: ids.length,
        responsibility:resolveVendorResponsibility(contract,vl),
        workOrdersYTD: vendorRows.length,
        costToServeYTD: aggregateScope(vendorRows, 'directMaintenance').total,
      });
    }

    // Equipment counts describe the roster. Cost splits use the order's reporting date.
    const nonVendorAssetIds = contractAssetIds.filter(id => !vendorCoveredAssetIds.has(id));
    const nonVendor = aggregateScope(linked.filter(row => !vendorOrders.has(row)), 'internal');
    const onVendor = aggregateScope([...vendorOrders], 'internal');

    // 4) Calendar-year YTD revenue from the shared point-in-time value timeline.
    const revenue = calculateCalendarYearRevenueAsOf(contract, now);
    const revenueYTD = revenue.ytd;

    // Coverage allocation is not redesigned here. With vendor links present,
    // do not claim a complete margin until payout/direct-expense overlap is reconciled.
    const profitabilityComplete=vendorLinks.length===0 && economics?.directMaintenance?.isComplete===true;
    const netYTD=profitabilityComplete ? revenueYTD-vendorPayoutYTD-economics.directMaintenance.total : null;

    const marginPct = netYTD !== null && revenueYTD > 0 ? (netYTD / revenueYTD) * 100 : null;

    return res.status(200).json({
      success: true,
      data: {
        asOf: now.toISOString(),
        revenue: {
          annual: Number(revenue.annual.toFixed(2)),
          ytd: Number(revenueYTD.toFixed(2)),
        },
        vendorPayout: {
          ytd: vendorPayoutYTD === null ? null : Number(vendorPayoutYTD.toFixed(2)),
        },
        economicScopes: economics,
        profitabilityComplete,
        incompleteReason: profitabilityComplete ? null : vendorLinks.length ? "vendor_payout_attribution_unreconciled" : "incomplete_direct_cost",
        internalCostToServe: {
          ytd_allAssets: economics?.internal?.total ?? null,
          ytd_nonVendorAssets: nonVendor.total,
          leakage_onVendorAssets: onVendor.total,
        },
        net: {
          ytd: netYTD === null ? null : Number(netYTD.toFixed(2)),
          marginPct: marginPct === null ? null : Number(marginPct.toFixed(1)),
        },
        assets: {
          totalCovered: contractAssetIds.length,
          vendorCovered: vendorCoveredAssetIds.size,
          nonVendorCovered: nonVendorAssetIds.length,
        },
        coverage: {...resolveCurrentContractCoverage(contract),vendorResponsibility:inspectVendorCoverage(contract)},
        byVendor,
      },
    });
  } catch (error) {
    console.error("getContractProfitability failed:", error?.response?.data ?? error);
    return res.status(500).json({ error: "Failed to fetch profitability" });
  }
};
