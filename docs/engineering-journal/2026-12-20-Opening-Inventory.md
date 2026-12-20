# Phase 5B.2b.2 — Opening inventory reconciliation

December 20, 2026 · Release review from `0be4839`

## Why the annual value can double

The value timeline adds financially included applied amendments to the stored
annual base. A legacy import can already include all those additions in the
base. A match within one cent prompts review. It does not establish which
amount is correct. Monthly CAM decisions and actual invoice allocations are
independent of this historical annual valuation.

## Review and approval

Open Contract Detail → Amendments → Review opening inventory. GET on
`/contracts/:id/opening-inventory` reads a selected facility's customer
contract and checks equipment ownership through Core. Deployment and viewing
do not change financial data.

Compare the original signed prices, dates and equipment with the proposed
base. The full applied ledger must match the positive stored base within a
cent. The first addition must be unique on the contract start date and its
distinct equipment prices must sum to its amount. Ambiguous records require
investigation. No arbitrary replacement amount is accepted.

Only a separately authorized admin should submit the POST. It requires the
review token, evidence, rationale and explicit attestation. A single conditional
contract update checks the original fields and version, stores the original
and corrected values, actor, time and evidence, and identifies the opening
amendment. The value timeline then counts it once. Later amendments retain
their dates. A conflict requires reloading the review.

The operation recalculates historical estimates. Invoices, schedule revisions
and coverage remain intact. The changed inventory key invalidates previous
monthly confirmations. There is no in-app undo. Reverting application code
alone after approval would lose the opening exclusion and risk double counting.

## Pilot review checkpoint

The offline example used a stored base of $383,524.74 and nine applied changes
totaling $383,524.75. The proposed opening amount is $94,881.90 plus
$288,642.85 in later changes. Verify all live inputs independently. The
November equipment subtotal of $15,281.33 across 33 decisions is a separate
control. Do not approve a correction, confirm billing or issue credits as part
of deployment.

## Verification

The release rerun passed 79 Jest tests, 22 native Sigma report tests and
18 Vitest tests. Coverage includes isolated MongoDB concurrency, facility
and role enforcement, stale reviews, price mismatches, history preservation,
dated valuation and proration. Frontend type checking passed with the existing
command-line override `--ignoreDeprecations 5.0`. The offline desktop and
phone walkthrough used simulated requests. Live deployment and baseline
review remain pending.
