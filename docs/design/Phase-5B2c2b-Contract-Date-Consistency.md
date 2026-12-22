# Phase 5B.2c.2b - Customer contract date consistency

December 22, 2026. Business rule confirmed. Initial review of release
`7c9d9cc` complete. Released and verified on Ubuntu at `eb20896`.

## Confirmed business rule

Customer coverage includes both the start date and the entire end date.
A June 30 end covers service through June 30. A contiguous successor
starts July 1. Each calendar day belongs to exactly one of those terms.
Keep the 365-day proration divisor, including in leap years. A full
calendar month remains a full billing month.

## Reproduction

Synthetic service calls used UTC midnight dates, no amendments, a $3,650
annual customer rate and a $365 annual vendor rate spanning the test term.
The numbers below are covered days calculated from the two estimates.
The expected billing and reconciliation functions agreed on the contract
month flags. Schedule completeness is a separate check.

| Report range | Customer end | Observed days | Required days | Observed vs required contract month |
|---|---|---:|---:|---|
| June 1-30, 2027 | June 30 | 29 | 30 | Partial to full |
| June 30 only, 2027 | June 30 | 0 | 1 | Partial to full |
| July 1-31, 2027 | June 30 | 0 | 0 | Outside remains outside |
| June 1-30, 2027 | June 1 | 0 | 1 | Outside to partial |
| February 1-29, 2028 | February 29 | 28 | 29 | Partial to full |
| June 1-29, 2027 | June 30 | 29 | 29 | Partial to full |

The last row and the June 30-only row remain partial **report** months.
The customer term starts in 2026 for all six cases. January 1 through
June 30, 2027 spans 181 days. A synthetic $365 annual fee should yield
$181 over that interval. Compare unrounded amounts before rounding each
reported line. This exercise establishes no actual invoice adjustment.

A separate call to `buildSigmaReport` used an in-memory core stub.
For a June 1-30 term it requested work orders only through
`2027-06-29T23:59:59.999Z` and valued June at $290 instead of $300.
For a June 30-only contract the report rejected the financial inputs.
No live work orders or agreements were queried.

## Where the cutoff enters

Paths below are relative to `contract-service/src` unless specified.

| Area | Finding and correction to test |
|---|---|
| Pricing and remaining value | `services/contractValueService.js` caps proration at the stored end instant. `controllers/contractValueController.js`, `controllers/contractController.js` and `services/amendmentPreviewService.js` independently pass that same end. Correct both the cap and remaining-term callers. Preserve explicit range ends and as-of instants. |
| Vendor fees | `services/vendorAgreements.js` already includes the vendor end day but clips at the raw customer end. `services/vendorChangePreview.js` already advances the selected period end. Apply the customer rule only once. Test vendor-first, customer-first and coincident expiry. |
| Report and work orders | `services/sigmaReportService.js` advances the report end but clips to the raw term end. `services/contractReconciliation.js` reads the rate one millisecond before that cutoff. `services/contractOverviewService.js` passes the raw end or now. The by-contract route in `core-service/src/routers/workOrderRouter.js` accepts an inclusive upper instant. Align report and overview without including the next day. |
| Billing | `services/expectedBilling.js` and `services/billingReconciliation.js` compare month boundaries to raw dates. `controllers/equipmentBillingController.js` also requires the next month start to be at or before the stored end for POST. Thus a complete final month can be blocked. Test the save path with synthetic data and retain all other confirmation checks. |
| Same-day terms | The creation form and controller allow equal dates. Expected billing, Sigma reporting and amendment review reject equality. Apply validity checks after calendar conversion. |
| Contract detail | `frontend/src/pages/Contracts/Contracts/ContractDetailPage.tsx` subtracts one millisecond from the stored end when finding the last month. An end on the first can hide the correct default month. |
| Eligibility and automation | Asset lookups in `controllers/contractController.js` already compare normalized days inclusively. Preserve this. `controllers/amendmentReviewController.js` uses strict overlap comparisons that can miss a shared day. `jobs/contractLifecycleJob.js` compares an instant to the raw end and could expire early if enabled. It was disabled at deployment. Verify consumers of amendment review dates and scheduler behavior in isolation. |

## Proposed implementation and verification

1. Retain stored dates and the current UTC calendar convention. Derive
   a start-inclusive, end-exclusive range once from the customer dates.
   For June 30 the upper bound is July 1 at 00:00 UTC. Use one millisecond
   before it only for inclusive timestamp APIs. Preserve earlier report
   limits, current-time limits and the first uncovered cancellation date.
2. Before rollout, check whether any imports use a first-uncovered date
   or non-midnight timestamp. Do not silently shift ambiguous records.
   Review customer-specific callers separately from vendor terms and
   standalone vendor contracts. Do not rewrite dates or confirmed history.
3. Add regression cases for the matrix, single days, year rollover, UTC
   dates across daylight saving changes, and contiguous successors. Verify
   final-day amendments, exact midnight and late work orders, July 1
   exclusion, and matching preview, report and CSV amounts. Test whether
   existing confirmation fingerprints need separate review.
4. Update the signed-changes case in
   `services/_tests_/sigmaReport.native.test.mjs`. It currently expects
   February 14 as the cutoff for a February 15 end. Include the final
   amendment and verify $3,650 at February 15 23:59:59.999 UTC. Audit
   fixtures that used next-day dates to model an exclusive boundary.
5. Keep lifecycle automation disabled during review. Use isolated tests
   for activation, expiration, competing contracts and work order linkage.
   Repeat the read-only preview after deployment before relying on totals.

[Deployment evidence](../engineering-journal/2026-12-22-Vendor-Agreement-History.md)

## Local implementation and verification - December 22, 2026

The working branch interprets UTC midnight customer ends as inclusive
calendar dates. It preserves explicit non-midnight timestamps and standalone
vendor contract semantics. Only contract ends are converted. Report ranges,
as-of instants, vendor period ends and cancellation dates keep their own
boundaries. Core receives the last included millisecond for by-contract
requests and the next midnight for exclusive amendment review queries.

The synthetic matrix above now produces the required results. The final
day contributed one day of customer value and vendor cost. The isolated
equipment billing endpoint accepted a full June decision and rejected July.
The Sigma endpoint included the final millisecond and excluded the next
midnight. Adjacent contracts did not trigger a shared-day warning. The
lifecycle test activated a customer term on its last date and expired it
at the next midnight. No scheduler was started.

Local checks passed 304 Jest tests in contract services, routes and jobs,
44 native tests and 77 frontend contract tests. TypeScript and whitespace
checks passed. These checks did not inspect production records.

Compare ambiguous imported midnight end dates with their source
agreements. An old first-uncovered date is indistinguishable from a last
covered date by timestamp alone. No migration is included. The billing
snapshot hashes stored dates and inventory, so this calculation change
alone does not invalidate confirmations. Review any affected previously
confirmed periods separately.

## Deployment acceptance

The [December 22 deployment](../engineering-journal/2026-12-22-Contract-Date-Consistency.md)
passed both read-only checks. The vendor estimate included the last covered
day and equipment billing recognized a complete final calendar month.
No live schedule confirmation or vendor change was needed.
