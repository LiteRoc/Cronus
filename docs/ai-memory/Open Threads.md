# Open Threads

## December 28, 2026 - Phase 5B.2c.3c.2a RC2 release gates

- **FourStones FS-2/3** - Obtain evidence of independent key recovery, a consistent encrypted production capture and an isolated restore covering identities, grants, linked sources and application configuration. Scheduled exports and the synthetic staging restore leave this open.
- **FourStones FS-7 and Cronus** - Recheck MongoDB network access, authentication and topology. Resolve exposure and verify transaction support and all nine workspace collections and indexes before writes. Review provisioning and topology changes separately.
- **Cronus** - Complete authenticated browser acceptance, unchanged report comparisons and rollback review. Recheck source parity and production drift. Obtain separate deployment and activation decisions. Follow the [RC2 handoff](../design/Phase-5B2c3c2a-RC2-Handoff.md).
- Before 2b, confirm protected Ubuntu storage, scanning, backup and matching restore with no live evidence. Resolve unknown-facility intake permissions. First reviewed investigations after release approval are Wayne and Mary Rutan.
- Before accounting workflows, verify the QuickBooks edition and stable identifiers using a representative authorized example. Define alternate proof and write-off evidence without a posting. Hold uncertain identity or attribution for review.

## December 26, 2026 - Financial access follow-up

Phase 5B.2c.3c.1 is closed. Jason confirmed the four live financial views. Track these follow-ups separately from the [2a review](../design/Phase-5B2c3c2a-Handoff.md).

- Verify Steve's live read-only session, including the absence of financial edit controls. The server grant and synthetic viewer checks passed.
- Recheck QA in a fresh session. The existing session received HTTP 403 on the asset list despite valid memberships. The cause remains unknown. Preserve the QA audience and financial restrictions.
- Rogers has no verified account yet. Defer provisioning until identity, facility scope and authorization are confirmed.
- Compare reconciliation and profitability for the same period during the next live review. The editor confirmed access to the views. The release check did not revalidate totals.

## December 25, 2026 - Reporting follow-up

Keep automatic contract assignment during import separate from financial reporting. Review missing links and incomplete cost entries before treating a subtotal as final. Preserve manual coverage decisions.

## December 22, 2026 - Financial performance follow-up

- [Deployment review](../engineering-journal/2026-12-22-Financial-Performance.md) closed.
  Check live month, invoice and agreement navigation during the next
  routine review. Automated tests covered month and invoice callbacks.

## December 22, 2026 - Vendor cost history and legacy dates

- The [inclusive date release](../engineering-journal/2026-12-22-Contract-Date-Consistency.md)
  passed read-only deployment checks. Verify ambiguous imported end dates
  against source agreements and review affected confirmations separately.
  No migration or scheduler activation was authorized.
- Establish the opening vendor scope and rate, then reconcile dated changes
  against invoices and credits. Track equipment, price and credit dates
  independently. Customer billing cutoffs alone cannot establish vendor
  removals. Review partial replacements separately from full renewals.

## December 21, 2026 - Historical billing eligibility

- Phase 5B.2b.2 deployment and opening approval are complete. Preserve the
  recorded historical rounding discrepancy in the audit trail.
- Historical eligibility and the 5B.2c.1 deployment review are complete.
  Keep monthly confirmations and financial actions on hold.
- Compare original records and replacement documentation for the two portable
  tags sharing a serial. Keep their identities separate pending verification.
- Review ultrasound authorization, startup proration, billing adjustments
  and current payment status with management before customer contact or credits.

## December 18, 2026 - Phase 5B.2b expected billing

- Phase 5B.2b.1 Gitea sync and Ubuntu deployment completed. Keep local core-service changes intact. Do not copy demo decisions into live schedules.
- Reconstruct opening inventory once and trace each approved price change to an item and effective period. Resolve duplicate identities and missing customer cutoffs before publishing variance.
- Reconcile vendor removals and renewals separately against dated agreements and invoices. Estimated expenses remain provisional.

- Phase 5B.1 closed. Credit, replacement and void behavior has synthetic coverage only. Review live evidence when genuine corrections arise. Consider readable actor names and local timestamps while retaining stored audit identities and UTC.
- [Reconciliation proposal](../design/Phase-5B2-Customer-Billing-Reconciliation.md) uses approved equipment-based pricing for the pilot. Aggregate annual prices before monthly rounding. Management selects first included and excluded months individually. Bill at month end for that month. For retirement or replacement under the negotiated drop provision, check vendor confirmation against the actual removal date. Partial periods stay in review. Late credits follow the original service month and the memo issue month in their respective views. Keep duplicate baseline concerns open. Invoice history alone cannot establish contractual entitlement.
- Decide what evidence establishes completeness of manually entered invoice history. A missing record alone cannot establish underbilling.

## December 17, 2026 · Contract reporting

- **Phase 5A follow-up.** Both November exports matched the dashboards. Retain the duplicate baseline and membership exceptions for evidence review. See the [Phase 5A checkpoint](../engineering-journal/2026-12-17-Contract-Reconciliation.md).
- **Asset warranty.** Register assets at service start, capture warranty dates and show an active warranty warning at the top of the asset page. Option B approved. Require technician acknowledgment before repair or parts ordering and record it in work-order history. No reason or management approval is required. Confirm workflow entry points, including external purchasing. Implementation pending.
- **Equipment replacement.** Stop billing the outgoing unit. Begin CAM billing for the replacement after manufacturer warranty expires. Confirm the replacement price and warranty dates. Review mid-month expirations separately.
- **Historical work.** Investigate unlinked work against dated membership before assigning costs.
- **Phase 4 follow-up.** See the [reconciliation checkpoint](../engineering-journal/2026-12-17-Amendment-Reconciliation.md). Verify a real decision only when a legitimate applied addition and an authorized reviewer are available. Never advance a pending amendment to exercise a test. Track the queue limit, historical visibility, concurrent coverage changes and correction workflow.
- **Phase 5 design.** Reconstruct equipment membership independently of retirement, warranty, customer billing, vendor service, invoice periods and credits. Establish one annual baseline. Flag possible duplicate imports and unresolved asset identifiers for review. Do not assume every invoice omission ends service.
- **Historical amendment identifiers.** Targeted repair was verified on the test installation. Review missing IDs on future imports. A clean queue does not establish that all historical work has been assigned.
- **Legacy agreement IDs.** Two test contracts were repaired. Other imports may still omit subdocument IDs. Add a guard so Renew cannot silently become Add when an internal ID is absent. Review imports separately before any broader repair.
- **Financial attribution.** Keep accounting margin unavailable until expense dates and possible vendor duplication are reconciled. The estimate uses request dates. A history of past amendment statuses is not reconstructed.
- **Operational follow-up.** Preserve the three uncommitted Ubuntu files. Recheck the unavailable and partial exposure paths when appropriate. Investigate the reported Visual Studio telemetry traffic in an approved isolated environment before another full Core or frontend run. Its origin and payload remain unverified.

See the [Phase 3 checkpoint](../engineering-journal/2026-12-17-Contract-Reporting-Checkpoint.md).
The November report publication tasks below are historical. Year-end and earlier
reporting commits are already ancestors of `38bb37e`. Separate unresolved design
and data-quality questions below remain relevant.

## Annual operations and PDF verification - November 17, 2026

On feat/year-end-report: calendar/fiscal year report plus month/year PDF summaries
implemented and verified: owner Core 19 targeted/1903 full tests, frontend 489,
preview/fiscal/provisional/access checks, both PDF layouts and 55-record fiscal CSV.
Owner authorized commit/local main merge. Remaining: publish and controlled
deployment preserving the three Ubuntu local overrides. See journal
2026-11-17-Year-End-Reporting-and-PDF.md and annual preview README.

## Month-end verification - November 16, 2026

Local feat/month-end-report implements bounded hospital report with completion
activity, current backlog, count charts and full CSV. Owner requested explicit
PM/corrective/other backlog split and supplied EOM reference; split/chart/CSV and
Sigma header added. Core pure13 and frontend479 pass; owner final targeted19/19
and full Core42 suites/1884 tests PASS. Graph/default/archived/current-month and
all four boundary checks passed; attached55-completion/2-backlog CSV verified.
Owner authorized commit and local main merge. Publication and controlled deployment
remain pending; preserve existing Ubuntu patches.
Open PM f8e02f1 is now published/deployed and owner-confirmed; pending PM delivery
entries below are historical. See the
[month-end journal](../engineering-journal/2026-11-16-Month-End-Report.md).

## Open PM verification - November 16, 2026

Local feat/open-pm-report adds PM mode and /reports/open-pm; pure Core28 and
frontend472 pass. Owner targeted39/39 and full Core40 suites/1865 tests PASS.
Synthetic sample/due-boundary and empty/error/role/Facility checks passed;
attached55-row CSV verified. Owner authorized commit/local main merge.
Publication and controlled deployment remain pending; preserve Ubuntu patches.
Work Order ebe6876 delivery below is now published/deployed and owner-confirmed.
See [PM journal](../engineering-journal/2026-11-16-Open-PM-Report.md).

## Work Order report verification - November 16, 2026

Local feat/work-order-reports adds current open backlog and completion-date closed
activity. Core16 pure and frontend470 tests pass. Owner verified targeted22/22
and full Core38 suites/1848 tests; sample/date/archive/pagination checks and all
four boundary scenarios passed. Attached55-row CSV verified. Owner authorized
commit and local main merge. Publication and controlled deployment remain pending;
preserve existing Ubuntu local patches. See the
[Work Order journal](../engineering-journal/2026-11-16-Work-Order-Reports.md).
Prior Asset Detail/History delivery is now published and owner browser-verified
at a5cddcc; earlier pending-delivery entries below are historical checkpoints.

## Asset Detail / History verification — November 16, 2026

New report implemented locally on `feat/asset-detail-history-report` from774a50a.
Core15 pure tests and frontend464/464 plus TypeScript/build pass. Owner verified
targeted Core33/33 and full Core36 suites/1826 tests. Owner synthetic browser
and CSV checks passed, including all 30 exported WOs. Owner authorized commit
and local main merge; publication and controlled deployment remain pending.
No real-data operation occurred. Current recorded WO totals
are not period expenses; missing cost evidence remains unknown. See the
[history journal](../engineering-journal/2026-11-16-Asset-Detail-History-Report.md).

## Reporting execution architecture - November 16, 2026

Keep current bounded reports in their owning services. Before substantial
month/year-end, scheduled or multi-hospital exports, assess a queued reporting
worker with limited concurrency and resource limits. A separate container does
not remove shared database load or add host capacity. Measure query duration and
database load before choosing further isolation. No worker, queue or infrastructure
change is implemented or authorized by this planning discussion.

## Asset Inventory verification — November 16, 2026

Implementation on `feat/asset-inventory-report` based on `aeb65e0` is reviewed;
owner authorized commit. Frontend full452/452, TypeScript/build, new Core31/31
and full Core1793/1793 pass. Synthetic browser default/filter/error/role/Facility
checks passed by owner; attached all60-row CSV verified. Next is publication and
separately controlled deployment, preserving any Ubuntu local changes. Synthetic
checks do not establish deployed behavior. No real database/runtime
changes occurred. Report is current inventory only; PM compliance, coverage,
history, XLSX/PDF and historical snapshots remain outside this slice. See the
[inventory journal](../engineering-journal/2026-11-16-Asset-Inventory-Report.md).

## Sigma report delivery - November 16, 2026

First single-Contract internal report is implemented locally and uncommitted.
17 focused native tests pass. Frontend 423/423, TypeScript with compatibility
override and Vite bundle pass after correcting the coverage-test child stub and
renaming the Node-native CSV check to avoid Vitest discovery. Owner verified Core
1762/1762 and Contract 229/229 regression tests, including 24 authenticated report
HTTP cases. Owner confirmed partial/complete synthetic preview figures and all
four empty/error/role/Facility scenarios. Attached CSV contents verified; actual
Excel rendering and placeholder Work Order navigation are not separately confirmed.
Owner completed code review and requested commit preparation. Commit/push and
deployment have not occurred; production smoke remains separate. No real data or
production runtime was accessed. See the
[reporting journal](../engineering-journal/2026-11-15-Sigma-Contract-Reporting.md).
Period margin is intentionally unavailable until expense-date and vendor payout
attribution policies exist. All-hospital/fiscal-YTD/XLSX/PDF are future scope.

## CRM Interaction integration — November 9, 2026

The CRM Interaction Phase 1 backend has been brought into the isolated
`feat/crm-interactions-integration` worktree. The merge remains
uncommitted and undeployed.

Completed verification:

- Core-service: 1,762/1,762 tests.
- Contract-service: 205/205 tests.
- Frontend: 313/313 tests.
- Combined: 2,280/2,280 tests.
- Production JavaScript syntax, Git conflict, and whitespace checks PASS.
- Frontend TypeScript and Vite build PASS only with a temporary
  TypeScript 5.6-compatible deprecation setting; original config restored.

**Remaining integration gates:**

- Complete final documentation and Git diff review.
- Stage the three test-only compatibility corrections.
- Commit the integration merge only with explicit authorization.
- Decide separately on merging to main and pushing to remotes.
- Authorize and verify deployment separately; no operational smoke
  or database validation is claimed.

**Next CRM functionality:** Interaction frontend, followed by a separately
scoped Opportunity vertical slice.

**Deferred maintenance:** inherited TypeScript `ignoreDeprecations`
mismatch, Node 18 engine warnings, duplicate Mongoose index warning,
and frontend bundle-size optimization.

See the [integration journal](<../engineering-journal/2026-11-09 - CRM Interaction Backend Integration.md>).

Historical statements below that describe CRM as paused remain records
of their original checkpoints, not the current integration state.

This file records verified defects and clearly unresolved engineering work. Runtime-test failures are evidence for exercised behavior; static or compatibility findings remain labeled as unresolved until verified.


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

## Lifecycle scheduler implementation after runtime recovery — October 12, 2026

#24 operating-model decisions are documented in the [scheduler journal](<../engineering-journal/2026-10-12 - Gitea 24 Lifecycle Cache Scheduler Operating Model.md>).
#24 CLOSED/verified; complete decisions retained in [comment224](http://192.168.1.185:3000/LiteRoc/cronus/issues/24#issuecomment-224).
The software follow-up is [#25](http://192.168.1.185:3000/LiteRoc/cronus/issues/25),
OPEN/unstarted: independent strict lifecycle opt-in, UTC15min,100/page,1000/run,
process-local traversal/reconciliation/guard, structured outcomes and isolated tests.
No source implementation or production enablement is authorized by issue creation.
Code completion must remain disabled; enablement requires separate operational approval.

**Availability gate resolved under separate recovery authorization:** October12
existing-container starts and Mongo/Core connectivity passed; frontend200 and protected
Core/Contract401 passed. Owner attributes the October10 stop to Anton Windows update/
rollback; no independent Cronus failure identified, no mystery-outage issue created.
Windows update remains unresolved. Authenticated browser smoke remains unperformed
because no existing-session browser tool was available. Both CRON_ENABLED=false;
lifecycle-specific setting absent. Detached runtime remains
43f953a1ec5e8cca1fe16b4381e512025d96c3c1; main advances by documentation only.
Future capacity above1000 eligible needs review;5000 capped traversal would take75min
and miss the initial freshness target.

#8/#22/#23 completed; this supersedes their older delivery/operational-pending
wording below. #23 validated15 caches with canonical parity/no collateral writes;
normal expiry is expected, no new DB observation or refresh here. Roll-forward preferred.
Known cross-document recheck window/performance limits remain explicit.
#19 open/BLOCKED/unworked; CRM clean/paused at
807bc38122e771dacccbc23fca4a66363dd58d55. No runtime/env/source/cache changes,
scheduler activation in this checkpoint. Documentation committed on separate main
checkout; runtime copies preserved with deployed HEAD unchanged. #25 remains unstarted.

## Lifecycle implementation and unresolved policy — October 7, 2026

Lifecycle direction is owner-approved; #20 Asset assessment and #21 current coverage
and #11 canonical Template/Contract aggregation are merged/closed. #8 cache consistency
is implemented and verified; final delivery/closure is tracked in
[#8](http://192.168.1.185:3000/LiteRoc/cronus/issues/8).
See the [#11 journal](<../engineering-journal/2026-10-07 - Gitea 11 Lifecycle Aggregation Alignment.md>)
and [approved policy](<../engineering-journal/2026-10-06 - Lifecycle Policy Decisions Approved.md>).
#17/#18 remain closed; no deployment authority is supplied by #20/#21/#11.
CRM remains paused. #19 remains open/**BLOCKED** and must not be started.

**#22 bounded-operation software blocker:** confirmed Template projection/recognition
divergence is corrected and frozen before/after parity evidence is preserved.
The offline bounded CLI and isolated five-Asset proof are verified; final
merge/closure are tracked in [#22](http://192.168.1.185:3000/LiteRoc/cronus/issues/22).
See the [#22 journal](<../engineering-journal/2026-10-07 - Gitea 22 Bounded Lifecycle Cache Refresh.md>).
Do not carry the projection defect forward as unresolved after closure.
#23's native dependency on #22 is verified and becomes satisfied on #22 closure;
#23 remains open for **separately authorized** deployment/read-only smoke/pilot.
No #23 execution, real preview/apply, production refresh or deployment occurred.
Production-scale workload, distributed refresh coordination and the existing
cross-document recheck window remain operational limitations, not new authority.

**External labor-rate governance:** the approximate $111.09/productive-hour
Cronus-compatible candidate is unapproved; the approximate $128.37 fully absorbed
Sigma productive-effort cost is not the WorkOrder internalLabor rate. Neither is
publication authority. Seven accounting categories remain externally unresolved:
Equipment calibrations; Test equipment; Parts & Equipment; Insurance; Postage;
Professional fees; Depreciation. Also required: independent analytical QA,
Finance/HR cost-boundary confirmation, Operations concurrence, Commercial/Pricing
concurrence where required, final `FAPW-PRICE-D-002` disposition, exact rate/precision
and prospective effective-date approval, and Cronus publication governance.
Historical applicability is **NONE unless separately certified**. No rate
publication or historical bulk repair/backfill is authorized.

**Lifecycle operational boundary:** #8 resolves the legacy-cache authority and
scheduler defects in software. Deployment, scheduler activation and any real-fleet
refresh require separate authorization. See the
[#8 journal](<../engineering-journal/2026-10-07 - Gitea 8 Lifecycle Cache and Refresh Consistency.md>).
Read-time dependency verification scans bounded source pages, but filter/forecast
coverage still requires fleet-wide work; production-scale performance is unmeasured.
There is no distributed refresh lease; multiple processes may duplicate calculation,
while optimistic cache writes and read-time fingerprints prevent silent old-input
trust. #10 numeric-filter/URL work remains separate and unstarted. Exact assessment
member drilldowns remain available; filter links disclose fresh-cache coverage.

#11 resolves partial capital, fleet/cohort mismatch, tri-state aggregation, missing
assessment denominators and direct-maintenance terminology. Unknown currency can still
prevent a complete replacement total even where amounts exist; provenance must be
established separately, never assumed. Core batch requests are capped at 2,000 IDs
with 200-ID assessment chunks; larger Contracts return unavailable rather than a
truncated/complete-looking result. Larger-fleet capacity is a future engineering limit,
not authorization to expand the assessment batch API. No accounting source, organization policy publication
workflow or historical recovery is introduced.

**Still unresolved:** future/backdated amendment effective-date behavior and historical
coverage evidence design. Support authoritative current snapshot first; do not promise
historical/as-of reconstruction. No new maintenance-based replacement-economic
threshold is approved; do not invent one. Existing vendor anomalies require an audit
before separately authorized correction, never automatic pruning or Contract expansion.
#21 exposes anomalies using current responsibility intersections and blocks conflicting
membership changes until explicit disposition; it performs no real-data audit/cleanup.
Prospective responsibility edits retain history, but legacy history is not reconstructed.
Overlaps other than the clearly complementary parts/labor pair are surfaced for review;
exclusivity is not configured. Old writers must be fenced on future rollout so they
cannot bypass membership validation, version guards or responsibility history.
Cross-tenant/global operational benchmarks require separate authorization/policy.

Explicitly assign scoped implementation before starting any issue. Real-data operations,
metric refresh, scheduler enablement, deployment, publication and CRM remain separately
gated; issue creation and policy approval do not authorize them.

## Labor correction software and operational boundary — September 30, 2026

#17 software is merged and verified; its correction defect is resolved. Merged-main
verification and issue closure evidence are in the [#17 journal](<../engineering-journal/2026-09-30-gitea-17-labor-corrections.md>).
Deployment and authenticated operational smoke are not performed or authorized by
software closure. Correction metadata records latest actor/time and economic
revision but does not retain a full append-only before/after history; any ledger
requires separate scope. #19 operational publication remains **BLOCKED**, with no
approved rate/effective date. CRM remains paused and unmerged.

## Post-deployment verification — September 29, 2026

#9 deployed successfully at `41c470914b209925aad944e747d9939de3add801`. Controlled stop/update/start and startup/runtime verification passed; Mongo remained continuous and both schedulers remain disabled. No migration, backfill, index, topology, dependency or configuration change was required. Browser reload is required after rollout; backend validation remains authoritative for stale payloads. See the [#9 deployment journal](<../engineering-journal/2026-09-29-gitea-9-procedure-measurement-deployment.md>).

**Authenticated #9 production smoke remains pending:** no approved session/safe record scope was available; no authenticated production measurement writes were performed. Future verification requires an approved existing session and explicitly authorized safe records/cleanup. Check snapshot preservation, canonical/derived agreement, required numeric completion, and recorded out-of-range failure. Do not create or extract credentials to fill the gap. This is an open operational verification item, not a code blocker.

WorkOrder embedded procedure results are canonical; current TaskResult responses are derived, while legacy TaskResult documents remain untouched. After #9-aware writes begin, prefer roll-forward: fence old writers, preserve measurement snapshots plus #14/#15 lifecycle/reservation metadata, and never reconstruct current results from legacy TaskResult documents.

### Prior #15 operational item — still open

#15 deployed successfully at `a62c96686bcaad74bba00fa64fc5fba31996b8b4`. Controlled stop/update/start and startup/runtime verification passed; Mongo remained continuous and both schedulers remain disabled. No migration, backfill, topology, dependency or configuration change was required. Browser reload is required because frontend Archive behavior changed; backend protections remain authoritative. See the [#15 deployment journal](<../engineering-journal/2026-09-29-gitea-15-template-lifecycle-deployment.md>).

**Authenticated #15 production smoke remains pending:** no approved session/source was available, and no authenticated production writes were performed. Verify active-reference creation, archived-reference/edit rejection, historical resolution and supported Archive behavior only with an approved existing session and authorized write scope. Do not create or extract credentials to fill the gap. After #15-aware writes begin, prefer roll-forward; do not delete lifecycle/audit/reservation metadata as rollback cleanup. Template uncertain-write recovery remains separately controlled; the #14 recovery tool does not govern Template reservations.

### Prior #14 operational item — still open

#14 deployed successfully at `7c3080305aa741805b68c09c38257578bda3bc4c`, containing code checkpoint `1ead56c08174d26c899a47b002666f4e3c2a4bfa`. Controlled stop/update/start completed and startup/runtime verification passed. Mongo remained continuous; both schedulers remain disabled. The [Current Context handoff](<Current Context.md>) and [#14 journal](<../engineering-journal/2026-09-28-gitea-14-reference-reservations.md>) record the evidence and limitations.

**Open operational item, not a code blocker:** authenticated operational smoke was not performed because no approved admin session/credential source was available. No production lifecycle/reference writes were performed for smoke testing. `referenceoperations` first-use creation/use remains unverified in production; the collection was absent at deployment verification.

- Follow-up requires an approved existing admin session and Facility context: active references, archived-reference and edit rejection, historical-reference readability, standalone operation journaling and unchanged #7 pricing snapshots. These authenticated production checks have not passed or failed; they were not performed. Do not create, reset or extract credentials to fill the gap.
- The model loaded against authorization-disabled standalone WiredTiger Mongo without startup transaction/replica-set errors. No production write probe was performed.
- No migration/backfill/topology/configuration change was required. Preserve both backends' `CRON_ENABLED=false`; no scheduler enablement or automatic recovery/cleanup.
- After #14 writes begin, prefer roll-forward. Blind downgrade can bypass coordination and expose private metadata; rollback needs a separately reviewed safe procedure.
- The [#14 runbook](<../engineering-journal/2026-09-28-gitea-14-reference-reservations.md>) governs explicit recovery. Do not clear reservations or delete operation/fence evidence based on age.

**Next planned phase: Lifecycle/Contract reconciliation.** Reconcile Asset/Template lifecycle calculations with Contract lifecycle intelligence; confirm Work Order costs flow into lifecycle and Contract analytics through the approved #7 canonical cost model; identify duplicated/inconsistent lifecycle and economic calculations. Then evaluate AHA 2023 Estimated Useful Lives of Depreciable Hospital Assets for lifecycle defaults and source attribution. This documentation update starts none of that work. CRM/Interaction remains paused and separate.

#7 is closed and deployed; remaining operational work is separate from the completed software remediation:

- **Labor-rate publication deferred:** no authoritative blended internal cost rate/effective date is approved.
- **Historical evidence review/reconciliation:** separate follow-up requiring authorization. Mary Rutan preview assessed 91 records, all 91 legacy-ambiguous; repairable, unchanged, unsupported and conflicts were all zero. No database writes occurred and no apply is recommended.
- **Authenticated business-path smoke checks:** still unverified; require an approved existing session. Do not create, reset or extract credentials to fill the gap.
- **Scheduler enablement:** separately gated; both application schedulers remain disabled.

AHA useful lives are benchmark/reference values, not automatic replacement mandates. Do not commit the AHA PDF to Git or bulk-copy copyrighted tables into source code without confirming permitted use. No benchmark evaluation or reconciliation implementation was performed for this checkpoint.

See the [#7 deployment/operations record](<../engineering-journal/2026-09-25 - Work Order Cost Model Deployment.md>) for verification and boundaries. Prior P0 security/ownership stabilization remains complete; other unresolved items below retain their existing scope.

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

## Completed baseline: core-service authentication hardening

Core-service authentication hardening is complete. The authentication baseline improved from 22/31 passing tests before remediation to 31/31 afterward.

- Missing roles no longer default to administrator; issuer and audience are enforced.
- Route declarations using legacy `tech` are canonicalized to `technician`, while tokens claiming `tech` are rejected.
- Sensitive authentication/user/password-hash logging was removed, and `/auth/profile` uses the canonical hardened middleware.
- Existing tokens lacking valid issuer/audience claims or claiming `tech` may require reauthentication.
- Verification also passed the full contract-service suite (7/7 suites, 100/100 tests), the core-service suite (1/1 suite, 3/3 tests), syntax checks, and `git diff --check` under system Node 18 using isolated MongoMemoryServer databases. No real database was modified.

## Contract and data compatibility

### Wayne Healthcare financial discrepancy

- `WHC-CAM-2024-001` has candidate baseline `$94,881.90`, ledger result `$383,524.75`, and stored `totalValue` `$383,524.74`.
- No authoritative repository source explains the penny difference.
- Do not repair until external commercial evidence resolves it; do not guess or round it away.

### Historical `linkedWorkOrders`

- `WorkOrder.contractId` is authoritative for active behavior.
- `Contract.linkedWorkOrders` remains because local read-only inspection found 36 references on one historical Contract.
- Removing it requires an explicit compatibility and migration decision.

### Multi-replica lifecycle execution

- Contract lifecycle operations are idempotent and same-process overlap is prevented.
- `noOverlap` is not a distributed lock; multiple replicas could race. Current Compose does not declare replicas.
- Do not add distributed infrastructure without explicit deployment evidence and authorization.

### Unmounted Customer/Vendor modules

- Contract-service Customer/Vendor implementations remain unmounted.
- Core-service appears to own active Vendor/Customer behavior, but external compatibility and historical ownership are not sufficiently proven for deletion.

## Other unresolved security/data risks

### Existing legacy `tech` records

Whether operational data contains legacy `tech` user records, and which callers depend on that value, remains unknown. Any assessment or normalization requires explicit database authorization.

### Possible existing plaintext-password records

The historical registration path could store plaintext passwords. Model middleware protects ordinary future `save` operations, but existing data was not inspected or migrated.

### `customerId` registration and tenant behavior

Registration requires `customerId` for customers, while static inspection previously found no corresponding current `User` schema/token field. Persistence and tenant behavior require a separate tenant-sensitive investigation.

### Password writes bypassing Mongoose save middleware

The hashing invariant applies to ordinary `save`; update, bulk, import, or direct-collection paths may bypass it and require deliberate review.

## Environment and dependency maintenance

- Authentication verification ran under system Node 18; test tooling recommends Node `>=20.19`, and previous Cronus verification succeeded under Node 22. Runtime standardization remains future environment maintenance.
- Dependency vulnerability remediation remains deferred. Do not run `npm audit fix` automatically.
- Node runtime and dependency-directory ownership cleanup remain environment maintenance, separate from product/security commits.

## CRM / Strategic Account Management deferred work

The Phase 1 architecture and policies are accepted. Contact and Facility-scoped FollowUp are complete and verified. The Facility-scoped Interaction backend, the third CRM vertical slice, is complete and verified; its frontend remains outstanding. The items below remain genuinely deferred or unresolved; they do not reopen accepted policies or implemented invariants.

### Gitea #4 — code resolved on main; Vendor normalization deferred

- Remediation `942233fa1974ee8ca5e090b625583f064e507a0f` is merged and verified
  on main. Gitea #4 is closed after the Interaction compatibility gate. Evidence checkpoint: `59b4056c358d0bb2d42e6238bf50ba1a74be7749`.
- Vendor is shared reference data, not Facility-owned CRM. Admin read/update/archive,
  technician restricted read, all other roles denied; no anonymous access. Creation
  is disabled pending ownership normalization. Notes/preferredVendor are admin-only.
- tenantId is retained unchanged, excluded from responses and client updates, and
  not used for authorization. Its long-term Organization/ownership semantics remain
  unresolved; no migration, reinterpretation or backfill occurred.
- Soft archive replaces API hard delete. Archived records leave normal reads/lists;
  ID/name-only history preserves references. Legacy missing-tenant records can be
  read/archived, but ordinary invalid updates return conflict without silent repair.
- Before: 60 observations/controls passed, ten security assertions failed. After:
  all ten security assertions pass unchanged; 56 frozen historical expectations
  fail because the accepted policy removed those behaviors. The 90-case permanent
  Vendor suite is the ongoing regression authority. Full core 301/301 and relevant
  auth/history/analytics/frontend checks passed; no real-data/runtime verification.
- See the [Vendor journal](<../engineering-journal/2026-09-15 - Vendor Authentication and Ownership Reproduction.md>).
- New features remain paused. Do not revive unmounted
  Vendor modules or introduce implicit CRM Vendor dependencies.

### Deferred authorization and Organization capabilities

- Phase 1 uses canonical `admin`, `technician`, `customer`, and `viewer` roles. A granular CRM capability/role system is deferred until actual usage requires it.
- Organization-wide views may aggregate only already-authorized Facilities. Separate Organization-wide authorization grants are deferred.

### Deferred CRM workflows

- Contact duplicate detection produces warnings only. An audited Contact merge workflow is deferred.
- Interactions retain creator/updater and timestamps and remain editable in Phase 1. Formal revision history, retention policy, and retention workflow are deferred.
- Opportunity linkage is deferred until the Opportunity vertical slice establishes its strict Facility-scoped validation boundary.
- Contract linkage is deferred until an authenticated, strict Facility-scoped cross-service validation boundary is accepted.
- Automatic Opportunity-to-Contract draft handoff is deferred. A manually created Contract may later be linked without rewriting Opportunity history.

### Deferred signals

- Percentile/high-service-cost and trend signals are deferred until production history supports meaningful thresholds.
- Facility-wide uncovered-equipment, rising-cost, repeated-failure, and aging-concentration signals require efficient queries and accepted business definitions before implementation.

### Deferred frontend maintenance

- The existing TypeScript `ignoreDeprecations: "6.0"` setting is incompatible with the installed TypeScript 5.6 compiler; Contact verification used the established command-line compatibility override. Do not mix that configuration repair into CRM feature work.
- The existing ESLint configuration uses invalid `"ignore"` rule severity values and prevents the established lint command from starting. Repair remains separate maintenance.
- The existing Vite large-bundle warning and Node engine warning remain deferred environment/build work.
- Core-service backend tests continue to use experimental Jest VM-module/specifier-resolution flags; this warning remains deferred environment work.

See the [CRM architecture assessment journal](<../engineering-journal/2026-08-24 - CRM Strategic Account Architecture Assessment.md>) for assessment evidence and the [CRM Phase 1 policy decisions](<../engineering-journal/2026-08-25 - CRM Policy Decisions for Review.md>) for the accepted authoritative policy.
