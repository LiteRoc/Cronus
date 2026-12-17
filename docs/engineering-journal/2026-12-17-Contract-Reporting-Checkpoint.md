# Contract reporting checkpoint through Phase 3

December 17, 2026

The integration range starts after `38bb37e` and ends at `f798829`. It contains
21 commits in one line of history. The owner exercised the Phase 3 code on the
Ubuntu test instance. This entry records the code and observed behavior before
the main branch update. It does not certify another deployment.

## Earlier changes included in this integration

| Area | Commits | Behavior and reason |
| --- | --- | --- |
| Asset lifecycle | 46d49b5, 61540f3, 0d9564a, 5c399e8 | Preserve URL filters and pagination, separate equipment age from service age, support manufacture-based review under approved policies and preserve cache fingerprints when the age basis is absent. |
| Inventory quality | 8c97913, 6d0585b | Persist model numbers, retain imported attributes on edit, record physical identification reviews and filter by verification status. |
| Service and costs | 73ca99a, 10374c9 | Separate vendor work and service reports from internal time. Provide audited administrator review of completed work-order costs. |
| Parts | 0ad7948, 390d686, b24c6b7, fcfc675 | Track supply source, distinguish manufacturer from supplier, retain offers and price history, show facility-scoped usage, rank compatible parts and reconcile actual expenses. |
| Operations | 053141b, 3bb1d03 | Classify active orders, split backlog by type and preserve calendar dates across time zones. |
| QA | 7ebe9cc | Add account management and facility-scoped read-only QA access using a separate token audience. Operational access remains separate. |

The earlier year-end and PDF work at `21fb7f9` was already in the starting
main history. Earlier journal entries describe their own publication status.

## Phase 1 · Vendor terms and PM counts

| Commit | Change |
| --- | --- |
| b1bd56a | Track vendor agreement terms, renewals and recurring fees. Renewals reference the previous link and retain the prior term. |
| f0d6ffb | Show equipment identifiers, count distinct selected contract members and filter the picker without mutating the selection. Supplement the paged facility list with contract equipment. |
| e3afce6 | Permit PATCH preflight from the existing frontend origins. Authentication and administrator checks still run on the edit request. |
| 9ba6a23 | Use one classification rule for the Sigma report, contract overview and vendor metrics. Count exact Planned Maintenance, Preventive Maintenance and PM labels, preferring workOrderType over legacy type. |

An imported agreement opened as a new link when Renew was selected. The
subdocuments lacked internal IDs even when vendor IDs were present. The owner
backed up two affected test contracts and added 12 missing IDs. The comparison
against the backup verified uniqueness and no other record changes. This was a
one-time data repair. The merge does not run a migration. A blank commercial
agreement number alone does not establish a missing internal ID.

For split coverage, use separate asset groups and enter each group's annual
amount once. The commercial number may repeat. The old agreement ends on its
last covered calendar day. The renewal may start later, preserving a real gap.
Verify the proposed start against the agreement before accepting the suggested
next day. Overlapping terms for the same vendor require distinct equipment or
complementary parts-only and labor-only coverage on shared equipment.

## Phase 2 · Operating estimate before overhead

`72f6c87` adds an operating estimate to the administrator-only Sigma report
and CSV. Contract Service owns the calculation. Core supplies canonical costs.
Use the selected facility and an eligible customer contract with
`GET /contracts/:id/sigma-report`. Start and end dates are inclusive UTC days.
Internally the report clips its half-open interval to the existing contract
term. Vendor end dates are inclusive. Each fee is rounded to cents after
prorating annual cost over covered days using a 365-day denominator.

1. Prorate the annual contract value along the applied, financially included amendment timeline.
2. Subtract the sum of recurring fees and the complete direct maintenance total. Labor, travel, parts and direct vendor charges already make up that total.
3. Divide the remaining contribution by positive prorated value for the percentage margin. Keep losses visible. Suppress margin for nonpositive value.

The report uses current totals for linked orders requested during the period.
Work dates and invoice dates may differ. The estimate excludes overhead and
unlinked work. It cannot establish cash receipts or accounting profit.
The original accounting contribution and margin fields remain null.

Missing or inconsistent costs, unknown agreement prices, possible overlap
between positive recurring fees and direct vendor charges, out-of-term
periods, unsupported amounts and future days can block an estimate. The
overlap safeguard is conservative even when vendors differ. Review warnings
for open work, no linked orders, no vendor lines or the current partial day.

## Phase 3 · Pending amendment exposure

`f798829` adds a separate read-only review section and CSV rows. The API field
is `pendingExposure`. An absent or null section differs from a failed lookup
and from a successful lookup with no matching orders.

- Contract Service selects current submitted or approved, unapplied additions. Drafts, removals, updates and already-covered assets do not contribute. Annual changes are proposals, not booked amounts.
- Core serves `GET /workorders/reports/unlinked-work` for administrators using the selected facility, validated asset IDs and UTC bounds. It checks asset ownership and excludes archived, deleted and linked work orders. The lookup accepts up to 100 assets and 500 candidate orders. A shorter period can reduce the order count.
- Eligibility uses the request timestamp within the reporting window, on or after the proposed effective date, through generation time. An earlier request can qualify even when submission occurred later. The report reflects today's amendment status and cannot reconstruct an earlier approval state.
- Contract Service verifies the returned scope, rejects duplicate rows and lists each distinct order once across matching amendments within the same report. Separate contracts may still require review for overlapping proposals. Incomplete pricing retains the known subtotal and withholds the complete exposure. Lookup failure leaves the Phase 2 estimate intact and flags the review as unavailable.
- The review cannot link or exclude an order. Applying an amendment removes it from pending review and does not by itself establish that earlier orders were reconciled. No pending cost or annual change enters the operating estimate.

## Owner validation on Ubuntu

| Scenario | Observed result |
| --- | --- |
| Vendor edit and renewal | After ID repair the renewal form retained the previous equipment. After the preflight fix both split groups displayed the corrected expiration date. |
| Renewal boundary | A two-day report counted the outgoing term once and each incoming coverage group once. Continuing agreements counted both days. |
| Linked maintenance | A planned and a corrective order counted as two orders and one PM. The operating contribution and margin matched independent arithmetic. |
| No linked activity | The estimate displayed the warning about unlinked work. The fee calculation retained both split groups. |
| Pending addition | The November report found one completed, unlinked injector PM and displayed its hours and known cost separately. The pending annual change and cost stayed outside the operating estimate. |

These checks used the test instance. Automated tests use synthetic data.
Live CSV validation, incomplete pricing and competing amendments were not
demonstrated by the owner's screenshots.

## Verification record

- Phase 3 focused runs passed 99 integration and service tests, 40 frontend
  contract tests and 28 native reporting and CSV tests. The database-backed
  integration tests used isolated MongoDB instances and synthetic records.
- Integration review passed all 248 Contract Service Jest tests across 15
  suites and repeated the 28 native reporting and CSV checks. These counts
  overlap the focused runs. Frontend application type checking passed with
  TypeScript 5.6.3 and a command-line ignoreDeprecations override of 5.0.
- The full Core and frontend suites remain unverified. Automatic approval
  review rejected the runs after reporting Visual Studio telemetry traffic.
  The component responsible and payload were not verified. Investigate in
  an approved isolated environment before repeating either suite.
- The integration is a fast-forward from the reviewed base. The checkpoint
  adds documentation only to the Phase 3 application tree. No Phase 4 code,
  operational records, imports, generated reports or local overrides are included.

## Handoff and deployment

The Ubuntu checkout was detached at `f798829` for validation. Preserve local
edits to `core-service/src/routers/assetsRouter.js` and
`core-service/src/routers/departmentRouter.js`, plus the untracked
`core-service/src/services/departmentCreation.js`. They are outside this
checkpoint. The Ubuntu runtime is not a pristine checkout. Syncing Git refs
does not require switching its worktree or restarting containers.

When upgrading an older environment, verify the target and local overrides
first. Core must provide the new lookup for Phase 3. Verify Core, Contract
Service and frontend together. The earlier Phase 2 baseline is `72f6c87`.
Rolling back code does not reverse data edits, account changes or renewals.
Never restore the earlier repair backup over subsequent changes without a
separate comparison and recovery plan.

Phase 4 is proposed only. Keep review candidates visible after application,
verify effective coverage and facility ownership again, require explicit
review for link or exclusion, and preserve a reason, actor and timestamp.
Design for concurrent decisions, duplicate prevention and repeat requests.
Resolve request date versus actual service date before implementing writes.
