const DAY = 86_400_000;

export function utcDayStart(instant) {
  const day = new Date(instant);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

// Date-only customer terms include their entire final UTC day. Preserve
// explicit legacy times, standalone vendor terms and caller-supplied ranges.
// Customer-only projections may omit type. Never apply this to a vendor link.
export function contractEndExclusive(contract) {
  const end = new Date(contract.endDate ?? NaN);
  if (contract.type !== 'vendor' && +end % DAY === 0) end.setUTCDate(end.getUTCDate() + 1);
  return end;
}

// Core's by-contract filter uses $lte. Keep its existing exact timestamp
// behavior for timed terms and only expand calendar-day ends.
export function contractLastInstant(contract) {
  const end = new Date(contract.endDate);
  const until = contractEndExclusive(contract);
  return +until > +end ? new Date(+until - 1) : end;
}
