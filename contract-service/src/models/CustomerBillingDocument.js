import mongoose from 'mongoose';

const { Schema } = mongoose;
const line = new Schema({
  description: { type: String, required: true },
  category: { type: String, required: true },
  amountCents: { type: Number, required: true },
  originalLineId: Schema.Types.ObjectId,
  periodStart: String,
  periodEnd: String,
});
const snapshot = new Schema({
  documentNumber: { type: String, required: true },
  documentDate: { type: String, required: true },
  periodStart: String, periodEnd: String, dueDate: String,
  sourceSystem: { type: String, required: true },
  sourceDocumentId: String, evidence: String, notes: String,
  paymentStatus: String,
  documentTotalCents: { type: Number, required: true },
  lines: { type: [line], required: true },
}, { _id: false });
const event = new Schema({
  actor: { type: Schema.Types.ObjectId, required: true },
  at: { type: Date, required: true },
  action: { type: String, required: true },
  reason: String,
  before: snapshot,
}, { _id: false });
const document = new Schema({
  kind: { type: String, enum: ['invoice', 'credit'], required: true },
  status: { type: String, enum: ['draft', 'verified', 'voided', 'superseded'], required: true },
  data: { type: snapshot, required: true },
  supersedes: Schema.Types.ObjectId,
  history: [event],
});

// A single version check protects the invoice and all credits, even on standalone MongoDB.
// Only one current invoice per group. Prior verified versions stay available for review.
const billing = new Schema({
  contractId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  facilityId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  currency: { type: String, default: 'USD', immutable: true },
  documents: [document],
  keys: [String],
}, { collection: 'customerBillingDocuments', optimisticConcurrency: true, autoCreate: false, autoIndex: false });
billing.index({ facilityId: 1, contractId: 1 });
// One issuer in this deployment. Reserve normalized numbers across contracts.
billing.index({ keys: 1 }, { unique: true });

export default mongoose.model('CustomerBillingDocument', billing);
