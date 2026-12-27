import mongoose from 'mongoose';

// Financial numbers are separate from the existing contract/day counter.
// The calling service must supply a verified organization and server creation time.
export const prefixes = Object.freeze(['FI', 'FIF', 'CA', 'VR']);
const lastSequence = 99_999;

function yearFor(createdAt) {
  if (!(createdAt instanceof Date) || !Number.isFinite(createdAt.getTime())) {
    throw new TypeError('A valid creation timestamp is required');
  }
  const year = createdAt.getUTCFullYear();
  if (year < 1000 || year > 9999) throw new RangeError('Invalid creation year');
  return year;
}

function series(prefix, createdAt) {
  if (!prefixes.includes(prefix)) throw new TypeError('Unknown financial record type');
  return prefix + '-' + yearFor(createdAt);
}

export function formatNumber(prefix, createdAt, sequence) {
  if (!Number.isSafeInteger(sequence) || sequence < 1 || sequence > lastSequence) {
    throw new RangeError('Financial sequence outside supported range');
  }
  return series(prefix, createdAt) + '-' + String(sequence).padStart(5, '0');
}

export function matchesNumber(value, prefix, createdAt) {
  if (typeof value !== 'string' || !/^(FI|FIF|CA|VR)-[0-9]{4}-[0-9]{5}$/.test(value)) return false;
  const sequence = Number(value.slice(-5));
  return sequence > 0 && value === formatNumber(prefix, createdAt, sequence);
}

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  sequence: { type: Number, required: true, min: 1, max: lastSequence, validate: Number.isSafeInteger },
}, {
  collection: 'financialSequences', versionKey: false, strict: 'throw',
  autoCreate: false, autoIndex: false, bufferCommands: false,
});

export function financialNumberAllocator(connection) {
  const Counter = connection.models.FinancialSequence ||
    connection.model('FinancialSequence', counterSchema);

  // Use the built-in _id index. A consumed number is never put back on failure.
  return async function allocate({ organizationId, prefix, createdAt }) {
    if (!mongoose.isObjectIdOrHexString(organizationId)) throw new TypeError('Invalid organization');
    const id = String(organizationId).toLowerCase() + ':' + series(prefix, createdAt);
    const filter = { _id: id, sequence: { $gte: 1, $lt: lastSequence } };
    const increment = { $inc: { sequence: 1 } };
    const options = { new: true, setDefaultsOnInsert: false };
    let row;
    try {
      row = await Counter.findOneAndUpdate(filter, increment, { ...options, upsert: true }).lean();
    } catch (error) {
      // First-use race or a counter already at its limit. Never restart at one.
      if (error.code !== 11000 || error.keyValue?._id !== id) throw error;
      row = await Counter.findOneAndUpdate(filter, increment, options).lean();
      if (!row) throw new RangeError('Financial sequence unavailable or exhausted');
    }
    return formatNumber(prefix, createdAt, row.sequence);
  };
}
