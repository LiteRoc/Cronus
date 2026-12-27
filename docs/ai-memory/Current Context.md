# Current Context

## December 27, 2026 - Phase 5B.2c.3c.2a implementation checkpoint

The eight increments are implemented. Jason reviewed the fictional investigations and agreed to prepare a standalone investigation release before 2b. This revises the earlier combined release plan. [RC1 and rollback](../design/Phase-5B2c3c2a-Release.md) and the [engineering journal](../engineering-journal/2026-12-27-Financial-Foundation.md) describe the remaining checks. Financial Access Control remains the last documented deployment.

RC2 adds default-off startup and passes isolated Windows staging with synthetic sign-in and restore checks. Next verify Gitea parity, Ubuntu runtime and target staging before asking for deployment approval. No live entries or evidence uploads yet. Keep assignment work and Ubuntu edits separate. Earlier planning notes below are historical.

## December 27, 2026 - Financial design checkpoint

Phase 5B.2c.3c.2 design is agreed across 25 scenarios, seven interface reviews and ten delivery increments. **Next is [2a technical planning](../design/Phase-5B2c3c2a-Handoff.md)** for investigations, independent findings, source links, private drafts and audit history. Review the technical design with Jason before application code. The first production candidate is Investigation Mode after 2a and 2b pass together. No live financial intake or application changes in this checkpoint.

Use the [decision record](../design/Adjustments-Recoveries.md), [mockup](../design/Adjustments-Recoveries.html), [implementation plan](../design/Adjustments-Recoveries-Plan.md) and [journal](../engineering-journal/2026-12-27-Financial-Design-Checkpoint.md). Financial Access Control remains the last documented release. Preserve unrelated local assignment work and Ubuntu edits.

## December 26, 2026 - Phase 5B.2c.3c.1 closed

Financial Access Control shipped at `07d8c36`. Jason confirmed live access to Financials, customer invoices, equipment billing and reconciliation. Financial grants supplement existing role and facility rules. An administrator without a grant has no financial access. The [release journal](../engineering-journal/2026-12-26-Financial-Access-Control.md) records verification and recovery limits.

The [original handoff](../design/Phase-5B2c3c2-Handoff.md) records the starting point for the design review. The ledger and restricted evidence storage remain design work. Preserve the separate local assignment work and three Ubuntu edits. The closeout commit is documentation only. Ubuntu should remain at the application release.

## December 25, 2026 - Contract reporting

Reconciliation and customer profitability now use the same explicitly linked work orders. Reporting uses the request date first and falls back to completion only when the request date is absent. Both live views agreed for the same year-to-date interval. Missing costs still limit the reported subtotal.

See [contract reporting verification](../engineering-journal/2026-12-25-Contract-Reporting.md).

## December 24, 2026 - Phase 5B.2c.3b closed

GitHub and Gitea main advanced to the deployed application commit
`cb2cbf0`. The [release journal](../engineering-journal/2026-12-24-Coverage-Review.md)
records review, tests and Ubuntu checks. Financials now combines computed
findings with audited decisions. Pending credit review does not post a
credit. Coverage-only removals can preserve verified billing history.

Next is [5B.2c.3c design](../design/Phase-5B2c3c-Handoff.md) for customer
adjustments and vendor recoveries. Keep operational evidence outside Git.
Preserve the three existing Ubuntu core-service changes.

## December 22, 2026 - Phases 5B.2c.3a and 5B.2c.3a.1 deployed

GitHub main, Gitea main and Ubuntu reached `ce8e8f1`. The
[deployment review](../engineering-journal/2026-12-22-Financial-Performance.md) confirmed the
read-only Financials comparison and corrected text. All three estimates
were unchanged. Recurring billing is the default. Actual net margin
remains unknown. The existing as-of view and reconciliation report remain available.

## December 22, 2026 - Phase 5B.2c.2b deployed and reviewed

GitHub main, Gitea main and Ubuntu reached `eb20896`. The
[deployment checks](../engineering-journal/2026-12-22-Contract-Date-Consistency.md)
verified the final covered day in vendor estimates and the full final billing
month. The [vendor history release](../engineering-journal/2026-12-22-Vendor-Agreement-History.md)
supports dated changes. Reconstruct vendor terms from source records before
using them to assess margin. Keep financial workpapers outside Git.

## December 21, 2026 - Phase 5B.2c.1 deployed and reviewed

GitHub main, Gitea main and Ubuntu reached `f981257`. The read-only
monthly CAM dashboard passed the live preliminary comparison check.
[Deployment record](../engineering-journal/2026-12-21-Monthly-CAM-Reconciliation.md).
Financial review remains open. The [5B.2c.2a design](../design/Phase-5B2c2a-Vendor-Agreement-History.md)
was approved December 21, including a permanent Renewal dashboard entry
in main navigation. See the December 22 deployment update above.

## December 21, 2026 - Phase 5B.2b.3 deployed and validated

Both main branches and Ubuntu reached `c0fdbe6`. Nine live checkpoints
matched the prior subtotals and expected decision counts. The schedules
remain unconfirmed. See the [validation record](../engineering-journal/2026-12-21-Historical-Eligibility.md).

## December 21, 2026 - Phase 5B.2b.2 deployed

GitHub main, Gitea main and the Ubuntu checkout reached `629a2d7`.
The operator restarted the contract service and frontend, preserved local
core-service edits and separately approved the opening inventory correction.
The review distinguished coverage dates from customer billing dates.
Management review remains open. Keep financial workpapers outside Git.

Phase 5B.2b.3 passed the offline walkthrough and received interface approval before rollout.

## December 18, 2026 - Phase 5B.2b.1 reviewed

Contract Detail now uses tabs and a contract-owned equipment billing schedule.
The shared header applies across the signed-in workspace. Offline review and
targeted tests passed. Ubuntu deployment subsequently completed at `0be4839`.
See the [equipment billing release record](../engineering-journal/2026-12-18-Equipment-Billing.md).

## December 18, 2026 - Phase 5B.2a closed

Verified billing by issue date and service month is deployed at edcf6e4.
Live dashboard, CSV and both invoice links passed validation.
See the [release record](../engineering-journal/2026-12-18-Customer-Billing-Reconciliation.md)
and [billing history baseline](../engineering-journal/2026-12-17-Customer-Billing-History.md).

See the [billing design](../design/Phase-5B2-Customer-Billing-Reconciliation.md) for the comparison rules.

## December 17, 2026 — Phase 5A reconciliation dashboard (historical)

Ubuntu validation at `4564885` covered two read-only dashboard cases.
Both November CSV comparisons passed.
The Sigma report now exposes the recorded rate calculation, possible
duplicate baseline, current equipment exceptions and vendor term checks.
Operating estimates are unchanged. Phase 5A did not measure actual billing.
See the [Phase 5A checkpoint](../engineering-journal/2026-12-17-Contract-Reconciliation.md)
for validation, limits and follow-up.

## December 17, 2026 · Phase 4 reconciliation (historical)

The owner verified the admin queue on Ubuntu at `6b699c8`, based on
`665e9d7`. Pending exposure stays separate from the operating estimate.
After an eligible addition is applied, an administrator can review unlinked
work across periods, defer it, or record a reason for linking or excluding it.
Synthetic checks cover writes. Live validation covered reads only.

See the [Phase 4 journal](../engineering-journal/2026-12-17-Amendment-Reconciliation.md)
for validation, legacy ID repair, coverage limits and rollout. The proposed follow-up at that checkpoint
is Phase 5 design for equipment history, customer billing and vendor expenses.
Keep actuals and estimates distinct. Preserve unresolved dates and identifiers.
No financial correction or automatic assignment is authorized by this checkpoint.

## December 17, 2026 · Phase 3 checkpoint (historical)

The owner verified the Sigma report on Ubuntu at `f798829`. Current capabilities
include vendor renewals and split fees, consistent PM counts, estimated operating
contribution before overhead, and a separate review of unlinked work for pending
additions. Accounting contribution remains unavailable. No automatic assignment
or post-application reconciliation exists.

The integration base is `38bb37e`. The year-end, month-end and older reporting
changes below are already in that history. Their earlier delivery notes describe
past checkpoints. See the [December checkpoint](../engineering-journal/2026-12-17-Contract-Reporting-Checkpoint.md)
for the complete commit map, validation, supported limits and three local Ubuntu
overrides. Check remote refs and runtime separately before the next deployment.

---

The following entries are historical context.

## Year-end reporting and PDF exports - November 17, 2026

Owner confirmed month-end 50960f1 deployed and working. Active development branch
feat/year-end-report adds facility-scoped calendar/fiscal annual reporting and
owner-requested PDF export for both operations reports. PDFs contain charts,
summary totals, separate current backlog and report basis; detailed rows remain
in CSV. No new dependencies or reporting service. Frontend 489/489, pure annual
Core 13/13, application TypeScript and synthetic preview build pass. Owner-run
targeted Core 19/19 and full Core 44 suites/1903 tests PASS. Owner confirmed preview
checks and PDF layouts; attached fiscal CSV reconciled all 55 records and totals.
Final source review found no blockers. Owner authorized commit/local main merge;
publication and deployment pending. See 2026-11-17-Year-End-Reporting-and-PDF journal.

## Month-end operations - November 16, 2026

Owner confirmed Open PM deployed/browser-verified after controlled update. New
month-end report reviewed for owner-authorized commit/local main merge on
feat/month-end-report from f8e02f1: current
completion-date cohort, recorded whole-WO hours/costs and separately labeled
current backlog. Owner requested graphs: three colorful count charts plus text
counts and CSV data. No historical backlog/period-expense/compliance claim.
After owner backlog clarification and EOM PDF reference, added Sigma/hospital/month
header and current Open PM/Open corrective/Other breakdown with counts/overdue/
missing dates, chart and CSV. Pure Core13/13, frontend focused7/7 and full479/479, application bundle,
application/preview TypeScript and synthetic
in-memory build PASS. Owner final targeted19/19 and full Core42 suites/1884 tests
PASS. Owner confirmed sample/archived/current-month graphs, updated backlog split
and all four empty/error/role/Facility checks. Attached CSV verified55 unique
completions9301–9355, charts28 Planned/27 Corrective,110 labor/27.5 travel,
known5500/blank complete total and separate2-row backlog (PM1/corrective1/other0).
Publication and deployment remain pending.
No real-data/runtime/dependency/schema changes. See the
[month-end journal](../engineering-journal/2026-11-16-Month-End-Report.md).

## Open PM reporting - November 16, 2026

Owner confirmed Work Order reports deployed at ebe6876; Ubuntu local patches
checksum-preserved. Open PM reviewed for owner-authorized commit/local main merge
on feat/open-pm-report reuses current
report API/page/CSV with exact Planned Maintenance/Preventive Maintenance/PM types,
open statuses and due selection (all/overdue/next30/missing/inclusive UTC range).
No PM compliance or inferred asset obligations. Core pure28/28, frontend472/472,
TypeScript and application/preview builds PASS. Owner targeted39/39 and full Core
40 suites/1865 tests PASS. Synthetic sample and four due selections plus four
empty/error/role/Facility checks passed. Attached CSV verified55 unique PM WOs
9201–9255, known5500 and blank complete total. Publication/deployment pending.
No real-data/runtime/schema or
dependency changes. See [PM journal](../engineering-journal/2026-11-16-Open-PM-Report.md).

## Work Order reporting - November 16, 2026

Asset Detail/History a5cddcc published and owner browser-verified after controlled
Ubuntu update; three existing local files checksum-preserved. Next implementation
is reviewed for owner-authorized commit/local main merge on feat/work-order-reports: current open backlog and
completion-date closed activity, optional dated Archived records, exact Facility,
bounded read-only queries, canonical known/unknown costs, paginated UI and full CSV.
Pure Core16/16; frontend49 files/470 tests and application/preview TypeScript PASS.
Synthetic preview build excludes live adapters. Owner verified targeted Core22/22
and full Core38 suites/1848 tests. Sample open/closed/date/archive checks,
pagination and all four empty/error/role/Facility scenarios passed. Attached CSV
verified all55 unique WOs9101–9155, known5500 and blank unknown complete total.
Publication/deployment pending. No real data/runtime/dependency/schema changes.
See [Work Order journal](../engineering-journal/2026-11-16-Work-Order-Reports.md).

## Asset Detail and Service History — November 16, 2026

Reviewed for owner-authorized commit and local main merge on owner-created `feat/asset-detail-history-report`, based on
`774a50a` (owner confirmed Inventory deployed). Added scoped Core history report,
Reports page and inventory-row links, current Asset summary, direct-linked WO
timeline including archived WOs, recorded service notes/parts/hours and canonical
known/unknown costs; all captured rows exported as CSV. No invented resolutions,
rates, historical coverage, period expenses or PM compliance. Core15 pure tests,
frontend464/464, TypeScript/build, syntax/whitespace PASS. Owner verified new Core
suites33/33 and full Core36 suites/1826 tests. Synthetic history browser preview
prepared at frontend/verification/asset-history-preview (127.0.0.1:5190). Owner
confirmed sample/date/notes/vendor-hour checks, pagination and all four
empty/error/role/Facility scenarios. Attached CSV verified all 30 unique WOs,
60 internal labor hours and 3000 complete direct cost. Publication and deployment
remain pending; no real data/runtime, dependency or schema changes. See the [history journal](../engineering-journal/2026-11-16-Asset-Detail-History-Report.md).

## Asset Inventory implementation — November 16, 2026

Implemented on owner-created `feat/asset-inventory-report`, based on `aeb65e0`.
New Reports page/sidebar for admin/technician, current Asset Inventory with
Facility/Department/status/archive/equipment-class/literal-search filters,
generation metadata, data gaps, paginated preview and full captured-results CSV.
Exact Facility scope and owned Department validation; 5,000-row limit fails closed.
No historical coverage, PM compliance, financial metrics or schema changes.
Final frontend regression 45 files/452 tests PASS; TypeScript/build PASS. Owner
verified both new Core suites (31/31) and full Core34/1793 tests. Synthetic browser
screenshot and owner confirmation establish default figures, Department/archive
filters and empty/error/role/Facility behavior. Attached CSV verified all60 unique
control numbers SYN-001 through SYN-060 with report metadata. Final review found
no blocking issues; owner authorized commit. Publication/deployment remain separate;
no operational data/runtime/dependency changes. See the
[inventory journal](../engineering-journal/2026-11-16-Asset-Inventory-Report.md).

## Add Contract UI — November 16, 2026

Implemented on `feat/add-contract-ui`, based on `64e565b`; not yet committed,
merged, or deployed to the normal runtime checkout.

- Administrator-only Add Contract form remains accessible on an empty list.
- Requires a selected Facility; creates a draft through the existing Contract API.
- Collects name, customer/vendor type, term dates, and original base annual value.
- Contract numbers and audit provenance remain backend-owned.
- Explicit request Facility headers are preserved by the Contract client.
- Form guards repeated pending submissions and ignores stale completion after
  unmount or Facility change. Uncertain saves direct users to check the list.
- Amendment effective dates render in UTC to avoid prior-day local display.
- Vite development proxy supports a separate frontend preview using the existing
  APIs; no backend CORS policy change was made.

Verification: 437/437 frontend tests across 43 files PASS; 14 new focused cases.
TypeScript passed earlier with the established ignoreDeprecations 5.0 override.
Final Vite bundle and whitespace checks PASS; existing bundle-size warning remains.
Owner browser verification demonstrated Facility-specific creation and amendment
tracking against existing backends. Real Contract/amendment records were created
and lifecycle statuses changed by the owner; synthetic automated tests made no
operational writes. No backend code, schema, scheduler, or Docker change occurred.
Normal-runtime deployment remains outstanding.

Follow-up limitations: draft amendment editing is unavailable; date-only display
in other existing views was not comprehensively corrected. No approval of
pending commercial terms is implied by this feature verification.

## Sigma internal Contract reporting - November 16, 2026

First report implementation is local/uncommitted on the existing main checkout:
admin-only Contract-page preview, inclusive UTC date range, prorated Contract
value, canonical known/unknown costs, current activity, supporting Work Orders,
and Excel-compatible CSV. Costs are whole-Work-Order totals for explicitly linked
records requested in the period, not period expenses. Margin/contribution remain
unavailable. Exact Facility equality and upstream row scope checks apply.
17 focused native synthetic tests, JS syntax and whitespace checks passed.
Frontend follow-up: owner installed locked dependencies; two test-harness/runner
compatibility issues corrected, existing coverage assertions preserved, nine report
UI cases added. Frontend 423/423, TypeScript with deprecation override, and Vite
bundle PASS. Owner verified Core 32/32 suites, 1762/1762 tests and Contract 14/14
suites, 229/229 tests, including 24 authenticated report HTTP tests after Windows
test-tooling fixes. Owner confirmed synthetic preview partial/complete figures,
empty/error states, role hiding and Facility-change clearing. Attached synthetic
CSV contents verified against its November 1-16 dates; Excel rendering and local
placeholder Work Order navigation were not separately confirmed. Code review is
owner-complete; Git commit preparation requested. Production end-to-end smoke is
not established by synthetic checks. No agent dependency installation or real-database/runtime operation,
Git commit/push/branch change or deployment occurred. See the
[reporting journal](../engineering-journal/2026-11-15-Sigma-Contract-Reporting.md)
for definitions, test command, files/components and remaining verification.
This checkpoint does not resolve the historical CRM integration/runtime items below.

## CRM Interaction backend integration — November 9, 2026

**Current development checkpoint:** CRM Interaction Phase 1 backend has been
integrated into `feat/crm-interactions-integration` from the preserved
`feat/crm-interactions` branch at
`807bc38122e771dacccbc23fca4a66363dd58d55`.

The integration is verified but remains an uncommitted Git merge.
No merge to `main`, push, deployment, or operational database change
has been performed by this integration work.

Verification completed in an isolated worktree:

- Core-service: 32 suites, 1,762/1,762 tests PASS.
- Contract-service: 13 suites, 205/205 tests PASS.
- Frontend: 31 files, 313/313 tests PASS.
- Combined regression: 76 suites/files, 2,280/2,280 tests PASS.
- Interaction production JavaScript syntax: PASS.
- Contract production JavaScript syntax checks: PASS.
- Git staged/unstaged whitespace checks: PASS.
- No unresolved merge conflicts.

Three test-only compatibility corrections were required:

1. Template lifecycle synthetic router mock includes the Interaction
   JSON error-handler export.
2. Reference lifecycle synthetic router mock includes the same export.
3. Contract Vendor Coverage regression reuses original request headers
   when verifying forwarded JWT and Facility authorization.

Frontend TypeScript 5.6.3 could not accept the inherited
`ignoreDeprecations: "6.0"` setting. A temporary `"5.0"` adjustment
allowed TypeScript compilation and Vite production build to pass.
The original configuration was restored. The standard build remains
blocked by that pre-existing configuration mismatch.

Node 18 dependency-engine warnings, the duplicate Mongoose index
warning, and Vite bundle-size warning remain deferred maintenance.

Contact and FollowUp remain complete. Interaction backend is implemented
and integration-tested; Interaction frontend is not implemented.
Opportunity remains future CRM work.

The next steps are documentation reconciliation, final integration review,
and an explicitly authorized Git merge commit. Deployment and operational
validation remain separately gated.

See the [November 9 integration journal](<../engineering-journal/2026-11-09 - CRM Interaction Backend Integration.md>).

This checkpoint supersedes historical statements below that describe
CRM as paused and unmerged. Historical lifecycle, financial, security,
scheduler, and deployment records remain authoritative for their own
dates; this checkpoint does not establish a new runtime observation.

> Memory tells us where we are. Engineering history tells us how we got here. Git tells us exactly what changed.


## Independent lifecycle scheduler software — October 12, 2026

[#25](http://192.168.1.185:3000/LiteRoc/cronus/issues/25) implements the
[#24 operating model](<../engineering-journal/2026-10-12 - Gitea 24 Lifecycle Cache Scheduler Operating Model.md>).
Software verified: independent Core LIFECYCLE_CACHE_CRON_ENABLED exact true only;
missing/empty/malformed disables, legacy Core/Contract switches remain separate.
DB-ready registration, UTC15min,100/page,1000 considered/run, no startup refresh.
Process-local cursor wraps/restarts at beginning; natural-cycle reconciliation,
same-process overlap guards, safe incomplete/query progress and structured logs.
No durable state, queue, worker, lease or dashboard.
See the [#25 journal](<../engineering-journal/2026-10-12 - Gitea 25 Independent Lifecycle Cache Scheduler.md>)
and [disabled-config runbook](../operations/lifecycle-cache-scheduler.md).
Final commit/merge/closure receipts are tracked in #25.

Core1708/1708, focused48/48 and Contract205/205 tests passed on synthetic isolated
persistence; source syntax/whitespace and all6 package/lock byte checks passed.
The scheduler software question is resolved; deployment/enablement remains
separately authorized. >1000 eligible still requires capacity review and multiple
enabled owners need a separate coordination design. No production performance claim.

Production remains detached43f953a1ec5e8cca1fe16b4381e512025d96c3c1, healthy after
separate recovery, both CRON_ENABLED=false and lifecycle setting absent. Runtime
checkout and its three #24 documentation copies are untouched by #25. Main advances
through software delivery only. No deploy/env/container/cache operation; #19 remains
OPEN/BLOCKED and unworked, CRM clean/paused807bc38122e771dacccbc23fca4a66363dd58d55.
This section supersedes older #25 OPEN/unstarted implementation wording below;
those sections remain historical context. No rollout is authorized by completion.

## Lifecycle scheduler decision and recovered runtime — October 12, 2026

#24 decision packet is documented in the [scheduler journal](<../engineering-journal/2026-10-12 - Gitea 24 Lifecycle Cache Scheduler Operating Model.md>).
#24 is CLOSED/verified; full packet retained in [comment224](http://192.168.1.185:3000/LiteRoc/cronus/issues/24#issuecomment-224).
Implementation is separately tracked in [#25](http://192.168.1.185:3000/LiteRoc/cronus/issues/25), OPEN/unstarted.
Recommend independent Core LIFECYCLE_CACHE_CRON_ENABLED, exact true only/default
disabled; both legacy CRON_ENABLED flags remain false. Proposed UTC15min,
100/page,1000 considered/run, ascending process-local cursor/natural full-cycle
retry, one designated Core owner and process-local overlap guard. No immediate
startup run. Initial >=95% post-full-run freshness/next-tick reconciliation target
allows between-run expiry gaps; capacity review required above1000 eligible.

At the pre-checkpoint baseline, local main and both remote mains matched runtime
43f953a1ec5e8cca1fe16b4381e512025d96c3c1. This documentation-only commit advances
main without advancing the detached deployed runtime. **Runtime recovery completed
on October12:** existing Core, Contract and frontend containers are running; Mongo
connected, frontend200, protected Core/Contract401 and Contract-to-Core401 passed.
The owner explained the October10 stop by Anton Windows update/rollback; no independent
Cronus failure was identified. The Windows update issue remains unresolved. Both
CRON_ENABLED=false; lifecycle-specific setting absent; no scheduler activity.
Authenticated browser smoke was unavailable, not claimed passed.
#23 is completed/closed:15 Mary Rutan caches validated,15/15 parity PASS,
no collateral writes. Last measured fleet144 total/143 eligible; original pilot
validity is past, but no new database observation was performed. Roll-forward preferred.

This section supersedes older present-tense #8/#22/#23 delivery/deployment-pending
statements below; those describe historical checkpoints. #8/#22/#23 completed.
#19 remains open/BLOCKED and unworked; CRM clean/paused at
807bc38122e771dacccbc23fca4a66363dd58d55. No source/runtime/env/cache changes,
scheduler invocation/enablement during this documentation checkpoint. The three-file
packet is committed to main; runtime documentation copies remain preserved without
changing its deployed HEAD. #25 has not begun.

## Bounded lifecycle cache operations — October 7, 2026

#22 fixes confirmed live/refresh Template projection divergence and supplies a
preview-first offline CLI with exact IDs, assigned-Facility administrator scope,
mandatory maximum, bounded pages and per-member outcomes. Canonical #20 assessment
and #8 materialization remain the authority/writer; no lifecycle, coverage,
aggregation or economic policy changed. The older-asOf overwrite guard extends
the existing optimistic cache write protection. Synthetic five-member proof shows
zero preview writes, three refreshes/two fresh skips and no sixth/source changes.
See the [#22 journal](<../engineering-journal/2026-10-07 - Gitea 22 Bounded Lifecycle Cache Refresh.md>)
and [operator runbook](<../operations/lifecycle-cache-refresh.md>).

Final delivery/closure is tracked in [#22](http://192.168.1.185:3000/LiteRoc/cronus/issues/22).
#23 remains the separate deployment/cache-validation issue: no operational work
or real-data invocation is authorized by #22 completion. No production connection,
refresh, scheduler invocation/enablement, deployment or runtime change occurred.
#19 remains blocked; CRM remains paused at `807bc38122e771dacccbc23fca4a66363dd58d55`.

## Lifecycle cache consistency — October 7, 2026

**#8 implementation verified; final delivery and closure are tracked in
[#8](http://192.168.1.185:3000/LiteRoc/cronus/issues/8). Deployment and lifecycle
refresh are not authorized.** Baseline main: `6ecb58714c8eab7b1797f72ed94a29df8854cb5c`.
See the [#8 journal](<../engineering-journal/2026-10-07 - Gitea 8 Lifecycle Cache and Refresh Consistency.md>).

Live #20 Asset assessments remain authoritative. Additive lifecycle caches carry
versions, source fingerprints, payload integrity and time expiry. Legacy metrics
never establish freshness. Asset lifecycle filters and replacement-review forecasts
verify bounded source pages and disclose fresh/stale/missing/unsupported coverage;
unknown projection inputs and capital remain incomplete. Negative filters exclude
insufficient or stale evidence. The narrow labor/parts compatibility filter retains
its scope; no maintenance replacement threshold is introduced.

Refresh uses the canonical builder, bounded keyset pages, optimistic writes and a
same-process overlap guard. Scheduler code is repaired and tested in isolation,
including native CommonJS loading. Operational schedulers remain disabled; no real
cache was refreshed. Multi-process duplicate computation remains possible; source
verification and compare-and-set protect derived results. #20/#21/#11 remain closed;
their lifecycle, current coverage and aggregation policies are unchanged.

No deployment, real-data migration/backfill, rate publication or CRM work occurred.
#19 remains open/**BLOCKED**, no approved rate. CRM remains paused/untouched at
`807bc38122e771dacccbc23fca4a66363dd58d55`. Historical/as-of Contract coverage and
new maintenance replacement thresholds remain unresolved. #7 economics are unchanged.

Software infrastructure is ready for a future governed internal labor rate, but
external approval remains incomplete. User-provided external analysis identifies
approximately **$128.37/productive hour** as fully absorbed Sigma productive-effort
cost for business cases, pricing, make/buy, capacity/staffing and lifecycle planning;
**it is not the Cronus WorkOrder internalLabor rate**. Approximately
**$111.09/productive hour** is a Cronus-compatible analytical candidate only,
**unapproved and not publishable**. Accounting/governance blockers are recorded in
[Open Threads](<Open Threads.md>). Historical applicability is **NONE unless
separately certified**; no silent backfill.

#7 remains authoritative: entry snapshots are canonical; `WorkOrder.costs` is a
reproducible/versioned cache; null is unknown and numeric zero is known zero.
No silent repricing or current-rate fallback into historical periods. Internal
labor, travel, parts and vendor-direct costs remain distinct; downstream consumers
use canonical named scopes. Preserve the #17/#18 guarantees documented below.

Environment handoff, as reported by the user: Ubuntu AppArmor bubblewrap support
was repaired by installing/loading `/etc/apparmor.d/bwrap-userns-restrict`;
direct bubblewrap exited 0 and fresh Codex sandbox `pwd`/`git status --short`
succeeded. This checkpoint does not re-test or alter that system configuration.

## Labor correction software completion — September 30, 2026

#17 software is merged and verified from baseline main `bcab77b`. Fresh merged-main
gates passed 1,414 core, 116 Contract and 256 frontend tests. Final pushed SHA and
issue closure are verified separately in Gitea. Deployment was not performed.
Description edits preserve economics;
minute corrections retain captured authority; corrected work dates resolve only
that date, with missing/ambiguous authority unknown. Legacy minutes never recover
pricing; publication and status changes never reprice. See the
[#17 correction and verification record](<../engineering-journal/2026-09-30-gitea-17-labor-corrections.md>).
No deployment, real-rate publication, business-data action or CRM change.
#19 remains **BLOCKED**; CRM remains paused at `807bc38122e771dacccbc23fca4a66363dd58d55`.

## Rate publication hardening — September 30, 2026

#18 software is merged and verified (606 core and 60 Contract/authentication tests).
It adds permanent publication/snapshot regressions and a minimal corrupt-history
guard: ambiguous or invalid current rate history leaves new labor unknown. Valid
#7 rate and snapshot semantics remain unchanged. Each publication supplies the full
period set; starts are inclusive and ends exclusive. See the
[#18 verification and publication record](<../engineering-journal/2026-09-30-gitea-18-rate-publication-hardening.md>).
No operational rate or historical recovery is authorized. #19 remains **BLOCKED**;
CRM remains separate. Runtime stays at the prior deployment; #18 introduces
no deployment, scheduler or real-data action. Lifecycle/Contract reconciliation
remains the broader planned phase, not implementation authorized by this checkpoint.

## Post-deployment handoff — September 29, 2026

**#9 deployed successfully; controlled stop/update/start and startup/runtime verification passed. Authenticated #9 production smoke remains pending because no approved session/safe record scope was available. Next planned phase: Lifecycle/Contract reconciliation. This documentation-only handoff starts no development, runtime or data action.**

Authoritative state at this documentation-only handoff:

- Repository main before this documentation checkpoint and current deployed runtime: `41c470914b209925aad944e747d9939de3add801` (#9). This handoff changes documentation only; it does not advance the runtime checkout.
- The stable checkout `/home/thecapt/apps/cronus-main` was clean at deployment verification. Core, Contract and frontend source mounts all match the deployed SHA.
- #7 is closed as a completed software-remediation issue and deployed. Approved Decisions 1–9 remain authoritative.
- Mary Rutan aggregate-repair preview: **91 assessed, 91 legacy-ambiguous, 0 repairable, 0 unchanged, 0 unsupported, 0 conflicts**. No apply is recommended. No database writes occurred during preview. Historical evidence review is separate follow-up work requiring authorization.
- Labor-rate publication remains deferred because no authoritative organization/network-wide blended internal cost rate or effective date is approved. Do not infer approval from constants, planning/billing rates or historical data.
- Core and Contract schedulers remain disabled (`CRON_ENABLED=false`); re-enablement requires separate authorization.
- Authenticated #14 operational smoke was not performed because no approved admin session/credential source was available. No production lifecycle/reference writes were performed for smoke testing. `referenceoperations` first-use creation/use remains unverified in production.
- Frozen reproduction remains unchanged at `cae8e991137fdbf5ebfe52658512b03a4085aa17`.
- Interaction remains separate, paused and unmerged at `807bc38122e771dacccbc23fca4a66363dd58d55`; #7 compatibility passed at that checkpoint. CRM remains paused.

### #9 deployment verification

All three application containers stopped before the shared checkout advanced. Old Node/watch processes exited and two drain samples found zero old-backend connections/operations. Core, Contract and frontend started in order. Mongo remained continuously running; both schedulers remain disabled (`CRON_ENABLED=false`). Compose overrides were preserved.

- Source fingerprints and startup/runtime checks passed: both backends connected to Mongo; 12 protected-route probes returned 401; frontend shell and five affected modules returned 200. No new startup/index errors or Mongo structural events were detected.
- **Browser reload is required after rollout.** Stale tabs may submit obsolete result payloads; backend validation remains authoritative. Normal access may resume after reload.
- Authenticated #9 production smoke remains pending because no approved session/safe record scope was available. No authenticated production measurement writes were performed. #14 and #15 authenticated first-use smoke also remain open operational verification items.
- No migration, backfill, new collection/index, topology, dependency or configuration change was required; no new transaction/replica-set requirement exists.
- WorkOrder embedded procedure results are canonical. Current TaskResult responses derive from WorkOrder; legacy TaskResult documents remain untouched. Execution snapshots preserve units/custom labels, bounds and required state independently of source Task edits; no automatic unit conversion or legacy inference/backfill occurs.
- **After #9-aware writes begin, prefer roll-forward.** Fence old writers; they can omit/drop snapshots and resume conflicting TaskResult writes. Never reconstruct current results from legacy TaskResult documents. Preserve measurement snapshots and #14/#15 lifecycle/reservation metadata.
- Fresh-main verification passed 927 tests, including #14/#15 and #7 compatibility, plus syntax, whitespace and TypeScript with `--ignoreDeprecations 5.0`. Exact-lock verification remained valid. Deployed database-free #7 pricing/snapshot and #9 measurement checks passed; these do not replace authenticated production smoke. All 276 frozen evidence checksums and the archive remained unchanged.

### Planned continuation — Lifecycle/Contract reconciliation

This phase is planned, not started by this handoff:

1. Reconcile Asset/Template lifecycle calculations with Contract lifecycle intelligence.
2. Confirm Work Order cost flow into lifecycle and Contract analytics uses the approved #7 canonical cost model.
3. Identify remaining duplicated or inconsistent lifecycle/economic calculations.
4. Then evaluate **AHA 2023 Estimated Useful Lives of Depreciable Hospital Assets** as a benchmark/reference source for lifecycle defaults and source attribution.

Do not commit the AHA PDF to Git. Treat useful lives as benchmark/reference values, not automatic replacement mandates. Do not bulk-copy copyrighted tables into source code without confirming permitted use. No AHA suitability/mapping evaluation or reconciliation implementation occurred in this handoff.

Prior P0 security/ownership stabilization passed; #3, #4, #5, #6, #13 and #16 were closed. Preserve their authorization/ownership invariants during future work.

Continuation records:

- [#9 deployment and operational handoff](<../engineering-journal/2026-09-29-gitea-9-procedure-measurement-deployment.md>).

- [#15 deployment and operational handoff](<../engineering-journal/2026-09-29-gitea-15-template-lifecycle-deployment.md>).

- [#14 reservation/recovery runbook](<../engineering-journal/2026-09-28-gitea-14-reference-reservations.md>).

- [#7 deployment and operational preview](<../engineering-journal/2026-09-25 - Work Order Cost Model Deployment.md>).
- [Approved economic Decisions 1–9](<../engineering-journal/2026-09-25 - Work Order Cost Model Approved Decisions.md>).
- [Prior P0 gate](<../engineering-journal/2026-09-21 - Final P0 Security Ownership Gate.md>).
- [Open Threads](<Open Threads.md>) for unresolved and separately gated work.

## Paused Interaction backend history

The following records earlier compatibility checkpoints. Current issue closure
and gate disposition are authoritative in the stopping-point section above.

The Interaction backend base is `3ba37f21d520cfe64d3d9bf5eb950a0e6f7a44d4`;
its preserved backend checkpoint is `ce535d39627f7a77f9e342fd9146e8ba361f5899`
and governance checkpoint `898d05e98afead5644ce3d78164df0f9948f0473`.
Gitea #2 remains its tracking issue and is not modified by Supplier stabilization.
The backend's accepted Facility/visibility/audit policy and 54-test behavior
remain authoritative. Interaction frontend and Opportunity remain paused.
Historical #3/#4/#5/#6 compatibility totals were 265/355/650/865 core cases;
these are historical baselines, not the pending #16 compatibility result. Earlier detailed
handoffs remain preserved in Git and the Interaction/Security journals.
The main-to-Interaction merge aligns three test-router mocks with existing
exports; no additional production behavior changes were introduced. The frozen
Supplier reproduction differs from c99c91f only by its Interaction error-handler
mock export; all assertions and fixtures remain byte-for-byte unchanged.
Compatibility passed: core 924/924 (870 main + 54 Interaction), original Supplier
security 6/6, authentication 31/31, frontend 21/21 and application TypeScript.
The prior #13 compatibility checkpoint was pushed and #13 is closed. The current
main-to-Interaction #16 merge passed fresh compatibility: combined core 973/973
(919 main + 54 Interaction), original S2 security 11/11 unchanged, picker 49/49,
authentication 31/31, frontend 16/16 and application TypeScript. Only the existing
interactionJsonErrorHandler export was added to the two picker router mocks;
all assertion and fixture bytes are unchanged. Publication and #16 closure
follow this checkpoint; the broader P0 review has not yet been rerun.
S3 is deferred as P1 #14/#15; the broader P0 review awaits #16 closure.

## CRM Phase 1A Contact vertical slice — complete

- Contact is implemented in `core-service` with strict, explicit `x-facility-id` context on every request; administrators cannot perform unscoped Contact operations.
- Canonical `admin` and `technician` roles may create, read, and update Contacts within their Facility authority. Archive is admin-only. Customer, viewer, missing, legacy `tech`, and unknown roles are denied.
- Contacts derive `organizationId` and immutable `primaryFacilityId` from the selected Facility. Same-Organization multi-Facility association is supported, with technician authorization required for newly associated Facilities.
- Reads are scoped through `facilityIds`; updates and archive require primary-Facility context. Out-of-scope records return 404.
- Duplicate warnings are advisory only. Visible matches may identify matching fields and Contacts; inaccessible same-Organization matches produce only a generic restricted warning with no identity, Facility, count, or matched-field disclosure. Cross-Organization matches produce no warning.
- Endpoints: `GET /contacts`, `GET /contacts/:id`, `POST /contacts`, `PATCH /contacts/:id`, and `PATCH /contacts/:id/archive`.
- The frontend provides Facility-scoped list, search, pagination, detail, create, edit, and admin-only archive behavior. Secondary-Facility Contact views are read-only.
- Facility switching synchronously clears Contact lists, counts, detail, warnings, errors, search, pagination, and open forms. Request-generation guards ignore stale list, detail, mutation, warning, and error responses.
- New multi-Facility associations are offered only when matching Organization identity is known. Existing associations remain understandable, and missing Organization metadata fails closed rather than relying on backend rejection.
- Contact API calls preserve their explicit `x-facility-id` through the shared Axios interceptor. Create/edit forms safely present 400, 401, 403, 404, and generic 500 errors without exposing server internals.
- Phase 1A does not implement hard delete, restore, merge, primary-Facility reassignment, Organization-wide browsing, Vendor coupling, Contract coupling, or other CRM entities.
- Verification passed: Contact 56/56; complete safe core-service suite 59/59; core authentication security 31/31; lifecycle 3/3; syntax and whitespace checks; and a fail-closed loopback-only MongoMemoryServer harness with runtime downloads disabled.
- Lockfile comparison against `4d4d00ce27f55755930ef5e45701573250f20059` found no version, resolution, or integrity drift in the 719 pre-existing package paths. Only the two test dependencies and their required transitive packages were added.
- System Node 18 still produces the allowed `mongodb-memory-server` engine warning; runtime standardization remains deferred environment work.
- Frontend verification passed: Contact state/UI 31/31, real Contact API header behavior 5/5, and route/navigation roles 7/7, for 43/43 Contact frontend tests total. Baseline-compatible TypeScript no-emit, Vite production build, `npm ls --depth=0`, `git diff --check`, lockfile drift comparison, and focused Facility/role leakage review also passed.
- Existing frontend `ignoreDeprecations: "6.0"`, invalid ESLint `"ignore"` severity, Vite large-bundle warning, and Node engine warning remain deferred maintenance and were not changed.

See the [CRM Contact Phase 1A journal](<../engineering-journal/2026-08-25 - CRM Contact Phase 1A.md>) for implementation and verification detail.

## CRM FollowUp Phase 1 vertical slice — complete

- FollowUp is implemented in `core-service` as a single-Facility CRM record. Every operation requires explicit `x-facility-id`; no permissive tenant filter or global CRM behavior is used.
- Canonical `admin` and `technician` roles may create, read, update open records, complete, and cancel. Archive is admin-only; customer, viewer, legacy `tech`, missing, and unknown roles are denied.
- `dueAt` and a Facility-authorized canonical admin/technician assignee are required. Optional Contact linkage accepts only non-archived Contacts associated with the selected Facility.
- Status is `open`, `completed`, or `cancelled`. Only open records accept ordinary edits; terminal records may only be archived by an administrator. Overdue is derived and never persisted.
- Lifecycle mutations load the scoped document, re-check state, update lifecycle/audit fields together, and use validated `save()` with optimistic concurrency. Schema protections and blocked query-mutation APIs prevent lifecycle/archive invariant bypass.
- `dueAt`, `dueFrom`, and `dueTo` require timezone-explicit ISO timestamps. Range bounds are inclusive; due exactly now is not overdue, and terminal status with `overdue=true` returns 400.
- Endpoints: `GET /followups`, `GET /followups/assignees`, `GET /followups/:id`, `POST /followups`, `PATCH /followups/:id`, `PATCH /followups/:id/complete`, `PATCH /followups/:id/cancel`, and `PATCH /followups/:id/archive`. The assignee endpoint returns only minimal display data for eligible Users in the selected Facility.
- The frontend provides Facility-scoped list, detail, search, filters, pagination, create, open-only edit, complete/cancel, and admin-only archive. It uses only the narrow assignee endpoint and supports optional Facility-scoped Contact selection and unlinking.
- Date entry/display use a valid Facility IANA timezone when available, otherwise the browser IANA timezone with an explicit local label. Ambiguous or nonexistent DST wall times fail safely.
- Facility changes synchronously clear FollowUp data, filters, forms, picker choices, dialogs, errors, loading state, and Contact prefill/query state. Generation guards ignore stale successes and failures.
- Contact detail includes a read-only five-item Open FollowUps section with View All and Create FollowUp navigation, but no duplicate lifecycle controls. Safe contextual error handling covers 400, 401, 403, 404, and generic 500 responses.
- Phase 1 includes no reopen, restore, hard delete, recurrence, notifications, calendar/email integration, Contract, Vendor, Interaction, Opportunity, signal linkage, or Organization-wide CRM browsing.
- Backend verification passed: FollowUp endpoint suite 87/87, including 9/9 assignee additions, and complete safe core-service suite 166/166.
- Frontend verification passed: FollowUp page/state 45/45, role/navigation 7/7, API headers 8/8, date/time 5/5, Contact-detail integration 6/6, FollowUp-focused total 71/71, Contact regression 43/43, and total scoped frontend 114/114.
- Baseline-compatible TypeScript no-emit, Vite production build, frontend/core-service `npm ls --depth=0`, JavaScript syntax, `git diff --check`, whitespace, Facility/role/prohibited-coupling, and dependency/lockfile checks passed. Comparison against `3ea60fad` found no dependency or lockfile drift.
- The Node 18/MongoMemoryServer engine and system-binary warnings remain deferred environment issues.

See the [CRM FollowUp Phase 1 journal](<../engineering-journal/2026-08-25 - CRM FollowUp Phase 1 Backend.md>) for implementation and verification detail.

## CRM Interaction Phase 1 backend — complete

- Interaction is the third CRM vertical slice after Contact and FollowUp. Its backend is implemented in `core-service`; frontend work remains outstanding.
- Every endpoint requires canonical `admin` or `technician` authorization and explicit valid `x-facility-id`. Individual-record queries include the selected Facility and `archivedAt: null`; no generic tenant filter or global-record behavior is used.
- Types are `meeting`, `call`, `email`, `site_visit`, and `note`. Directions are `inbound`, `outbound`, and `internal`. `summary` is required and `body` is optional.
- Visibility is `operational` or `restricted`. Admins may create, read, and update either. Technicians may create, read, and update operational records only.
- Restricted records are filtered at the persistence-query level for technicians. They do not appear in lists, search results, counts, pagination totals, detail, or update behavior; direct lookup returns a non-disclosing 404. A technician requesting the restricted visibility filter receives an empty result.
- Zero or multiple Contacts may be linked. IDs are deduplicated, and every Contact must be active, non-archived, and associated with the selected Facility. Missing or inaccessible Contacts share a non-disclosing validation response.
- `occurredAt` and list date filters require timezone-explicit ISO-8601 timestamps. Interactions more than five minutes in the future are rejected; the tolerance covers clock skew, not scheduled activity.
- Interactions remain editable. `createdBy` and `createdAt` are preserved, while `updatedBy` and `updatedAt` track edits. Formal revision history is deferred.
- Archive is admin-only. There is no hard delete or restore. Mutations use validated document `save()`, optimistic concurrency, paired archive audit fields, and query-mutation protections.
- Endpoints: `GET /interactions`, `GET /interactions/:id`, `POST /interactions`, `PATCH /interactions/:id`, and `PATCH /interactions/:id/archive`.
- No Contract, Vendor, Asset, FollowUp, Opportunity, or signal linkage is included.
- Verification passed: Interaction 54/54; complete safe core-service 220/220; authentication security 31/31; Contract lifecycle regression 11/11; JavaScript syntax, `npm ls --depth=0`, `git diff --check`, whitespace, Facility/visibility/security, and prohibited-coupling scans.
- Tests used the fail-closed loopback-only MongoMemoryServer harness with runtime downloads disabled. The existing Node/MongoMemoryServer environment warning and experimental Jest VM-module warnings remain deferred.

See the [CRM Interaction Phase 1 backend journal](<../engineering-journal/2026-08-26 - CRM Interaction Phase 1 Backend.md>) for implementation and verification detail.

## CRM / Strategic Account Management — accepted Phase 1 architecture

The accepted Phase 1 direction is:

- Build CRM initially in `core-service`; do not create a CRM microservice yet.
- Use existing `Organization` as the health-system grouping and `Facility` as the required operational CRM account context; do not add a separate Account entity in Phase 1.
- Add focused Contact, Opportunity, Interaction, and FollowUp concepts with strict Facility scoping. The existing maintenance `Task` model is not a CRM follow-up task.
- Keep contract-service authoritative for Contracts, amendments, value, profitability, vendor leakage, and Contract lifecycle intelligence.
- Keep core-service authoritative for Facilities, Organizations, Users, Assets, WorkOrders, lifecycle metrics, replacement forecasting, operational Vendors, and proposed CRM records.
- Compose strategic-account views through authenticated, per-request service APIs; do not copy Contract financial or lifecycle calculations into CRM.
- Calculate explainable CRM signals dynamically first. Users may explicitly convert a signal into an Opportunity using a stable source key to prevent duplicates.
- Treat Contract renewal as a generated signal that can create a renewal-type Opportunity; do not introduce a specialized Renewal aggregate in Phase 1.
- Phase 1 should establish a Facility Strategic Account view, Contacts, Opportunities, Interactions, FollowUps, selected dynamic signals, and tenant/authorization tests.
- Explicitly defer a dedicated CRM service, arbitrary organization hierarchies, email/calendar sync, external CRM integrations, event infrastructure, generic workflow automation, and AI-generated recommendations.

These Phase 1 architecture and policy decisions are accepted. The preceding architecture assessment was based on static source inspection; accepted policy does not convert unverified runtime assumptions into facts. See Open Threads for deferred work and unresolved technical prerequisites.

## Contract stabilization — complete

### Security and tenant invariants

- Existing admin policy explicitly protects Contract, amendment, and vendor-link mutations.
- Contract creation derives `facilityId` only from authorized facility context; client input cannot create an unscoped Contract.
- Active-for-asset lookup is facility-scoped.
- `req.user.id` is the canonical Contract audit actor, with required audit schema fields.
- Contract-service no longer promotes a missing JWT role to admin and validates JWT issuer/audience.

### Analytics correctness

- Asset analytics process every WorkOrder before returning and return a valid zero-value object for no WorkOrders.
- Multi-asset WorkOrder counts, labor, travel, parts, vendor service, PM metrics, open/closed counts, and `costToServeYTD` reconciliation are covered by passing tests.

### Amendment lifecycle and numbering

- A successful draft assigns `${contract.contractNumber}.${sequence}` after validation.
- `amendmentSeq` increments once; application does not increment it; the returned index identifies the new amendment.
- Centralized transitions and post-submission business-field locking are enforced.
- Item asset IDs and numeric signed deltas are validated, `totalDelta` is derived, and lifecycle audit fields persist canonical actors/timestamps.

### Lifecycle automation

- `contractLifecycleJob.js` is authoritative business logic; `contractLifecycleCron.js` schedules it; `src/cron.js` remains a compatibility alias.
- Production cadence remains 03:10 daily in `America/New_York`; `CRON_ENABLED` and `CRON_DRY_RUN` remain supported.
- Approved Contracts activate, active Contracts expire, and due approved amendments apply through `amendmentLifecycleService` with a null system actor.
- Processing is deterministic, failure-isolated, and idempotent. `noOverlap` prevents same-process overlap but is not a distributed lock; externally scaled replicas could still race. Compose declares no replicas.

### Financial/value semantics

- `Contract.totalValue` is the immutable original/base annual value.
- Amendment `deltaValue` is signed: positive increases value and negative decreases it. `changeType` controls coverage only and never changes the financial sign.
- Only applied, financially included amendments affect point-in-time value; application never rewrites `totalValue`.
- `excludeFromFinancials` retains operational/history behavior while excluding financial effect. `setsBase` remains legacy metadata and does not replace the baseline.
- Profitability uses the shared value/proration engine. `revenue.annual` is effective value at `asOf`; `revenue.ytd` is calendar-year YTD clipped to the Contract term.
- Verified representative timeline: `$100,000 -> $110,000 -> $90,000` for `+$10,000` then `-$20,000` amendments at their effective dates.

### Legacy data compatibility

Mary Rutan `MRH-CAM-2024-001` was normalized in local development data only:

- `totalValue = 77068.00`.
- Amendments `.1`, `.2`, and `.4` have `excludeFromFinancials=true`; `.3` remains included.
- `setsBase` metadata and exactly 29 covered assets were preserved.
- Timeline: `$77,068.00` at 2024-09-16, then `.3` produces `$136,383.54` at 2026-01-01.
- No coverage, items, numbering, dates, or lifecycle statuses changed.

Do **not** repair Wayne Healthcare `WHC-CAM-2024-001` yet:

- Candidate baseline: `$94,881.90`.
- Amendment ledger and standard currency rounding produce `$383,524.75`.
- Stored legacy `totalValue` is `$383,524.74`.
- Repository source, scripts, fixtures, workbook, BSON history, documentation, and Git history do not authoritatively explain the `$0.01` discrepancy.
- External executed commercial/addendum or finance evidence must establish the correct value; do not guess or round it away.

### Legacy cleanup

- Removed the unmounted ContractAnalysis implementation, duplicate value router, unused heartbeat, unreachable deprecated amendment code, obsolete route/preview blocks, unused model import, dead frontend wrappers, and dead WorkOrder-to-Contract callback.
- `WorkOrder.contractId` is the active authoritative relationship.
- `Contract.linkedWorkOrders` remains for compatibility: a local read-only check found 1 of 2 Contracts containing 36 historical references. Do not remove it without a deliberate data/migration decision.
- Unmounted Customer/Vendor modules remain because external compatibility and historical ownership are not sufficiently proven.

## Core-service authentication hardening — complete

- Missing JWT roles no longer default to administrator.
- JWT issuer and audience are enforced.
- Legacy route declarations using `tech` are canonicalized to `technician`.
- Tokens claiming the legacy `tech` role are rejected.
- Sensitive authentication, user, and password-hash logging was removed.
- `/auth/profile` now uses the canonical hardened authentication middleware.
- Existing tokens without valid issuer/audience claims or using the legacy `tech` role may require users to authenticate again.

### Verification

- Authentication baseline before remediation: 22/31 passed.
- Authentication suite after remediation: 31/31 passed.
- Full contract-service suite: 7/7 suites and 100/100 tests passed.
- Core-service suite: 1/1 suite and 3/3 tests passed.
- Syntax checks and `git diff --check` passed.
- Tests used isolated MongoMemoryServer databases; no real database was modified.

## Environment and deferred product notes

- This verification ran under system Node 18. Test tooling recommends Node `>=20.19`; previous Cronus verification succeeded under Node 22. Runtime standardization remains future environment maintenance.
- MongoDB 8.2.1 test binary cache: `/tmp/cronus-mongodb-cache` (temporary and not repository state).
- Dependency vulnerability remediation remains deferred. Do not run `npm audit fix` automatically.
- Node runtime and dependency ownership cleanup remain environment-maintenance work.
- Wayne financial normalization, historical `Contract.linkedWorkOrders`, and unmounted Customer/Vendor ownership remain deferred as described above and in Open Threads.

## Repository context

- [Open Threads](<Open Threads.md>)
- [Lessons Learned](<Lessons Learned.md>)
- [Authentication remediation journal](<../engineering-journal/2026-08-09 - Authentication Security Remediation.md>)
- [CRM architecture assessment journal](<../engineering-journal/2026-08-24 - CRM Strategic Account Architecture Assessment.md>) — assessment and proposal that informed the accepted Phase 1 decisions.
- [CRM Phase 1 policy decisions](<../engineering-journal/2026-08-25 - CRM Policy Decisions for Review.md>) — accepted and authoritative for Phase 1.
- [CRM Contact Phase 1A journal](<../engineering-journal/2026-08-25 - CRM Contact Phase 1A.md>) — verified Contact vertical slice and tenant/security baseline.
- [CRM FollowUp Phase 1 journal](<../engineering-journal/2026-08-25 - CRM FollowUp Phase 1 Backend.md>) — verified end-to-end FollowUp workflow, lifecycle integrity, and Facility-scoping baseline.
- [CRM Interaction Phase 1 backend journal](<../engineering-journal/2026-08-26 - CRM Interaction Phase 1 Backend.md>) — verified Interaction backend, restricted-visibility, audit, and Facility-scoping baseline.
- [Historical product context](<../../Project Cronus.md>) — useful but known to have drifted.
