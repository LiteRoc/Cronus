import mongoose from 'mongoose';

// One atomic append per submission, including multi-asset decisions. Mongo's
// built-in _id index serializes first writes without a deployment migration.
const ledger = new mongoose.Schema({
  _id: mongoose.Schema.Types.ObjectId, // contract
  facilityId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
  version: Number,
  events: [mongoose.Schema.Types.Mixed],
}, { collection: 'coverageDecisionLedgers', autoCreate: false, autoIndex: false, versionKey: false });
export default mongoose.model('CoverageLedger', ledger);
