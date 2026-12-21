# Monthly CAM reconciliation

Phase 5B.2c.1 design and interface approved December 21, 2026. [Deployed and reviewed](../engineering-journal/2026-12-21-Monthly-CAM-Reconciliation.md) at `f981257`.

## Approved scope

1. Show a preliminary difference when the monthly evidence passes the checks below.
2. Show confirmed amounts above and below schedule separately, alongside signed
   net variance and the number of comparable months.
3. Keep the dashboard read-only. Phase 5B.2c.2 will address explanations,
   management approvals and corrective actions.

## Reviewer workflow

Use the existing Reconciliation tab and report date range. Keep the issued
document totals separate from service-month comparisons. A later credit can
change an earlier service month. Adding the two views would double count.

1. Show the report timestamp, comparable months out of all selected months,
   total above schedule, total below schedule and signed net difference.
   Label a subset explicitly, for example "Partial net, 2 of 4 months".
2. Start with all months in date order. Offer Needs review, Above, Below
   and Matched filters. Keep summary totals tied to the labeled date range.
3. Select a month to see recurring charges, adjustments, credits, one-time
   charges, document links and every reason blocking comparison. Open
   Equipment billing at that service month or the existing invoice detail.
   Preserve the range and filters on return. Refresh after changes.
4. Keep confirmation in Equipment billing. The dashboard cannot change
   decisions, approve adjustments, issue credits or send notices.

## Example using synthetic amounts in USD

| Month | Schedule subtotal | Confirmed expected | Net recurring | Preliminary difference | Confirmed variance | Review |
|---|---:|---:|---:|---:|---:|---|
| January | 1,000 | 1,000 | 1,100 | — | +100 | Above |
| February | 1,000 | 1,000 | 960 | — | -40 | Below |
| March | 1,000 | — | 1,050 | +50 | — | Schedule unconfirmed |
| April | 1,000 | 1,000 | — | — | — | Missing recurring invoice |

Two of four months comparable. Above totals $100, below totals $40 and
partial net is +$60. Full-range variance is unavailable. The March estimate
does not enter any confirmed total. No comparable months means no totals.
An exact confirmed match displays $0.00. A variance alone establishes
neither a customer credit nor an amount due.

## Approved comparison rules

- Use signed integer cents. Sum annual billable prices before rounding once
  to monthly cents. Apply the same historical eligibility and decision
  checks as Equipment billing. Never derive prices from invoices or vendors.
- Net recurring includes recurring charges, signed recurring adjustments and
  applicable credits allocated to the original service month. Keep additional
  services separate. Verified recurring activity alone cannot establish that
  invoice history is complete.
- Confirmed variance equals net recurring less confirmed expected CAM.
  Preserve all existing billingVariance gates. Show confirmed above and
  below amounts separately so offsetting differences remain visible.
- Show net recurring less the schedule subtotal as a preliminary difference only
  for a closed full month with a resolved opening balance, a current complete
  set of eligible decisions and verified allocated recurring charges. Only
  schedule or invoice-history confirmation may still be pending. Show which
  evidence remains outstanding. Never substitute the preview for variance.
- Missing invoices, duplicate concerns, incomplete decisions, unresolved
  allocations, pending drafts, stale evidence, partial periods and failed
  reads suppress the preview. Distinguish missing from a verified zero,
  including fully credited charges and independently confirmed no billing.

## Implementation boundaries

Extend the admin-only Sigma report for the exact facility and customer
contract. Share the equipment controller's scoped, sorted document read,
inventory key, invoice fingerprint and latest-revision validation. The
current report projection omits scope, version and history fields needed
by those checks. Keep internal IDs, evidence, actors and keys server-side.
Read once per report and reuse one generation time. Apply monthlyInventory
per service month. Avoid a separate network request per month.

Reuse billingVariance for confirmed amounts and comparable counts. Return
separate nullable schedule subtotal and preliminary difference fields plus
review reasons. Compute summary amounts on the server. Preserve existing
issued totals, exceptions and links. A failed schedule lookup must leave
verified invoice detail readable. An unavailable billing read must never
produce a zero. Discard stale responses on facility, contract or range changes.

## Acceptance and sequencing

| Synthetic check | Required result |
|---|---|
| Four example months above | $100 above, $40 below, +$60 partial net, 2 of 4 comparable |
| Equal confirmed differences of +$75 and -$75 | $75 above and $75 below remain visible even when net is $0 |
| Eligible schedule and verified charges agree but confirmation is pending | Preliminary $0, no confirmed match, excluded from totals |
| No invoice and no independent evidence | Missing recurring invoice, no difference, no implied zero |
| Confirmed no billing for a closed full month with no conflicting activity | Actual $0, variance still requires all other checks |
| Verified recurring charge fully credited | Net recurring $0, preserve links to both documents |
| No comparable months | Show the count and reasons, leave financial totals unavailable |
| Opening, filtering and drilling into the dashboard | No writes, confirmations, adjustments or notices |

Use synthetic fixtures for the four rows above, exact matches, all-pending
ranges, deferred starts, mid-month additions, inactive equipment, shared
serials, later credits, duplicate invoices, confirmed no billing, stale
checks, partial months, failed reads and cross-facility denial. Compare each
month with Equipment billing. Test desktop and phone navigation, return
filters and older report payloads. Verify existing CSV output is unchanged.

Proposed follow-ons are discrepancy review and resolution history in
5B.2c.2, then PDF, expanded CSV and management reporting in 5B.2c.3.
Export parity remains required when comparison fields reach the CSV.
Historical imports and live approvals need separate scope.

## Pre-release implementation verification

The contract report shares the Equipment billing document projection,
inventory digest and invoice fingerprint. Monthly cutoffs and eligible
decisions are checked separately. The existing CSV retains its prior fields.
On return from a drill-down the dashboard refreshes the selected range
and preserves the filter.

Targeted checks passed on the feature branch on December 21, 2026.
The 127 Jest tests used synthetic data with isolated MongoDB for endpoint
tests. Another 34 native report and CSV checks and 42 Vitest tests passed.
The application type check used the existing --ignoreDeprecations 5.0
override. Offline Chrome at 1360 and 390 pixels verified all filters, the
partial net total and sample detail navigation. Preview links open simulated
records. No live data, deployment or financial actions were involved.
