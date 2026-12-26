//src/routes/contractRoutes.js

import { requireFinancialAccess } from '../middleware/financialAccess.js';
import express from "express";
import { attachCoreClient } from "../middleware/forwardCoreHeaders.js";
import { authenticateToken, authorizeRoles } from "../middleware/authMiddleware.js";
import { 
    getContractOverview,
    getAllContracts,
    getOneContract,
    getAssetContract,
    getAssetCoverage,
    createContract,
    applyAmendment,
    previewApplyAmendment,
    createDraftAmendment,
    submitAmendment,
    approveAmendment,
    declineAmendment,
    voidAmendment,
    submitContract,
    approveContract,
    declineContract,
    terminateContract,      
    deleteContract,
    updateVendorLink,
    updateVendorLinkAssets,
    addVendorLink,
    getVendorLinkOverview,
    getContractProfitability,
} from "../controllers/contractController.js";

import { getContractValue } from "../controllers/contractValueController.js";
import { getSigmaContractReport } from '../controllers/sigmaReportController.js';
import { customerBilling } from '../controllers/customerBillingController.js';
import { equipmentBilling } from '../controllers/equipmentBillingController.js';
import { openingInventory } from '../controllers/openingInventoryController.js';
import { amendmentReviewScope } from '../controllers/amendmentReviewController.js';
import { getContractLifecycleIntelligence } from "../controllers/contractLifecycleController.js";

import { previewVendorLinkChange, recordVendorChange, getVendorHistory, getRenewals } from '../controllers/vendorHistoryController.js';

const router = express.Router();
const adminMutation = [authenticateToken, authorizeRoles("admin"), requireFinancialAccess('editor')];
const financialRead = [authenticateToken, requireFinancialAccess('viewer')];
const operationalRead = [authenticateToken, requireFinancialAccess('operational')];

router.use(attachCoreClient); // automatically attach axios client

// CONTRACT ROUTES
router.get('/:id/overview', ...operationalRead, getContractOverview);
router.get('/active-for-asset/:assetId', authenticateToken, getAssetContract);
router.get("/asset/:assetId/coverage", authenticateToken, getAssetCoverage);
router.get('/', ...operationalRead, getAllContracts);
router.get('/vendor-renewals', ...financialRead, getRenewals);
router.get('/:id', ...operationalRead, getOneContract);
router.post('/', ...adminMutation, createContract);
router.post('/:id/submit', ...adminMutation, submitContract);
router.post('/:id/approve', ...adminMutation, approveContract);
router.post('/:id/decline', ...adminMutation, declineContract);
router.post('/:id/terminate', ...adminMutation, terminateContract);
router.delete('/:id', ...adminMutation, deleteContract);

// AMENDMENT ROUTES
router.post('/:id/amendments/draft', ...adminMutation, createDraftAmendment);
router.post('/:id/amendments/:idx/submit', ...adminMutation, submitAmendment);
router.post('/:id/amendments/:idx/approve', ...adminMutation, approveAmendment);
router.get('/:id/amendments/:idx/preview', ...financialRead, previewApplyAmendment);
router.post('/:id/amendments/:idx/apply', ...adminMutation, applyAmendment);
router.post('/:id/amendments/:idx/decline', ...adminMutation, declineAmendment);
router.post('/:id/amendments/:idx/void', ...adminMutation, voidAmendment);

// VALUE ROUTES
router.get('/:id/value', authenticateToken, requireFinancialAccess('viewer'), getContractValue);
router.get('/:id/sigma-report', ...financialRead, getSigmaContractReport);
router.post('/:id/coverage-decisions', ...adminMutation, getSigmaContractReport);
router.get('/:id/customer-billing', ...financialRead, customerBilling);
router.get('/:id/equipment-billing', ...financialRead, equipmentBilling);
router.post('/:id/equipment-billing', ...adminMutation, equipmentBilling);
router.get('/:id/opening-inventory', ...financialRead, openingInventory);
router.post('/:id/opening-inventory', ...adminMutation, openingInventory);
router.post('/:id/customer-billing', ...adminMutation, customerBilling);
router.post('/:id/customer-billing/:groupId', ...adminMutation, customerBilling);
router.get('/:id/amendment-review-scope', ...financialRead, amendmentReviewScope);

// VENDOR ROUTES
router.post('/:id/vendor-links', ...adminMutation, addVendorLink);
router.patch('/:id/vendor-links/:linkId', ...adminMutation, updateVendorLink);
router.get('/:id/vendor-links/:linkId/history', ...financialRead, getVendorHistory);
router.post('/:id/vendor-links/:linkId/changes', ...adminMutation, recordVendorChange);
router.post('/:id/vendor-links/:linkId/changes/preview', ...adminMutation, previewVendorLinkChange);
router.post('/:id/vendor-links/:linkId/assets', ...adminMutation, updateVendorLinkAssets);
router.get("/:id/vendor-links/:linkId/overview", ...financialRead, getVendorLinkOverview);
router.get("/:id/profitability", ...financialRead, getContractProfitability);
router.get('/:id/lifecycle-intelligence', ...financialRead, getContractLifecycleIntelligence);

export default router;
