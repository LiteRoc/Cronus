const mongoose = require('mongoose');
const { Schema } = mongoose;

// Internal only. One document keyed by Part ID makes price history and preference
// changes atomic on standalone MongoDB. Nothing is populated on public Part reads.
const version = new Schema({
  unitCents: { type: Number, default: null },
  shippingCents: { type: Number, default: null },
  leadDays: { type: Number, default: null },
  condition: { type: String, enum: ['unknown', 'new', 'refurbished', 'used'], required: true },
  supplierSku: String,
  productUrl: String,
  source: { type: String, enum: ['listing', 'quote', 'invoice', 'unpriced'], required: true },
  reference: String,
  verifiedOn: String,
  supplierName: String,
  recordedAt: { type: Date, required: true },
  recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { _id: false });
const offer = new Schema({
  supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
  versions: [version],
  archivedAt: Date,
  archivedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { _id: false });
const schema = new Schema({
  _id: { type: Schema.Types.ObjectId, ref: 'Part', required: true },
  revision: { type: Number, required: true },
  preferredSupplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
  offers: [offer],
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true, versionKey: false });
module.exports = mongoose.model('PartPricing', schema);
