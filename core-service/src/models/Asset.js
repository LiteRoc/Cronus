// models/Asset.js
const mongoose = require('mongoose');
const { Schema } = mongoose;

/** Subdocument: maintenance schedule (actually used below) */
const MaintenanceScheduleSchema = new Schema({
  frequency: { type: String, enum: ['Yearly', 'Monthly', 'Quarterly', 'Custom'], required: false },
  intervalMonths: { type: Number },
  nextMaintenance: { type: Date },
  lastMaintenance: { type: Date },
  procedure: { type: Schema.Types.ObjectId, ref: 'Procedure' },
}, { _id: false });

const PurchaseSchema = new Schema({
  price: { type: Number, min: 0 },
  currency: { type: String, match: /^[A-Z]{3}$/ },
  salvageEvidenceRef: { type: String, trim: true },
  date: { type: Date },
  expectedLifeYears: { type: Number, min: 0 },
  salvageValue: { type: Number, min: 0, default: 0 },
}, { _id: false });

const LifecycleMetricsSchema = new Schema({
  totalMaintenanceCost: { type: Number, min: 0, default: null },
  currentBookValue: { type: Number, min: 0, default: 0 },
  projectedAnnualMaintenance: { type: Number, min: 0, default: null },
  maintenanceScopes: { type: Schema.Types.Mixed, default: null },
  calculationVersion: { type: String, default: null },
  costRecommendationStatus: { type: String, default: null },
  replacementRecommended: { type: Boolean, default: false },
  replacementReason: { type: String, default: null },

  // optional but very handy
  yearsInService: { type: Number, min: 0, default: 0 },
  annualDepreciation: { type: Number, min: 0, default: 0 },
  computedAt: { type: Date, default: null },
}, { _id: false });

// custom, dynamic key-value pairs
/*const attributeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  value: mongoose.Schema.Types.Mixed,
}, { _id: false });*/

/** Base Asset schema (template‑first + parent/child) */
const AssetSchema = new Schema({
  
  // Only the verification endpoint may append reviews. Exclude notes from ordinary reads.
  identificationReviews: { type: [new Schema({
    status: { type: String, enum: ['needsVerification','verified'], required: true },
    actor: { type: Schema.Types.ObjectId, required: true },
    username: { type: String, required: true },
    at: { type: Date, required: true },
    note: { type: String, required: true, maxlength: 500 },
    identity: { type: Schema.Types.Mixed, required: true }
  }, { _id: false })], default: undefined, select: false },

  // Identity
  ctrlNumber: { type: String, required: true, trim: true, unique: true, index: true },
  templateId: { type: Schema.Types.ObjectId, ref: 'EquipmentTemplate', default: null },

  manufacturer: { type: String, required: true, trim: true },
  model: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  modelNumber: { type: String, trim: true },
  serialNumber: { type: String, trim: true },
  revisionNumber: { type: String, trim: true },
  status: { type: String, enum: ['Active', 'Inactive', 'Pending', 'Retired'], default: 'Active' },
  notes: { type: String, default: null },
  isArchived: { type: Boolean, default: false },

  contractId: { type: Schema.Types.ObjectId, ref: 'Contract' },

  // Location
  facilityId: { type: Schema.Types.ObjectId, ref: 'Facility', required: true },
  departmentId: { type: Schema.Types.ObjectId, ref: 'Department' },
  locationNote: { type: String, trim: true },

    // Lifecycle (new structured approach)
  purchase: { type: PurchaseSchema, default: null },
  metrics: { type: LifecycleMetricsSchema, default: () => ({}) },
  // Core-owned derived cache; legacy metrics are never freshness evidence.
  lifecycleCache: { type: Schema.Types.Mixed },
  lifecycleSourceRevision: { type: Number, min: 0 },

  // (optional) store the resolved expected life source
  // metricsMeta: { expectedLifeSource: { type: String, enum: ['asset', 'template', 'none'], default: 'none' } },

  // Calendar date printed on the device or documented by the manufacturer.
  manufactureDate: {
    type: String,
    validate: {
      validator: value => value == null || (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
        require('../services/assetLifecycleAssessment').isLifecycleDate(value) &&
        value <= new Date().toISOString().slice(0, 10)),
      message: 'Manufacture date must be a valid calendar date on or before today'
    }
  },
  serviceStartDate: { type: Date },
  lifecyclePolicy: { type: require('./lifecyclePolicySchema'), default: null },
  acquisitionDate: { type: Date },
  installationDate: { type: Date },
  retirementDate: { type: Date },

  // FDA Extras
  equipmentClass: { type: String, default: '' },
  classificationName: { type: String, default: '' },
  regulationNumber: { type: String, default: '' },
  panel: { type: String, default: '' },
  recordStatus: { type: String, default: '' },
  prescriptionRequired: { type: Boolean },
  otc: { type: Boolean },
  submissionNumber: { type: String, default: '' },
  manufacturerDUNS: { type: String, default: '' },
  gmdnDefinition: { type: String, default: '' },

  // Parent/Child (single parent)
  parentAsset: { type: Schema.Types.ObjectId, ref: 'Asset', default: null },
  relationToParent: {
    type: String,
    enum: ['Monitors', 'Component', 'Accessory', 'Connected', 'Other'],
    default: 'Other'
  },

  // PM
  maintenanceSchedule: { type: MaintenanceScheduleSchema, default: null },

  // Flexible extras (Map-based attributes)
  attributes: { type: Map, of: Schema.Types.Mixed, default: {} },

  // Links
  workOrders: [{ type: Schema.Types.ObjectId, ref: 'WorkOrder' }],

  // In Asset schema (optional on most assets, but used for test equipment)
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },


  // Compliance
  riskLevel: { type: String, enum: ["Non-High Risk", "High Risk"] },
  isHIPAARelevant: { type: Boolean },
  isAlarmed: { type: Boolean },
  isSecuritySensitive: { type: Boolean },
  isAEMExcluded: { type: Boolean },

  // Financial
  purchaseDate: { type: Date },
  purchaseCost: { type: Number },
  budgetValue: { type: Number },
  contractValue: { type: Number },
  manufacturerRecommendedPMFrequency: { type: Number },

  // Attachments
  documents: [{ type: String }],
  images: [{ type: String }],

  duplicateOf: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'EquipmentTemplate',
    default: null
  },

  // Audit
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },

  // Soft-delete metadata
  deletedAt: { type: Date, default: null },
  deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

/** Virtual children (inverse of parentAsset) */
AssetSchema.virtual('children', {
  ref: 'Asset',
  localField: '_id',
  foreignField: 'parentAsset',
});

/** Indexes */
AssetSchema.index({ facilityId: 1, departmentId: 1, ctrlNumber: 1 });

// Parent/child lookups (children, lineage, tree)
AssetSchema.index({ parentAsset: 1 });

// Soft‑delete auditing + common lookups
AssetSchema.index({ deletedAt: 1 });

// Extras
AssetSchema.index({ serialNumber: 1 }, { sparse: true });
AssetSchema.index({ templateId: 1 });

/** Guard rails (no self/loop) */
AssetSchema.methods.validateParentRelationship = async function () {
  if (!this.isModified('parentAsset')) return;
  const reject = message => {
    const error = new mongoose.Error.ValidationError(this);
    error.addError('parentAsset', new mongoose.Error.ValidatorError({ path: 'parentAsset', message }));
    // This business rejection is raised before save issues a persistence write.
    error.templateNotWritten = true;
    throw error;
  };
  if (this.parentAsset && this.parentAsset.equals(this._id)) {
    reject('An asset cannot be its own parent.');
  }
  if (this.parentAsset) {
    const Asset = this.constructor;
    let cursor = await Asset.findById(this.parentAsset).select('parentAsset').lean();
    let hops = 0;
    while (cursor?.parentAsset && hops < 20) {
      if (String(cursor.parentAsset) === String(this._id)) {
        reject('Cyclic relationship detected.');
      }
      cursor = await Asset.findById(cursor.parentAsset).select('parentAsset').lean();
      hops++;
    }
  }
};
AssetSchema.pre('save', async function () {
  await this.validateParentRelationship();
  const lifecycleFields = ['facilityId', 'templateId', 'manufactureDate', 'serviceStartDate', 'installationDate', 'acquisitionDate', 'purchaseDate', 'purchase', 'purchaseCost', 'lifecyclePolicy', 'status', 'isArchived', 'deletedAt'];
  if (lifecycleFields.some(field => this.isModified(field))) {
    this.lifecycleSourceRevision = (this.lifecycleSourceRevision ?? 0) + 1;
    if (this.lifecycleCache) {
      this.lifecycleCache.invalidatedAt = new Date();
      this.markModified('lifecycleCache');
    }
  }
});

module.exports = mongoose.model('Asset', AssetSchema, 'assets');