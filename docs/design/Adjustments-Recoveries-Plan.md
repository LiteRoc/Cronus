# Cronus · Financial Adjustments & Recovery Tracking
## Phase 5B.2c.3c.2 implementation plan · December 27, 2026

**For review before coding.** All ten walkthroughs are agreed, including fourteen 2j decisions and five reusable capabilities. Data structures, endpoint boundaries and enablement below are proposals. No branch change, code, migration, account grant, storage provisioning, job activation or release is authorized by this document.

[Decision record](Adjustments-Recoveries.md) · [Offline walkthrough](Adjustments-Recoveries.html)

### Review the release boundaries first

| Candidate release | Earliest useful capability after verification | Still disabled |
| --- | --- | --- |
| 2a–2b | Jason records investigations, evidence and draft findings after both increments pass. Earlier trials use synthetic records only. | Decisions, accounting events, external documents, changes to actuals |
| 2c–2d | 2c may activate separately for meeting records, conditional decisions, holds and ownership. Add case workflows in 2d. | Settlement writes, outward delivery and profit changes |
| 2e–2f | Verified shared settlements and reversals after identity, conflict, concurrency and reconciliation tests pass together | Profit adjustments, exports and final contract closeout until dependent checks exist |
| 2g–2h | Operational queue and verified attribution, historical views and simulations after parity checks | Scheduled outreach, unreviewed exports and incomplete closeout |
| 2i–2j | Scoped packages, meeting decisions, final closeout after 2f checklist, 2h profitability and 2i frozen report pass together. Executive and vendor insights follow. | Forward forecasting, automatic posting, automatic distribution and in-app management approval |

Separate server-side controls for read, edit, evidence, decisions, settlement, reporting effects, exports and optional draft jobs. Default each new capability off. UI visibility follows the server. A verified earlier increment may remain available independently. Failure of a prerequisite disables downstream effects. Every live enablement needs a separate release decision.

### Integration boundaries to verify before implementation

- Inspect the actual mounted contract-service routes, currentGrant and tenantScope alongside contract-service/src/middleware/financialAccess.js. The current facility check is a starting point. Resolve all represented facilities server-side for multi-site operations. Never treat a selected facility header as authority over a shared document. Recheck current grants on every request and download.
- Keep operational identity, facility membership, work orders and ordinary CRM with their current owners. Propose contract-service ownership of financial records. Link immutable operational IDs and source revisions through authorized reads. Avoid direct writes into another service. Trace the active Vendor Detail route before adding its tab. Verify useFinancialAccess and ContractDetailPage in the frontend against the authorized server projection.
- Trace CustomerBillingDocument, EquipmentBillingSchedule, monthlyReconciliation, coverageExceptions, sigmaReportService, work order cost and lifecycle consumers. Capture existing output fixtures before introducing projections. Preserve unrelated assignment-engine work and existing Ubuntu edits. Start with empty financial collections. No automatic import, historical rewrite, new grants, email or live QuickBooks integration.
- Store integer USD cents plus currency. Preserve effect, service, posting and recording dates and separate verification time. Every mutation records actor, authorized scope, request ID, expected revision, reason, source revision and resulting event. Use stable internal IDs separately from display numbers. Materialized views must be rebuildable from retained history.
- Proposed command boundary validates identity and scope, active restrictions, expected version, source freshness, idempotency and amount limits before committing event and balance changes together. Exact replay returns the original result after reauthorization. Changed payload under the same request ID fails. Reject stale edits with authorized differences. Confirm atomic storage support before enabling multi-record writes. Fail closed if atomicity is unavailable.

### 2a · Foundation, investigations, findings and audit
**Scenarios 6, 10–12, 21, 23.** Establish the shared vocabulary and source model used by all later phases.

1. Map current access and service boundaries with read-only discovery. Design facility-scoped investigation, child case, line, source snapshot, owner, timeline event, private draft revision and permanent ID allocator. Include optional contract, work order, equipment, charge origin, service period, discovery, justification and prevention fields.
2. Propose list, search, detail, draft, propose-revision and timeline operations. Filter all results and counts before pagination. Preserve source keys across changing report filters. Attach multiple cases to an investigation without netting obligations. Plan settings history, role checks and data quality reasons here.
3. Build the work in isolation with a scoped register, tabs, persistent summary and source navigation. Exercise duplicate number allocation, two-tab edits, draft restore after revocation, changing source revisions, no contract, deleted operational links and partial visibility.

**Walkthrough checkpoint** — Introduce FIF and many-to-many finding links before promotion. Snapshot dates, source revision and overlap key on promotion. Verify one finding with both sides, two explanations of one discrepancy and a journal activity predating entry. The total must not triple when a parent, explanation and promoted case refer to the same charge.

**Exit evidence** includes zero finance leakage to operational users, immutable history, conflict responses and unchanged billing and performance fixtures. Keep all production writes off pending 2b.

### 2b · Evidence
**Scenarios 2, 8, 19, 24.** Requires stable record and scope IDs.

1. Design quarantined upload, scan, store, preview, download, supersede, error flag and linked review operations. Store metadata and checksum in MongoDB and protected bytes outside deploy paths. Limit size and type. Deny public paths, caching and direct URLs. No user deletion.
2. Link exact document versions to every dependent event. On invalidation enqueue each event for reverification. Preserve balances and prior approvals. Log the replacement evidence and review for each affected link.
3. Rehearse interrupted uploads, missing bytes, mismatched hashes, failed scans, revoked downloads and unauthorized shared previews. Test matching encrypted file and database snapshot restoration before any live evidence.

**Walkthrough checkpoint** — Accept original PDF, Office, text, image and mail formats only through supported validation. Include isolated nested attachment tests, withheld previews, quotas, unauthorized filenames and storage failure. Show every affected finding after a version change. Verify Investigation Mode denies decisions and posting through direct requests. After approval use Wayne first and Mary Rutan second, reconciling each intake against authorized workpapers.

**Exit evidence** includes restore manifest agreement, scope tests and no orphaned active versions. Consider investigation-only release with 2a. Disable ingestion independently on failure.

### 2c · Decisions, holds and ownership
**Scenarios 7, 10–12, 16, 23.** Depends on 2a–2b.

1. Implement proposal revision, review, approval, partial, defer, decline with reason and reopen with evidence. Store external manager, actual proposer, recorder, meeting or email reference and dates. Permit either manager to reconsider with history visible. Deny self-approval independently of role.
2. Evaluate the union of all active holds on each action. Require evidence of management direction for management hold release. Separate assignment, coverage interval and grant. Hand back expired delegations with activity history and queue work on deactivation.
3. Test every hold combination including approval attempts and continued recording of verified facts. Test a $350 partial on $500, decline and reopen $150, transfer across insufficient scope and loss of authorization mid-session.

**Walkthrough checkpoint** — Deliver meeting identity, attendance, linked external decisions and approval register now. Exercise verbal attestation, expired limits and explicit disposition. On $21,450 with an $18,000 floor and $3,450 cap, reject $17,000. Allow a $19,500 agreement only within terms. Without a disposition clause the $1,950 difference still requires authorization. Confirm no receipt from acceptance. Review 2c independently for activation.

**Exit evidence** includes decision conservation by revision, preserved aging and no implied rights. Capture the basic meeting and decisions now. Add full meeting workflow in 2i.

### 2d · Customer and vendor workflows
**Scenarios 1–6, 9–13, 17, 21.** Requires decision checks.

1. Build distinct registers, eight case tabs, persistent holds, proposal preview and exception links. Branch paid, unpaid, mixed and unknown charges. Model scheduled corrections independently from rates.
2. Separate voluntary intake, authorized pursuit, acknowledgment, dispute, legitimate expense, approved write-off and explicit loss. Require explanation and proof for short acknowledgment. Display expected versus documented source lines. Reopen the original case for late receipts.
3. Exercise $1,200 paid, $450 unpaid, voluntary $3,000 CM-83, $825 pursuit with $600 acknowledged and $225 separate disposition. Demonstrate that filtered amounts never revise original obligations. Keep recognized effects in fixtures until 2e–2f.

**Walkthrough checkpoint** — Add contextual promotion, offer revisions, independent statuses and vendor bundles with per-item outcomes. Test overlapping months, revoked scope, a held line and withdrawal after selection. Exercise a $5,000 non-cash settlement with $3,800 verified benefit. Queue $1,200 for review without a cash entry, automatic loss or duplicate service cost.

**Exit evidence** includes no gain from receipt, no approval loop on existing money, no automatic expense reclassification and no unsupported duplicate applications.

### 2e · QuickBooks references, credits and settlement
**Scenarios 1–6, 9, 17, 19–22.** Requires 2a–2d. Keep real writes disabled through 2f.

1. Confirm available company, type, immutable transaction and application IDs. Capture transaction, printed number, document version, currency, date, face, origin, consumption, evidence, verification and unique split. Route missing identities to restricted review. Prevent duplicate recognition across modules.
2. Reserve capacity on explicit allocation only. Enforce aggregate allocation ≤ face and per-line eligible capacity. Net application ≤ allocation and remaining eligible obligation. Apply atomic version guards across every affected record, including reversals. Keep exhausted, partial, disputed and unassigned portions visible.
3. Handle installments, corrections, application, refund conversion, partial reversal, late recovery, expiry and residual processing. Test $6,000 + $4,001 rejection against $10,000, $8,500 partial split, two simultaneous consumers of the same capacity and reversal of $3,500. Test origin Cedar with consumption Birch, schedule changes and retained pricing.

**Walkthrough checkpoint** — Deliver AT identities and manual verification fallback with audit and reviewer checks. Separate application use from subsequent origin splits. Verify $99,000 less $12,000 use leaves $87,000. Attribute $8,000 and leave $4,000 pending without a second debit. Race two reviewers, test rounding of proportional splits, partial reversals across pending and attributed portions, then replay. No silent balancing split. Keep import staging deferred.

**Exit evidence** includes race tests, balanced source and application sums, restored capacity and no duplicate profit contribution.

### 2f · Reconciliation and closeout
**Scenarios 8, 14, 17–22.** Requires verified event identities and source snapshots.

1. Classify exact, probable and advisory matches. Block confirmed reuse, document legitimate pairs and expire suppression on source change. Compare revisions and voids against applications. Freeze affected actions until resolution. Preserve unmatched and historical facts.
2. Implement linked blockers, automated checks, manual attestations, independent contract states and snapshot history. Permit reopening without changing service status. Final closeout remains gated on verified profitability and frozen report generation.
3. Test revised $600 against $750 used, historical adjustment already counted, changed scope requiring reapproval, draft ineligibility and reopen/reclose with two distinct snapshots.

**Walkthrough checkpoint** — Implement per-month certification snapshots, batch IDs and freshness checks. Test a consolidated 23-month review with open exceptions, changed input during confirmation, retry, a single later correction and recertification. Only affected periods should require review. Reconcile $36,400 with twelve $3,033.33 invoices and preserve the $0.04 residual until explained. Test historical partial recognition and overlap of April–June against January–June.

**Exit evidence** includes accounting-to-case reconciliation, compulsory critical narratives and no silent reversal. Consider 2e settlement activation only after this joint review.

### 2g · Operations, CRM and data quality
**Scenarios 7–8, 16, 20, 22–23, 25.** Requires scoped case, settlement and conflict views.

1. Provide action queue, configurable landing, separate clocks, restricted CRM links, promise tracking, due filters and owner escalation. Add data quality queue, search, timeline and effective-dated organizational settings separate from personal preferences.
2. Flag stranded and inactive balances, missing expiration terms and 90/60/30/7-day reviews. Derive dates on read first. Gate any background task separately with deduplication and no automatic sending.
3. Test hold aging through release, contact reminder suppression, loss of grant, midnight boundaries, partial scope, deactivated owners and zero duplicate reminders.

**Walkthrough checkpoint** — Build reusable tasks and calendar with restricted references, personal inbox, daily summary, case-specific CRM outcomes, promises, escalation suggestions and certification progress. Test two obligations in one communication with different deadlines, missed commitments under hold and reopening after reversal. No duplicate tasks or operational notification leaks.

**Exit evidence** includes a queue-to-case trace for every count and unchanged organizational due dates after preference changes.

### 2h · Financial projections and profitability
**Scenarios 4–6, 13–15, 17–18, 20, 25.** Requires reconciled event lineage.

1. Build originally reported, adjusted service period and posting views with knowledge cutoffs. Recognize a canonical event once at origin after checking whether cost or revenue already reflects it. Keep gross lifecycle cost immutable. Separate prior loss, late receipt and recurring economics.
2. Compare shadow totals to existing contract and enterprise reports before enabling any financial effects. Build named private snapshots with scoped sharing, comparison, target, break-even, maximum margin and new-version recalculation. Suppress margin without defensible revenue.
3. Test $1,000 March expense, $300 May posting verified in June, an April cutoff, zero revenue, selected half recoveries, changed baselines, loss of sharing scope and hidden scenarios in exports.

**Walkthrough checkpoint** — Add FAL recognition lineage, reliability grades, completeness dimensions, change explanations, normalized results and effective target versions. Verify an invoice corrected from $10,000 to $8,500 contributes $8,500 once. Change the target mid-contract, preserve prior snapshot targets and recompute the forward period only. Reconcile all scope totals to traces including non-ledger changes.

**Exit evidence** includes signed-off source-to-report reconciliation, consistent rounding and unchanged lifecycle metrics. Disable projections independently if reconciliation drifts.

### 2i · Reports, exports and meetings
**Scenarios 7, 11–12, 14–15, 18, 23–25.** Depends on authorized snapshots and evidence.

1. Implement versioned section templates, narratives, report lifecycle, comparison, presentation and withdrawal. Bind one meeting to multiple individual decisions. Verify each proposal revision and permission independently. Batch Accounting instructions with per-line processing state.
2. Scope all PDF, Excel, CSV, print and ZIP output at generation and retrieval. Check archived file scope, spreadsheet escaping, manifest hashes, recipient allowlists and hold compliance. Restrict full archives separately. Include shared scenarios only where every intended recipient is eligible.
3. Test old report bytes after source changes, selective approval at one meeting, revoked access during export, external drafts under hold, delivery denial and mixed-facility minutes. Optional recurring drafts require separate activation. Never distribute automatically.

**Walkthrough checkpoint** — Extend 2c meeting records using reusable Report Studio and Management Meetings. Verify branded outputs, presentation allowlist, draft votes, final confirmation, linked actions, preliminary snapshots and manual distribution history. Retest stale approvals, private scenarios, withdrawn versions, active holds, static versus analytical workbooks and archive manifest integrity. A download must not set distributed.

**Exit evidence** includes generated-file inspection for hidden worksheets, metadata and forbidden attachments. Enable contract closeout only after validating the frozen 2f/2h/2i chain.

### 2j · Executive review and vendor intelligence
**Scenarios 13–16, 21, 24–25.** Uses the same scoped projections and reports.

1. Distinguish verified activity from outstanding exposure and overlapping milestones. Add executive exceptions, decision queue and trend drill-down. Add Vendor Detail financial history with recurring causes and prevention.
2. Reconcile pursuit cohorts, legitimate expenses, unsolicited recoveries, write-offs, late receipts, resolution time and verified spending denominators. Test zero spend, no resolved claims, mixed facility grants, scoped workbook totals and operational Vendor Detail with no financial permission.
3. Review both default dashboards, saved preferences and navigation from existing modules. Verify no cost or record-count leaks to technicians.

**Walkthrough checkpoint** — Deliver the shared Watchlists component and every executive and vendor surface in the matrix below. Test sharing, revocation and mixed lists on dashboard, agenda, search, notification, calendar and export paths. Complete the two authorized investigation reviews and enterprise regression before proposing closure.

**Exit evidence** includes drill-down parity with each report, role-based staging review and unchanged operational screens. Future contract forecasting remains separate.

## Delivery checkpoints and independent financial protection

The agreed implementation walkthroughs in the [design record](Adjustments-Recoveries.md) define business behavior. Technical choices below remain subject to engineering review. Preserve the 25-scenario acceptance suite alongside these ten increments.

| Shared feature | First delivery | Financial boundary |
| --- | --- | --- |
| Tasks | 2g | Opaque source links, idempotent events and independent per-case status. Suppress restricted titles, reminders and counts where unauthorized. |
| Calendar | 2g | Project authorized deadlines from tasks and obligations. No external feeds. Hide restricted metadata including timing. |
| Report Studio | 2i | Shared layout and rendering. Reauthorize every dataset, output and recipient. Isolate generated files and deny access after grant loss. |
| Management Meetings | Basic records 2c, reusable workspace 2i | Independent drafts and decision revisions. Allowlisted presentation and authorized extracts only. |
| Watchlists | 2j | Private ownership, explicit recipient links, item references and per-item annotations. Resolve each target with current grants. No implicit access from membership. |

Use a shared reference contract from 2a. Each owning module resolves safe display fields and eligible actions. Keep financial fields out of generic indexes, permission-blind caches and operational task payloads. Check read, create, assign, share, resolve, present, schedule and export individually. Recheck background processing under the initiating user's current access. Remove stale derived content after revocation. Test denied direct object requests and absence of restricted titles, links, counts, reminders and attachments. Test ordinary tasks and watchlists continue to work without a financial grant.

### 2j acceptance matrix · fourteen decisions

| # | Deliverable | Acceptance evidence |
| --- | --- | --- |
| 1 | Executive dashboard | Distinct verified totals, exposure, exceptions and requests match scoped sources. |
| 2 | Contract rankings | Show variance in percentage points and dollar gap. Flag negative or unreliable margins before threshold colors. |
| 3 | Weighted target | $1m at 25%, $500k at 30% and $250k at 20% yield $450k target profit and 25.71%. Exclude undefined denominators with disclosure. |
| 4 | Variance analysis | Trace contributors and residuals to verified changes. Withhold unsupported budget drivers. Keep opportunities outside results. |
| 5 | Vendor Detail | Agreement, expenditure, discrepancies, commitment and resolution metrics reconcile to individual events. |
| 6 | Vendor comparisons | Include sample counts, peer filters, unavailable measures and no composite score. |
| 7 | Renewal preparation | Preview selected obligations, usage, pricing, service history and concerns under internal authorization. |
| 8 | Risk register | Owner, likelihood, mitigation, review date and linked exposure retained. No summing overlapping risk labels. |
| 9 | Concentration | Top-three share uses matching verified outsourced spend, never all expenses. |
| 10 | Trends | Comparable periods support drill-down with incomplete-period and coverage warnings. |
| 11 | Normalized measures | Covered asset-days divided by period days yield average population. Test partial coverage, modality filters, missing denominators and per-order rates. |
| 12 | Executive preferences | Personal alerts, filters and acknowledgment do not change targets, organizational rules or tasks. |
| 13 | Shared watchlists | Private by default. Mixed sharing, role loss, restricted annotations, agenda inclusion, recurring reports and exports tested independently. |
| 14 | Final validation | Authorized Wayne and Mary Rutan results, enterprise parity, access, backup restoration and rollback evidence reviewed before closure. |

### Final validation sequence

- Use fictional fixtures first. With separate approval compare Wayne monthly history, equipment removals, overlapping credits, vendor settlements, attribution, prior review snapshots and management package. Inspect Mary Rutan inception discrepancies, amendments, assignments, service dates, certification and profitability. Never manufacture settlement or certification activity to finish a test.
- Reconcile authorized totals across line, event, facility, contract, vendor and enterprise views. Verify gross lifecycle costs, net expenses, prior cutoff reproducibility, target versions, notifications and exported files. Resolve material differences or withhold activation.
- Submit a release record for each enabled increment with version, prerequisites, access evidence, regression results, restore rehearsal, sign-off and rollback switches. Retest existing enabled capabilities on rollback. Do not close 2j on design tests alone.

## Verification and rollback for each release candidate

1. Capture the exact baseline revision and unrelated changes. Use an isolated candidate, synthetic data and disabled integrations. Verify database and storage topology before relying on atomic writes. No live data copied into fixtures.
2. Run isolated domain, service, frontend, authorization, endpoint, cross-module and full regression suites. Include denial tests for signed-out, stale, revoked, operational, partial-facility, viewer and editor roles. Check histories, searches, exports and failure responses. Record commands, counts, failures and omissions with the candidate revision.
3. Exercise signed-in staging workflows, data restoration and rollback against disposable records. Check operational parity with financial features off. Verify a second request cannot spend, authorize or reverse the same amount twice.
4. Submit the candidate, migration and index review, feature switches, evidence backup, known issues and rollback results for explicit release authorization. No prior phase approval carries forward.
5. On leakage, duplicate effects, reconciliation drift or unavailable evidence, stop affected writes, jobs and downloads first. Isolate downstream projections. Preserve audit, drafts, files and event history. Return to the previous compatible runtime with new features inaccessible. Never drop collections or replay external accounting entries to roll back code.
6. Compare pre/post balances, IDs, evidence hashes and roles. Reconcile intervening activity before any coordinated restore. Keep affected features disabled until the failed checks pass and activation is reviewed.

## Decisions to resolve before dependent work

| Before | Question or evidence | Safe interim behavior |
| --- | --- | --- |
| 2a | Confirm active route ownership, ID sequencing scope, storage topology and authorization for settings | Isolated fixtures only. No inferred organization-wide permissions |
| 2b | Select protected path, scan service, restore owner and central access for unknown-facility receipts | Quarantine and deny ambiguous access |
| 2c–2e | Confirm write-off evidence where no posting exists and QuickBooks edition, reliable identifiers and documented alternate verification | Keep unresolved records in review without recognized effect |
| 2h | Confirm cohort policy, expense basis, reporting timezone and rounding with sample report tie-outs | Shadow projections only |
| 2i | Confirm recipient templates, archive permission and presentation approval rules | Internal preview only |

**First proposed implementation review** covers the 2a record relationships, field definitions, access matrix, command contracts, fixture cases and failure tests. No implementation begins at this checkpoint.
