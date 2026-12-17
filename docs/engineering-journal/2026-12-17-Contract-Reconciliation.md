# Phase 5A — Read-only contract reconciliation

December 17, 2026 | [Phase 4 checkpoint](2026-12-17-Amendment-Reconciliation.md)

Application commit `4564885` builds on `ba8a791`. The contract service and
frontend changed together. Core and MongoDB continued running during the
Ubuntu checkout. No migration, new persistence or background job is required.

## Reading the report

Generate a Sigma internal report as an authorized administrator. Compare
the following sections before relying on the operating estimate.

1. The annual rate is a snapshot at the last covered instant of the selected
   period in UTC. The prorated value uses the timeline across the period.
   Inspect the opening base and each applied financial change in effective
   date order. Pending and financially excluded changes do not contribute.
2. A positive base within one cent of positive included changes triggers a
   possible duplicate baseline warning. Review the original inventory and
   applied amendments. The warning does not establish a corrected rate.
   The existing rate, estimates and margin calculation remain in use.
3. Equipment checks use current membership and current asset metadata even
   for historical periods. Review inactive or retired members, missing
   serials and shared serials by asset identity. A shared serial can involve
   two different records. Never infer a removal date from current status.
4. Review vendor terms for missing or invalid dates and missing equipment and equipment outside
   current membership. A clean result cannot verify external cancellations,
   renewals, credits, invoices or periods of manufacturer warranty.

The contract service reads facility-scoped equipment through the Core batch
API in groups of 100, with a five-second lookup budget and a 1,000-member
limit. Missing, partial and unavailable results must remain visible. A
failed lookup cannot establish that all equipment passed review.

## Verification

The implementation checkpoint recorded 63 contract integration checks,
28 native report and CSV checks, 21 frontend checks and TypeScript validation.
The 28 native checks passed again during integration with synthetic inputs,
including six CSV checks for quoting, formula handling, signed changes,
missing costs, pending exposure and estimates. Full application suites
were outside this rerun.

Two November dashboard reviews exercised opposite baseline outcomes.
The warning case surfaced both sides of a shared serial and inactive or
retired equipment. The comparison case retained a single included change
and an inactive equipment exception without a baseline warning. Both
reported complete equipment lookup. Identifying these exceptions does
not validate the underlying coverage or customer billing.

## Export validation

Both November exports matched the dashboard reviews. Each running annual
rate, signed difference, fee line, fee subtotal, estimated contribution and
margin was checked arithmetically. Current asset counts and exception rows
agreed. The duplicate warning appeared only in the expected case. Pending
labor converted correctly and its cost stayed outside the estimate. Actual
accounting results remained unavailable. The comparison verifies export
consistency only. It leaves billing and historical coverage unresolved.

Compare the original CSV from Download CSV for Excel to the same report.
Check the contract and inclusive UTC dates, signed base difference, each
running rate, equipment review rows, recurring fees, direct maintenance,
contribution and estimated margin. Verify actuals remain unavailable.
Keep pending exposure separate from linked costs. The dashboard uses
hours for pending labor while the CSV uses minutes.

## Follow-up

- Reconcile billed revenue against the calculated rate using dated invoice
  periods, recurring and one-time lines, credits and supporting evidence.
  Aggregate billing can hide offsetting changes. Keep unresolved variances
  visible without issuing credits or rewriting amendments.
- Model retirement, removal decision, customer coverage, customer billing,
  vendor responsibility and warranty as separate events. Preserve source
  dates when they conflict. Do not infer that all equipment moved together.
- Review unlinked historical orders against dated coverage separately from
  the Phase 4 queue. Preserve actual labor. A closed administrative order
  does not prove that a scheduled PM occurred. A repair quotation alone
  is not an incurred expense.
- Retain sources and customer-specific findings outside the repository.
  No operational edits, automatic links or financial corrections were made
  during this review.

## Rollback

Restore the prior application versions together at `ba8a791` using the
controlled stop, checkout and restart sequence for the frontend and
contract service. Preserve unrelated working changes. Refresh the browser
and regenerate a report. There is no Phase 5A database rollback.
