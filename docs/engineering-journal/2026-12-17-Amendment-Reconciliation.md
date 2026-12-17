# Phase 4 · Post-amendment reconciliation

December 17, 2026 | [Previous checkpoint](2026-12-17-Contract-Reporting-Checkpoint.md)

The published application commit is `6b699c8`, a direct descendant of
`665e9d7`. Local `ea012e3` has the same parent and identical file tree.
Use the published lineage for integration. This checkpoint adds documentation
only. No schema migration runs on startup.

## Why a review queue

Work can be requested during the interval between a proposed effective date
and actual application. Pending exposure stops listing that addition once it
is applied. Applying it does not establish that every earlier service event
belongs to the contract. Phase 4 gives an administrator a separate decision
for each eligible order. No report read assigns costs.

## Review and decision rules

1. Select the facility and active customer contract. In the Sigma report,
   choose **Check for work orders**. This queue ignores the report period.
   Check incomplete-review warnings before interpreting an empty list.
2. Contract Service supplies the scope via
   `GET /contracts/:id/amendment-review-scope`. Applied non-base additions
   require usable IDs, numbers, assets and dates. Assets must still be covered.
   Requests qualify from the later of effective date and contract start
   through the application instant, before the exclusive contract end.
3. Core serves `GET /workorders/amendment-review/:contractId`. It verifies
   the selected facility and checks unlinked, non-archived, non-deleted
   orders. The list also returns visible decisions. Missing assets and
   skipped additions are reported separately. More than 500 matching
   orders, including history and pre-filter candidates, stops the review.
4. Review the equipment identity, amendment, request and service dates,
   labor and direct cost. Incomplete pricing, incomplete work, missing or
   out-of-range service dates, repeated coverage changes and competing
   coverage can block linking. Verify the underlying evidence first.
5. **Review later** makes no write. **Exclude from amendment** records
   only the selected match and leaves the order unlinked. **Link to contract**
   sets the order's contract reference. Both decisions require confirmation
   and a nonblank reason of at most 500 characters. There is no undo in this UI.
6. Core handles `POST /workorders/amendment-review/:contractId/:orderId`.
   The server derives the actor, rechecks scope and compares the review
   revision. One conditional order update appends the decision and, for a
   link, assigns the contract. It preserves recorded labor, parts and prices.
   Stale or competing requests can return 409. Refresh the queue and inspect
   history after any uncertain save before deciding again.
7. A link refreshes the queue, visible report and profitability data.
   Verify the request period contains the order once. The report uses
   current whole-order costs selected by request date. This remains an
   operating estimate before overhead. A link does not reprice the contract.

The embedded history includes actor, timestamp, reason, decision, order
context, amendment identity, dates, cost snapshot and revision. It is hidden
from ordinary model selections. Queue history depends on current visibility.
It is not an independent immutable ledger. The contract recheck and Core
write span two services. They do not form a distributed transaction.

## Verification and data repair

- Integration ran 62 backend checks across the Sigma endpoint, amendment
  lifecycle and contract value suites. The focused report and detail page
  suites passed 20 tests. TypeScript passed with the existing 5.0
  ignoreDeprecations override. Counts include earlier focused cases.
  Tests used synthetic records and isolated database fixtures.
- Coverage included facility and role constraints, stale reviews, competing
  submissions, exclusion, date conflicts, a single cost impact and preservation
  of inputs. Full Core and frontend runs remain unverified for the isolation
  issue recorded in the previous checkpoint.
- The owner started all three application services on Ubuntu. Initial reads
  identified legacy additions without stable identifiers. The owner backed up
  two affected documents, added 13 missing amendment IDs and verified 14
  unique IDs across those documents. Comparing with the backups after removing
  only newly generated IDs found no other differences. Preserve the backups.
  Each document was updated separately. This is not a general migration.
- After refresh both active reviews returned no matches without warnings.
  Submitted work remained pending and excluded from the unchanged estimate.
  A draft contract did not expose the queue. No live link or exclusion was
  exercised. Do not change approval status solely to test this workflow.

## Financial investigation and next design

The deployed value service reproduced an inflated estimate from a cumulative
import. It starts with `totalValue` and adds signed, applied deltas except
those with `excludeFromFinancials`. The `setsBase` marker is legacy metadata.
Counting the original inventory once eliminated duplication in an isolated
calculation. That exercise did not reconstruct subsequent customer billing.
Do not globally change the meaning of the legacy marker or overwrite the
baseline with the most recent invoice amount.

The investigation also found a vendor cancellation inside a fully credited
month, a line disappearing across invoices, distinct billing groups, competing
asset identifiers, a replacement under warranty and a master schedule with a
date-adjustment letter. Invoice totals and schedules did not always agree.
Keep customer documents and the equipment reconciliation outside Git.

Phase 5 should distinguish asset identity and retirement, contract coverage,
warranty, customer rates and invoices, vendor responsibility, credits and
work performed. Preserve source dates, unresolved discrepancies and correction
history. Start with a read-only comparison and synthetic acceptance examples.
No historical corrections, accounting postings or Phase 5 code are included.

## Runtime and recovery

Ubuntu validated detached `6b699c8`. Preserve local changes in
`core-service/src/routers/assetsRouter.js`,
`core-service/src/routers/departmentRouter.js` and the untracked
`core-service/src/services/departmentCreation.js`. Moving remote refs does
not change the runtime. Documentation alone needs no restart.
If rolling back application code, coordinate all three services. The prior
application baseline is `665e9d7`. A rollback does not undo links, audit
entries or ID repairs. Compare later edits before any separately approved
recovery. Never restore complete historical documents over new activity.
