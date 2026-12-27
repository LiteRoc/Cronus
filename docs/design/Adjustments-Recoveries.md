# Financial Adjustments & Recovery Tracking

**Phase 5B.2c.3c.2 · December 27, 2026 · Design review**

[Open the interactive walkthrough](Adjustments-Recoveries.html) · [Phase handoff](Phase-5B2c3c2-Handoff.md) · [Access release](../engineering-journal/2026-12-26-Financial-Access-Control.md)

The [financial access release](../engineering-journal/2026-12-26-Financial-Access-Control.md) shipped at **07d8c36**. Jason confirmed the live financial views. The previous local implementation notes are superseded by that release record. This document describes the agreed business rules and proposed implementation for the next phase. The offline preview runs on fictional data in memory. No application code, Ubuntu storage, accounts or accounting transactions are changed.

## Approved implementation walkthroughs · 2a through 2j

These ten refinements extend the original 25 scenarios and seven interface walkthroughs. They supersede earlier sequencing or workflow details where those differ. All are design decisions. The [delivery plan](Adjustments-Recoveries-Plan.md) defines proposed boundaries and release evidence. Implementation and live intake require separate approval.

### Five reusable Cronus capabilities

Tasks, Calendar, Report Studio, Management Meetings and Watchlists share ordinary infrastructure. A link to a financial object carries independent financial protection. A task assignment, meeting invitation, list share, administrative role or calendar subscription never grants financial access.

- Authorize the container, action, current grant, facility set, linked records, fields and intended audience before returning any content. Filter before calculating counts, rollups, alerts, availability, suggestions and drill-downs. Shared scope may narrow access but cannot widen it.
- Separate restricted financial notes, attachments, labels, templates, saved filters and history from ordinary operational projections. Hide titles, existence, timing, membership counts, agenda references, export metadata and notification previews from unauthorized users. No visible placeholders for hidden content.
- Recheck on every read, refresh, change, download, scheduled draft, invitation, share, presentation and export. Revoke dependent access on account, membership or scope changes. Invalidate caches and pending deliveries. Keep audit history protected. Prior downloads cannot be recalled.
- Watchlists default to private. Owner controls recipients, reason, priority and agenda or report eligibility. Recipients receive only independently permitted items. Prevent resharing or exporting underlying data without the relevant authority. Mixed lists may show safe operational entries independently. A restricted list or aggregate with no safe projection is hidden entirely.
- Reuse watchlists later for operational equipment, work orders and renewal planning. Financial watchlists, minute extracts and reminders cannot spill into operational surfaces. Never embed inaccessible financial context in a public URL, generic label or external feed.

### Prototype route

Open **Phase review** to compare the ten decisions and work through the independent examples. **Portfolio** models weighted profitability, risk, trend, renewal and vendor comparisons using a separate fictional cohort. **Watchlists** demonstrates a private mixed list and explicit recipient sharing. Add a financial record as Jason, share with Steve and compare with Rogers. Select the technician persona to inspect the operational projection. These are UI simulations with embedded sample data, never a security boundary.

### 2a · Investigations and findings

Open an investigation, record an unexplained amount, then promote only distinct portions.

- **Finding before case** — A Financial Investigation Finding (FIF) can be a question, discrepancy, operational error or known obligation. Record direction including unknown, estimate, affected period, owner, confidence, calculation, justification, cause and next step. Link findings many-to-many with cases. Mark contributing explanations and overlaps. Never count a parent and its components twice. Allow closure as explained, legitimate expense or operational correction without a financial case.
- **Journal and sources** — Link existing assets, agreements, amendments, invoices, reconciliation rows, exceptions and work orders with source snapshots. Preserve actual activity date separately from authenticated entry time on historical notes. Private recoverable drafts never reserve balances. Preserve revisions, assignments and audit history.

### 2b · Investigation Mode and protected evidence

Release 2a and 2b together only after the evidence restore and authorization checks pass.

- **First production milestone** — Enable investigations, dated journal entries, evidence, preliminary cases, search, drafts and follow-ups. Keep decisions, settlement, financial effects and external outputs disabled. After separate deployment approval, review Wayne and Mary Rutan as the first two deliberate investigation intakes. Verify prior evidence, overlaps and totals before classification. No automatic population.
- **Original files** — Support PDF, XLSX, CSV, DOCX, PNG, JPEG and original EML or MSG where secure handling is verified. Scan nested content and isolate unsafe formats. Preserve original bytes and attachments. Never execute active content. One version can support multiple records. Flag affected findings as well as events after supersession. Proposed Ubuntu root /srv/cronus/financial-evidence/ requires capacity, access, scanning and restore review.

### 2c · Management authority

A meeting can document independent decisions. Negotiating limits and permission to dispose of a balance are distinct.

- **Methods and meeting register** — Introduce basic linked meetings and the Approvals & Decisions register here. Record written, email, meeting, telephone or in-person direction. Require Jason's explicit attestation for verbal authorization. Separate authenticated recorder, proposer and decision maker. Filter drafts, waiting, partial, authorized, conditional, deferred, declined and further investigation by manager, scope, date and amount. Independent activation is possible after verified 2a–2b and 2c controls.
- **Conditional authority** — Record authorized scope, ceiling, settlement floor, maximum concession, permitted methods, effective window, expiration and evidence. Check all conditions at acceptance. An explicit disposition provision can authorize the difference in the same decision. Preserve it as distinct write-off authority. Without it obtain separate approval. Expiry, missing terms or out-of-scope offers require review. Acceptance is never receipt.

### 2d · Case workflow and fulfillment

Carry forward source links, evidence, approval history and holds without duplicating the original finding.

- **Independent states** — Track investigation, management, Accounting, settlement, evidence, communication and closeout separately. Offer contextual intake and existing-case links from financial, reconciliation, exception, billing, asset, vendor and work order screens. Check exact and partial overlaps before promotion. Several findings can support one case or one finding can lead to independent customer and vendor cases.
- **Negotiation and grouped requests** — Retain every offer, date, amount, terms and evaluation against authority at that time. Consolidate eligible lines for a single vendor across facilities under full authorization. Exclude held or unauthorized items. Preserve independent vendor responses and settlement allocations. Show case, investigation, correspondence and decision history together.
- **Non-cash fulfillment** — Allow authorized repairs, parts or warranty extensions. Record agreed value, deadlines, scope, proof of fulfillment, linked asset and work order, independently verified economic benefit and valuation difference. Keep promises open. Review differences against terms. No automatic monetary recovery, expense reduction or loss. Preserve gross service history.

### 2e · Accounting and attribution

Capacity follows verified use. Profitability follows verified attribution and recognition.

- **Accounting Transactions register** — Assign permanent AT numbers. Store company, type, external ID if available, printed number, party, date, cents, currency, original support and verification. Link existing billing records. Verify directly in QuickBooks. Where immutable IDs are unavailable require documented alternate matching and conflict review. Hold uncertain identities. A future read-only reviewed Excel or CSV staging import is outside this release.
- **Applied — Attribution Pending** — Consume document capacity once when use is verified, even if origin is unknown. Split all or part later by explicit, suggested or proportional shares with Jason's confirmation. Reconcile cents and caps, retaining any residual. Allocate to an eligible origin before recognizing benefit. An application awaiting attribution cannot be spent again or credited to the consuming facility by default.
- **Conservation rules** — Net use U equals verified uses less linked reversals. Net attributed A equals active origin splits. Pending P = U − A. Usable = face − U on a valid document. Unallocated origin value = face − origin reservations. These views overlap. Require 0 ≤ A ≤ U ≤ face and each attributed share within its reservation. Partial reversals specify exactly which pending and attributed portions unwind. Reassignment changes ownership only. Distinguish correcting an entry from an Accounting reversal. A revision below usage is a conflict, never a silent adjustment.
- **Schedules and alternatives** — Reconcile scheduled temporary reductions separately from contractual prices. Verify actual application and identify previously reflected amounts. Track non-cash agreed and verified economic values separately. Keep unfulfilled amounts open.

### 2f · Reconciliation and certification

Bulk review creates separate period snapshots. Only affected months return to review.

- **Conflict handling** — Centralize billing, expenses, attribution, evidence, duplicate and closeout queues. Give each FRC permanent identity, severity, owner, blockers, resolution evidence and history. Identify overlapping periods and allow incremental amounts only. Reconcile contractual amount less valid expected adjustments against actual billing, then match actual fulfillment once.
- **Rounding and historical recognition** — Suggested configurable USD review bands are exact, $0.01–$0.05 possible rounding, $0.06–$1 minor review and above $1 standard review. Require a supported explanation regardless of threshold. Track accumulated variance. Preserve precise annual pricing and final installment corrections. For historical effects identify already reflected, missing, partial or indeterminate. Hold ambiguous recognition.
- **Monthly certification** — After reviewing a consolidated reconciliation Jason may attest once for selected months. Store batch reference plus one dated immutable snapshot per month with figures, source versions, exceptions, reviewer and coverage. States are Not reviewed, In progress, Reviewed with exceptions, Reconciled, Review required and Reopened. Outstanding linked items can coexist with review. Mark only materially affected months after changes. Preserve earlier versions and recheck on recertification. Count reviewed exceptions separately. Final closeout requires all applicable periods reviewed and all blocking obligations resolved.

### 2g · Daily work, tasks and calendar

A reusable task carries a protected financial context when its source is financial.

- **Operations** — Personal inbox, quick filters, recently completed, due dates, ages and priority. Generate tasks idempotently from workflow events, complete on verified resolution and reopen on reversal. Manual and recurring tasks support links, reasons for reschedule or cancellation, transfer and history. Dismissal or acknowledgment cannot resolve a source obligation.
- **Commitments and CRM** — One restricted interaction can link many cases with independent outcomes, promises, owners and due dates. A documented commitment supersedes the next ordinary reminder, never the age clock. Retain revisions, response time, fulfillment, misses and escalations. Enforce contact holds. Track external responsibilities without granting access.
- **Configurable defaults** — Management, unmatched intake, missing evidence and conflicts every seven days. Accounting and pending attribution every five business days. Vendor requests and acknowledgments every fourteen days. Inactivity review at thirty days. Suggest escalation at 60/90/180 vendor days, 30/60 customer days, two missed promises, critical conflicts at seven days or expiry within seven days. Log overrides. Never contact anyone automatically.
- **Daily oversight** — Separate integrity, workflow and reporting completeness by severity. Show month certification progress and changed periods. Internal list, week and month calendar. Critical, due and informational notices plus daily summary. Preserve expiry reminders after acknowledgment. Outlook and email digests remain disabled.

### 2h · Profitability and targets

Keep recorded results separate from analytical adjustments and forecasts.

- **Recognition ledger** — Permanent FAL events include source split, charge lineage, attributed origin, dates, prior recognized effect and linked corrections. Classify pending review, already reflected, incremental, partially reflected, attribution pending, non-financial, reversed or conflict. Recognize only the verified missing portion. Preserve gross lifecycle costs and expose authorized gross/net work order and contract drill-downs.
- **Reporting** — Default to adjusted service period for internal results and posting activity for Accounting. Preserve original reports. Label historical reliability as verified snapshot, reconstructed, incomplete or unavailable. Separate one-time effects, temporary changes, recurring revenue or expense changes, non-cash benefits and reclassification. Show justified normalized results and annualized recurring impact independently.
- **Comparisons and completeness** — Explain changes between snapshots using billing, work orders, labor, expense, equipment, amendment and ledger sources. Show review dimensions separately with overall verified, reviewed with exceptions, incomplete, reconciliation required or not reviewed. No invented confidence score. Shadow-test against the existing engine before activation.
- **Targets** — Jason can set a Sigma-wide default margin and CAM-specific overrides with effective dates and immutable history. Evaluate the applicable target by period and preserve the target actually used in each snapshot. Never revise historical expectations retroactively. Support private, selectively shared simulations and target gap calculations.

### 2i · Report Studio and Management Meetings

Reuse templates, agendas and action items across Cronus. Keep financial minutes and decisions independently restricted.

- **Packages** — Central Sigma branding for executive, detailed finance, external and audit styles. Prepare monthly reviews with target variances, changes, risks, prior commitments and selected shared scenarios. Include batch Accounting instructions, approved external packages, frozen closeout, audit manifests and version comparisons of figures, text, decisions and evidence.
- **Meetings** — Presentation Mode uses an explicit audience-safe selection only. Exclude personal reminders, unshared scenarios, administrative controls and unrelated drafts. Save decisions as drafts without effect. Require attestation and fresh per-line authority, scope, evidence and hold checks at confirmation. Link minutes, responsibilities and follow-ups to tasks and calendar.
- **Distribution and reporting** — Log each manually confirmed distribution with permanent document/version, recipients, method, time, CRM link, response and follow-up. Download or draft never means sent. Support static verified and editable analytical Excel workbooks with no write-back. Preserve preliminary, reviewed-with-exceptions and verified quality independently from document lifecycle. Finalized preliminary snapshots must disclose limitations. Full closeout requires verification. Recurring preparation never sends.

### 2j · Executive and vendor intelligence

Use the same reconciled sources for portfolio decisions, operational drill-down and reports.

- **Executive position** — Show actuals and distinct outstanding exposure, material exceptions, management requests and personalized priorities. Rank CAM contracts by variance with dollar gaps. Compare organizational default and weighted portfolio target. Sum applicable target profit across contract periods and divide by matching revenue. Flag losses and missing data first. Suggested thresholds are meeting, up to 2 pp below, over 2 through 5 pp below and over 5 pp below.
- **Variance and risk** — Trace cost categories, amendments, exceptional events, staffing and reimbursements to verified sources. Do not invent a missing budget. Keep opportunities separate. Record risk amount, priority, likelihood, mitigation, owner and review date. Never sum overlapping risk categories. Personal alerts and acknowledgments cannot change organizational settings or source facts.
- **Vendor intelligence** — Vendor Detail and comparison show scoped spend, recurring causes, resolved and pursuit rates, case volumes, response and resolution times, promise fulfillment and recovery amounts. Filter by modality, manufacturer, agreement, category, facility, status and period. Compare like cohorts, disclose sparse data, keep financial and operational measures separate. Generate internal renewal reviews with coverage, pricing, service history, expiration, open credits and selected concerns.
- **Portfolio analysis** — Show vendor concentration against verified outsourced spend, with top-vendor shares. Compare month, quarter, year, rolling twelve months, inception and prior agreement. Disclose incomplete periods and changed coverage. Normalize revenue, profit, cost, labor and recoveries by time-weighted covered equipment, work order, modality, age and service responsibility where defensible. Suppress undefined measures.
- **Watchlists and validation** — Private and selectively shared lists may contain contracts, cases, credits, risks and other authorized objects. Allow agenda or recurring report inclusion only after audience checks. Apply shared feature rules below. Complete authorized Wayne and Mary Rutan reconciliations and enterprise regression, role checks, restoration and rollback before phase closure.

## Walkthrough decisions · December 27, 2026

All 25 scenarios and seven walkthroughs are agreed. Production features remain disabled until their own controls pass. This checkpoint authorizes design and planning only. The [implementation plan](Adjustments-Recoveries-Plan.md) supersedes the earlier sequence. The examples below describe intended behavior. The offline prototype illustrates selected interactions.

### 1 · Dashboard and daily work

Separate actual year-to-date customer settlements, recoveries, explicitly classified losses and net recognized impact from unresolved exposure, projected impact and unallocated credit. Never deduct a loss twice. Show date range, basis, information cutoff and projection on every output. Jason can default to the action queue. Show priority, amount, owner, age, due date, facility and case with overdue, today, week, management, Accounting, vendor, hold and all filters. Executive layout leads with financial position, decisions, material exceptions, trends and reports. Managers can switch perspective.

### 2 · Customer adjustments

Search by status, facility, amount range, owner and age. Keep original, approved, verified and remaining values and active holds visible across Overview, Investigation, Affected Billing, Approvals, Settlements, Documents, Communications and History. Track investigation, approval wait, approved awaiting Accounting, issued but unapplied, partial, complete, declined and on hold as overlapping filters.

Record discovery date, investigator, source, findings, justification, calculation method, root cause, preventive action, follow-up owner and next review. Before submission show source revisions, proposal lines and totals, evidence, recommended method and contact restrictions. Confirm exact scope. Revalidate on submission and flag later drift.

### 3 · Recoveries and Vendor Detail

Track identification, internal confirmation, pursuit decision, contact, acknowledgment, issuance, verified recovery, dispute, write-off and loss separately. Compare expected and documented amounts by line with variance and attribution. Zero variance cannot resolve an incorrect agreement. Voluntary CM-83 proceeds directly from corrected evidence to allocation and verification. Only additional money sought needs pursuit authority.

Require vendor explanation and support for short acknowledgment. Record restricted CRM contacts, representative, claim ID, commitments, promised date, reminder, escalation and correspondence. Continue pursuit, request support, escalate, accept revised acknowledgment, propose compromise, reclassify a proven legitimate expense or request write-off. Reclassification cannot hide a concession. Obtain authorization before accepting reduced scope and separately authorize every abandoned recovery amount.

Add **Financial Performance & Recoveries** directly to Vendor Detail. Show verified expenditure, distinct discrepancies, pursuit, acknowledged and disputed balances, recoveries, write-offs, case counts, resolution times, recurring causes and preventive actions with drill-down. Proposed discrepancy rate uses verified, deduplicated discrepancy dollars divided by matching verified spend in the same period and scope. Show unavailable for zero spend. Show the pursuit and resolved-dollar recovery rates separately.

### 4 · Credits & Refunds Register

Keep unmatched, investigating, partially or fully allocated, partially or fully applied, reconciliation required and voided filters. Explain each proposed match. Queue residuals without blocking independently verified portions unless a document conflict exists. Store originating allocation separately from consuming facility, vendor invoice, date, application ID and amount. A reversal restores application capacity and preserves attribution.

Classify unsolicited receipts by contract, work order, duplicate payment, pricing, volume rebate, warranty, tax, operating expense or unidentified. Track expiry or unknown terms, last activity, refund eligibility, expected invoice capacity and ended agreements. Flag inactivity, unknown expiry, low future spend, stranded credits and conversion opportunities. Default configurable expiry reviews at 90, 60, 30 and 7 days. Expiration triggers investigation. Jason may request cash conversion of an existing credit within unchanged authorized amount and scope, subject to contact holds. Retire corresponding unused credit capacity only on verified disposition. Count the refund once.

### 5 · Simulations

Private by default for each author. Jason can share selected frozen versions with Rogers, Steve or both. Recheck facility access on view, inclusion in a report, export and recalculation. Sharing cannot give edit rights or reveal unrelated scenarios. Preserve original baseline, assumptions and report links. Recalculation creates a distinct version with changed inputs and actual-versus-projected variance.

Compare selected versions side by side with charts. Support enterprise, facility, contract, vendor, equipment, investigation and custom selections. Require defensible attributable revenue for margin. With adjusted revenue R, pre-recovery cost E and eligible open opportunities O, required recovery at target fraction t is max(0, E − R × (1 − t)), rounded up to whole cents. Break-even uses t = 0. Maximum margin is (R − E + O) / R for R > 0. Flag any shortfall above O. Show required total separately from incremental need after modeled recoveries. No target alters obligations.

Separate historical adjusted results, current exposure and forward economics. Tag one-time adjustments separately from recurring savings. Future forecasting may use amendments, scheduled equipment changes, warranties, escalators, vendor transitions, service responsibility and recurring costs. Defer forecasting beyond 2j.

### 6 · Reports and meetings

Choose template, sections, scope, period and eligible shared scenario versions. Edit narrative, background, assumptions, findings, recommendations, questions and actions. Calculated values come from verified source records. Draft → Ready for review → Finalized → Presented. Record audience, date, method, follow-up, version and reasons for supersession or withdrawal. Preserve prior bytes and links. Compare changes since the prior review.

Batch approved Accounting instructions with independent per-line status from prepared through communicated, acknowledged if available, processing, processed, independently verified and complete. Receipt of acknowledgment is optional when directly verified. Prepare internal drafts during holds. Recheck recipient, approved scope and holds at release or external export. Support editable initial requests, follow-ups, itemization requests, cash conversions, escalations and confirmations. No automatic sending.

Offer summary, detailed and complete audit packages with distinct archive permission. Save reusable configurations and weekly, monthly, quarterly, annual or on-demand reminders. Optional draft generation requires current permissions. A management meeting records date, attendees, notes, evidence, package versions, prior actions, new assignments and due dates. Link one meeting to many investigations and cases via individual decisions. Each requires its own line revision, decision maker, amount, outcome, evidence and authority check. A meeting never approves all items by implication. Restrict full minutes across facilities and expose only permitted extracts.

### 7 · Continuity and controls

Either eligible manager can reconsider a previously declined item with new evidence. Surface the prior decision to the reviewer. Preserve every decision and identify the actual proposer separately. Automate verifiable closeout checks, require explicit attestations for judgment and link each blocker to its source. Include equipment changes, billing and vendor reconciliation, all obligations, credits, schedules, holds, evidence, conflicts, decisions, profitability and final report. Require a resolution narrative for critical conflicts. Reschedule only the unpaid installment portion without new approval when existing terms permit it. Preserve original due date, delinquency, revised schedule and rationale.

| Control | Required behavior |
| --- | --- |
| Permanent references | FI investigation, CA adjustment, VR recovery, CR credit or refund, MD decision, AAR Accounting request, FRC conflict, FR report, MM meeting, FC closeout. Use prefix, creation year and sequence such as FI-2027-00001. Never recycle or use as authorization. |
| Financial search | Search IDs, QuickBooks references, invoices, memos, purchase orders, parties, contracts, serial and asset numbers, work orders, amounts or ranges, periods and filenames. Scope before matching, paging, totals and suggestions. |
| Timeline | Merge financial events, correspondence, decisions, evidence and system events chronologically with category filters, effective date and immutable entry time. |
| Draft recovery | Protected autosave for proposals, narratives, reports and allocations. Private until shared, versioned, restorable after session loss only after reauthorization. No reservations or financial effects. |
| Concurrent editing | Compare expected version on every save. Present authorized differences and require explicit reconciliation before retry. No last-writer wins. |
| Data quality | Link missing evidence, unverified processing, residuals, duplicate identities, missing origin, overdue installments, expiry, inactivity, orphaned assignments and module mismatches to remediation. |
| Settings | Audit authorized changes to aging, follow-up, expiry, classifications, causes, methods, templates, escalation and management review thresholds and default perspectives. Effective-date versions. No retroactive change to approvals, histories or mandatory rules. |

## December 27 review checklist

| Screen | Exercise and expected outcome |
| --- | --- |
| Dashboard | Compare verified activity and exposure. Filter high priorities. Put the queue first and switch to Executive. Review data quality under Search & controls. |
| Customer adjustments | Use the worksheet, propose and choose **Confirm submission**. Confirm the hold banner survives approval. Section shortcuts approximate the planned detail tabs. |
| Vendor recoveries | V-201 now asks for explicit allocation after breakdown verification. No new pursuit is needed. V-202 requires an explanation and support for $600 acceptance. Check Vendor Detail for linked history. |
| Credits & Refunds Register | Allocate CM-410. Select Cedar as origin and Birch as consumption site. Verify $3,500, check the audit history and reverse it. Set expected invoices to None for an internal cash-conversion draft. |
| Simulator | Save a private snapshot. Share with Rogers only and switch roles. Check the target gap and recalculate as a new draft. Visibility changes never edit the saved amounts. |
| Reports | Propose C-102 and V-202 separately and confirm each submission. Review draft decisions, attest and confirm separate decisions at one meeting with named attendees and evidence. A changed draft requires fresh review. The incomplete example permits a finalized preliminary package but blocks verified and final closeout reports. Finalize and mark presented. Advance Accounting instructions independently. |
| Search & controls | Search for CM-410, check outstanding quality items and open the seven design summaries. In scenario 20 verify $250 in March and practice moving the remaining $150 under permitted terms. |

## Review route

Open **Dashboard** as Jason. Select **25 scenarios** for the numbered decisions below. Each comparison is independent. **Open related** moves to the working sample without applying the comparison. Use **Reset demo** before repeating a walkthrough. All examples are fictional and all state is discarded on reload.

1. Start with the enterprise view. Check $1,650 of possible customer adjustments and $13,825 of possible recoveries. The $10,000 unallocated memo is related supporting capacity, never another $10,000 of opportunity. Select Cedar to remove Birch's $4,000 from scope.
2. Open **Simulator**. Try Customer only, then change one modeled amount and save a named scenario. Compare the snapshot with a second set of assumptions. The baseline is illustrative, independent of case activity.
3. Open **25 scenarios** and compare the outcomes in each chapter. Use the practice controls for late recoveries, line decisions, period reporting, closeout, revised sources, installments, duplicate handling and staff changes. They do not post to the register.
4. Run the case exercises below. Return to Dashboard after a settlement or reversal. Try submitting under investigation hold and recording a decision under management hold. Replace support and check the review flag.
5. In **Reports**, freeze an internal review, change a case and freeze again. Compare versions. Switch to Steve and Rogers in turn. Each should see executive review, detailed CSV and no finalization control. Check the limited and unauthorized roles last.

## Decision register · 25 agreed scenarios

The rules below govern production design. The two examples in each chapter are independent acceptance examples. References to approvals always mean a documented decision for the applicable line, amount and revision.

### 1. Paid invoice

Keep the $1,200 obligation across both service months. Approval and memo issuance settle nothing. Only verified application or cleared refund counts. Jason can record an Accounting-confirmed reversal against its original event without renewed approval.

- **Apply $750** — $450 remains. Reversal restores $1,200.
- **Issue memo only** — All $1,200 remains outstanding.

### 2. Unpaid invoice

Preserve the original and its linked replacement. Verify unpaid status and reduction against the same source line. Count the correction once even if the billing history already reflects the new invoice. Separate paid and unpaid portions.

- **Replace $1,000 invoice with $550** — $450 settled by correction. Both versions retained.
- **Apply another $450 credit** — Blocked against that corrected portion. No second deduction.

### 3. Two vendor paths

Seeking new money needs pursuit approval from either manager. Accepting, clarifying or applying a voluntarily issued credit or refund needs no prior case or retroactive approval. Verify the actual settlement independently.

- **Receive unsolicited $600** — Unmatched until attributed. No new approval.
- **Ask for another $225** — Submit only the additional claim to management.

### 4. Recovery after write-off

Jason can reopen the same case and verify later recovery without approval. Link it to the prior disposition, date it when recovered and preserve the historical write-off and loss. Update lifetime recovery and reconcile the prior expense once.

- **Verify late $225 on $825 claim** — Earlier $600 plus $225 now recovered. Lifetime rate 100%. Prior loss remains visible.
- **Review before receipt** — $600 recovered. $225 written off. No open claim or new recovery.

### 5. Origin and application

Separate the facility and contract that earned a recovery from the invoice where Accounting consumes it. Store both links and enforce authorization on both sides. Only the origin receives the benefit.

- **Apply Cedar credit at Birch** — Cedar gains $600. Birch consumes capacity only.
- **Apply at Cedar** — Cedar gains the same $600 once.

### 6. Non-contract activity

Support operating credits, rebates and direct work order reimbursements with optional contract. Allocate to the originating expense. A later contract link rolls the same event up once.

- **Link $300 to WO-14** — Work order shows $300 recovery. Contract rollup uses that event ID.
- **Record standalone rebate** — Facility operating recovery only. No invented contract.

### 7. Independent holds

Combine the restrictions of all active holds. Keep investigation, notes, evidence, drafts and verified facts available. Continue aging and internal reviews. Approval never lifts a hold.

- **Investigation plus outreach** — Submission, decisions, contact and closure blocked. Jason can release each.
- **Management review only** — Submission allowed. Decision, contact and closure blocked until documented direction.

### 8. Evidence changes

Superseding or flagging evidence in error requires a reason and reverification of every linked financial event by Jason. Queue affected items, retain prior versions and record replacement support and review outcome. No automatic reversal.

- **Supersede shared proof** — Both linked applications require review. Verified totals stay unchanged.
- **Verify replacement** — Log the new version against each event. Clear only reviewed flags.

### 9. Mixed settlement

One approved obligation can use multiple methods and transactions within its amount and scope. Cap each component at its unused balance. Verify each installment separately.

- **Correct $400 and refund $300 of $1,200** — $500 remains available for an applied credit. No new decision.
- **Also apply $600** — Blocked. Proposed total exceeds approval by $100.

### 10. Incremental approvals

Consolidate invoices, service months and equipment for one side and counterparty. Append new lines for incremental approval. Preserve earlier amounts and settlements. Reapprove changed approved lines only.

- **Add $200 to $800 approved with $300 settled** — $500 still due and $200 pending. No change to settled history.
- **Record approval of added line** — $1,000 approved cumulatively. $700 remains.

### 11. Parent investigation

Group related cases across facilities, contracts, assets, work orders, periods and evidence. Each child keeps its obligations, holds and approvals. Restrict parent totals and links to authorized scope.

- **Compare $1,200 credit and $800 claim** — Projected impact −$400. Neither balance is settled.
- **Close the vendor case** — The customer case stays open independently.

### 12. Line decisions

Track approval, partial approval, deferral, investigation request or reasoned decline per line. Preserve undecided portions. Reopen declined lines on new evidence with a new documented decision.

- **Approve $350 of $500** — $350 authorized. Remaining $150 awaits explicit disposition.
- **Reopen a declined $150** — Attach new evidence. Previous decline stands in history. No spending authority yet.

### 13. Gross and net costs

Keep gross maintenance cost for lifecycle and reliability. Deduct verified attributable reimbursements once for financial performance. Distinguish loss classification from expense recognition.

- **Verify $300 against $1,000 repair** — Lifecycle $1,000. Financial expense $700.
- **Receive unapplied memo** — Both remain $1,000 until verified use.

### 14. Historical reporting

Originally reported preserves published figures. Adjusted service period attributes verified effects to their origin. Accounting activity follows posting dates. An as-of cutoff excludes information recorded later even for backdated transactions.

- **March service, May posting, June verification** — As of June the adjustment belongs to March in adjusted view and May in activity. Original March stays frozen.
- **View as of April** — No later posting or verification leaks into April.

### 15. Exposure and simulation

Manually assign Confirmed, Probable, Possible, Unlikely or Undetermined. Never automatically weight amounts. Toggle individual open lines and hypothetical partial amounts. Save named, dated assumptions and baseline separately from actuals.

- **Include $800 recovery against $1,200 credit** — Projected profit falls $400. Divide by adjusted revenue for margin.
- **Exclude recovery** — Projected profit falls $1,200. No change to actuals.

### 16. Aging and reminders

Track discovery, approval wait, customer obligation, vendor pursuit, acknowledgment, memo, unmatched intake and evidence clocks separately. Configure intervals, restricted CRM follow-ups and internal escalation. Suspend prohibited outreach reminders during holds. Never send automatically.

- **Review on day 45 with hold** — Age 45 days. Internal hold review remains. Outreach reminder suppressed.
- **Release on day 52** — Age 52 days. Reevaluate overdue work without resetting clocks.

### 17. Historical reconciliation

Deliberately link existing settlements and evidence. Distinguish missing historical approval evidence from a new request. No automatic backfill, invented decision or repeated financial impact.

- **Find $700 already settled** — Verify and link the historical event without retroactive approval.
- **Find $300 still owed** — Start the normal proposal and approval process for $300.

### 18. Contract financial closeout

Track financial state independently of service status for active, terminated, expired or superseded contracts. Exclude drafts. Jason can reopen and reclose without management approval. Preserve every checklist and snapshot.

- **Reopen after new evidence** — Snapshot 1 retained. Resolve new obligations under normal rules.
- **Reclose after checks pass** — Append snapshot 2 with balances, evidence, reviewer and date.

### 19. Document discrepancies

Detect revisions, voids and source drift. Preserve verified transactions. Block affected further applications and financial closeout pending resolution. Escalate when revised capacity is below verified use.

- **Reduce $1,000 memo to $600 after $750 applied** — Critical $150 overapplication. Freeze affected work without reversing $750.
- **Verify corrected $1,000 source** — Document resolution. $250 unused if other checks pass.

### 20. Scheduled settlements

Schedule future invoice reductions and installments on either side. Store due dates, expected amounts, actual links, variance and missed follow-ups. Temporary adjustments never rewrite contract pricing.

- **Schedule three $400 reductions** — $1,200 forecast. Nothing settled.
- **Verify first two and miss third** — $800 settled. $400 overdue. Original pricing retained.

### 21. Itemized expenses

Record currency per record, initially USD in integer cents. Split labor, parts, tax, shipping, travel and other components by eligibility, evidence, decision and settlement. Legitimate non-recoverable expense is distinct from abandoned recovery and realized loss.

- **$900 covered parts and $100 excluded travel** — Only $900 eligible. $100 ordinary expense, no write-off.
- **Abandon $100 of eligible parts** — Separate management write-off approval required. Loss classification remains explicit.

### 22. Duplicate and conflict review

Block identical company, type and immutable QuickBooks ID without override. Require review for probable duplicates by party, printed number and amount. Advise on similar dates, amounts, equipment or invoice links. Reuse one event across modules.

- **Same immutable ID** — Link existing transaction. Never insert a second copy.
- **Distinct IDs, same printed number** — Document why separate. Suppress only this pair until relevant facts change.

### 23. Ownership and continuity

Jason starts as sole editor and default owner. Temporary delegation or permanent transfer requires an already authorized editor with matching scope. Preserve history, deadlines, holds and aging. Never allow self-approval.

- **Delegate Cedar for July** — Access stays within existing grants. Auto-expire and summarize activity for Jason.
- **Deactivate the owner** — Queue unassigned work. Preserve original actors. No automatic access grant.

### 24. Management and audit packages

Generate audience-specific reports, editable narrative, line decisions, Accounting requests, frozen versions and optional indexed evidence archives. Rogers and Steve can independently export detailed spreadsheets within scope.

- **Finalize review 1** — Freeze data, narrative, evidence versions and decision requests. Presentation does not authorize money.
- **Discover a new line** — Prepare a new version with changes. Keep earlier decisions attached to their original scope.

### 25. Enterprise dashboard

Default Jason to operations and managers to executive review. Provide scoped drill-down, priorities, aging, exposure, vendor performance, trends, saved simulations, preferences and contextual links. Capture standardized causes and preventive actions.

- **Select operations** — Start with conflicts, overdue actions, evidence and holds.
- **Select executive** — Compare outstanding exposure, decisions and projected margin. Drill into authorized records only.

## Cross-scenario controls

### Enforcing overlapping holds

| While active | Investigate, add support, draft or record verified facts | Submit proposal | Finalize decision | Contact or remind for outreach | Close |
| --- | --- | --- | --- | --- | --- |
| Investigation | Yes | No | No | No | No |
| Management review | Yes | Yes | No | No | No |
| Outreach | Yes | Yes | Yes | No | No |

Apply the most restrictive combination. Logging a verified historical fact does not authorize a new application against a conflicting source. Keep evidence review, source conflict, management decision and settlement status independent. Internal escalation may remind an authorized reviewer to revisit a hold. Do not initiate outreach.

### State and balance rules

- The investigation is a grouping record. A case owns its customer or vendor side. A proposal revision groups itemized source allocations. Each decision references the exact line revision, decided portion and evidence. Store separate amounts for authorized, declined, unresolved and deferred portions. Cap combined portions at the line. An incremental decision cannot rewrite a consumed amount.
- Example of mixed fulfillment on a $1,200 approved line with separate paid and unpaid portions. Correct $400 unpaid, refund $300 cleared and apply $500 credit. Remaining equals zero. Reversing only the $300 restores that portion. Never consume the same invoice portion twice.
- Treat schedules as expectations. Each installment stores due amount, date, payment method, expected invoice, applied event links, variance and follow-up. Maintain the original rate and actual billing lineage. Keep missed, partial and future installments distinct.
- On later recovery from an approved write-off, link the new receipt to the disposed portion. Reduce only the still-unrecovered part of that disposition. Recompute lifetime recovery using net receipts, without subtracting both the original disposition and the late payment from open principal. Preserve historical loss and original closeout. Reopen before recording, then recheck closeout.
- Critical conflicts include overapplication, voided sources with active applications and attempts to reuse a verified identity. High priority includes probable duplicates and source changes affecting allocations. Review includes advisory similarities. Record the prior and corrected references, evidence, actor, reason, time and affected events. Jason resolves verified corrections, including attribution, without another management decision within approved scope and amount. Require renewed authorization for changed scope or amount and separate authorization for write-offs. Never override an exact duplicate.
- Contract financial states are Not reviewed, Under review, Outstanding obligations, Ready for closeout, Financially closed and Reopened. Check for unresolved lines, open balances, scheduled dues, unallocated attributable funds, holds, discrepancies, incomplete evidence reviews and missing required decisions. Freeze the checklist, report, totals, supporting versions, closing actor and date. Keep the service lifecycle independent.
- Carry service, discovery, proposal, approval, document, application, posting, reversal, verification and actual recording timestamps independently. Use recorded knowledge at the cutoff before selecting the period basis. Preserve the published snapshot separately. Never revise originally reported figures in place.

### Ownership and permissions

| Operation | Jason | Rogers and Steve, each within granted scope | Other users |
| --- | --- | --- | --- |
| Review internal results, run reports, download management PDF and detailed Excel or CSV | Yes | Yes, independently | No by default |
| Record, classify, verify, assign, edit narratives or finalize versions | Yes | No | No |
| Give external business approval | No | Either, except own proposal | No |
| Prepare customer, vendor or Accounting material | Yes | No | No |
| Download complete evidence archive | Yes within full scope | Separate restricted permission required | No |

No implied grants. Revalidate active account, editor role and facility scope on handoff and on every action. Record reason, source owner, target, cases or facility, start, expiry, actor, and return summary. Temporary coverage expires automatically. Permanent reassignment changes current accountability only. On deactivation or lost eligibility, queue uncovered work, due dates and escalations for authorized reassignment. Preserve actual authors. Never impersonate a delegate or infer approval authority from assignment.

### Report contracts

| Audience | Required content and exclusions |
| --- | --- |
| Executive | Exposure, verified results, risks, margin sensitivity, decisions and aging |
| Management approval | Background, findings, customer and vendor line schedules, profitability, uncertainties, recommendation, requested decisions and evidence index |
| Accounting | Approved action ID, party, amount, method, affected invoices, service dates, allocation instructions, authorization and requester. Track preparation, communication, acknowledgment, processing and independent verification separately |
| Customer | Permitted customer invoice corrections only. Exclude vendor terms, cost, margin, internal discussion and strategy |
| Vendor | Relevant vendor invoices, eligible amounts, authorized request and selected support only. Exclude customer arrangements |
| Internal investigation | Chronology, calculations, related cases, correspondence, holds and decisions |
| Audit | Source contract and amendments, original calculations, decisions, posting and reversal references, evidence versions, prior reports and actor history. Optional ZIP with indexed originals and checksums |
| Financial closeout | Reconciled disposition by line, remaining obligations, unresolved exceptions and signed-off snapshot |

Use recipient-specific allowlists including attachments and narrative. Preview and explicitly approve release before external export. Never auto-send. For each management line, show ID, scope, requested action, amount and decision choices including partial, declined with reason, additional investigation and deferred. A finalized package is never itself a decision. Associate recorded decisions with the exact presented version. Compare versions for added items, revised calculations, new evidence, prior approvals, settlement changes and pending decisions.

Generate PDF, printable HTML, CSV, Excel and controlled ZIP where applicable. Suggested workbook sheets cover summary, customer adjustments, vendor recoveries, invoice detail, settlement history, balances, profitability and evidence index. Protect spreadsheet cells against formula interpretation. Record actor, time, report ID, version, format, scope, filters and outcome for each export. Apply confidentiality markings, author, generation date and version. A downloaded copy leaves Cronus control. Retain finalized files, data snapshots, narrative, assumptions, evidence references and presentation history indefinitely under the evidence policy. Recheck access to archived versions at download.

### Dashboard specification

- Financial Management navigation covers dashboard, investigations, both case registers, approvals, Accounting and settlements, unallocated items, reconciliation, reports and audit history. Hide the workspace and protect every route for users without grants.
- Default to Jason's work queue or the managers' executive summary. Prioritize conflicts, overdue settlements, missed installments, vendor follow-ups, reverification, pending decisions, unmatched receipts, hold reviews, unassigned tasks and closeout readiness. Link metrics through facility, contract if applicable, investigation, case, line and permitted evidence. Show approved, acknowledged, disputed and unallocated subsets explicitly.
- Remaining exposure includes only distinct unresolved portions. Net projection equals selected vendor recoveries less selected customer reductions. Profit equals adjusted revenue less net expenses. Divide by adjusted revenue for margin and show unavailable at zero. Exclude already recognized transactions. Save name, owner, timestamp, baseline, selected line revisions, overrides, scope and cutoff for reproducibility. Never replace live figures with a saved forecast.
- For a consistent approved-pursuit cohort, show net recoveries divided by approved pursuit and separately net recoveries divided by resolved dollars (net recoveries plus remaining written-off portions). Show denominator and date range. Exclude unsolicited receipts from pursuit effectiveness. Track resolution time, cases, recurring causes and preventive actions by vendor and customer.
- Trends cover monthly adjustments and verified recoveries, exposure, aging, write-offs versus realized losses, margin changes, root causes, vendor response time, scheduled versus actual settlement and closeout progress. Filter by facility, contract, vendor, dates, owner and category. Offer 0–30, 31–60, 61–90, 91–180 and over 180 days by selected clock.
- Save personal perspective, facility, date range, section visibility, aging display thresholds, filters, favorite reports and default simulation. Preferences never alter deadlines, organizational calculations or rights.
- Link facilities, contracts, assets, work orders, vendors, customer billing, coverage exceptions, financial performance, restricted CRM and reports through authorized canonical event IDs. Expose operational responsibilities independently. Avoid hidden-scope counts, search hits and drill-down clues.

## Register exercises

Open **Customer adjustments** as Jason. Reset demo returns to the original examples. The two recovery cases used for shared allocations start with approved pursuit and vendor acknowledgment. All values are synthetic USD.

| Step | Try this in the preview | Expected result |
| --- | --- | --- |
| 1 · Paid invoice | In C-101 choose Show March–April. Propose the adjustment, choose a manager, method and date, then record approval. | The report shows $600. The case stays at $1,200. The outreach hold survives approval. |
| 2 · Settlement | Verify memo issued, then verify a $750 credit application. Expand Reverse and record the Accounting-confirmed reversal. | Outstanding goes from $1,200 to $450 and back to $1,200. Approving or issuing the memo alone moves no money. |
| 3 · Open invoice | In C-102 propose, confirm submission, approve and verify the $450 invoice correction. | No further payment action is available. Include history to revisit a closed case. |
| 4 · Vendor claims | In V-201 verify the itemized breakdown and confirm allocation of the voluntary credit without a pursuit proposal. In V-202 approve pursuit, document the shortfall and acknowledge $600 of $825 and verify the cleared refund. | Approval is separate from acknowledgment. Recovery is $600. The $225 dispute remains open. |
| 5 · Write-off | Propose the $225 write-off, record separate approval, verify disposition, then explicitly classify the loss using accounting evidence. | Written off reaches $225 before loss classification. Recovery remains $600. Reversing the refund restores only $600. |
| 6 · Shared memo | In Credits & Refunds Register, select CM-410. Suggest a split. Try $6,000 and $4,001, then confirm $6,000 to Cedar and $4,000 to Birch. | An over-allocation fails. The valid allocation leaves zero unallocated and zero settled. Verify an application against one site and reverse it. |
| 7 · Privacy | Switch to Viewer · Cedar only. Open Vendor recoveries and V-203. Use Include history if settled. Then try Steve, Rogers and Technician. | Cedar shows only its authorized allocation. No original memo, other site, face value or residual. Full viewers have no edit controls. Technicians see service responsibilities only. |
| 8 · Unsolicited receipt | Reset, enter a refund in the register with a unique reference, then start investigation. Allocate part manually. | No existing case or management approval is needed for intake. The remaining amount stays unmatched. No recovery is counted at intake. |
| 9 · Holds and evidence | In C-101 add management review alongside outreach. Try release without direction, then document it. Attach a sample, supersede it and flag a version in error. | Management release requires direction. Other holds remain. Versions, reasons and original events survive. |

## Agreed operating model

QuickBooks is the accounting system of record. Cronus tracks evidence, approvals, remaining obligations and verified outcomes. No automated accounting entries, communications, contract edits or changes to historical billing. Never offset customer and vendor balances. Link related cases for context only.

| Action | Who acts | Effect |
| --- | --- | --- |
| Investigate, propose or reopen | Jason | Reopening review alone changes no amount. No self-approval. |
| Approve a customer adjustment or vendor pursuit | Either Rogers or Steve | One documented external decision suffices. Jason attests to verbal instructions. |
| Change an approved obligation | Jason proposes a revision. Rogers or Steve approves again. | Retain the prior decision. Bind the replacement decision to the revised scope and amount. |
| Record the accounting transaction | Accounting | Jason independently verifies it in QuickBooks. A separate confirmation email is unnecessary. |
| Reverse a verified transaction | Jason records an Accounting-confirmed reversal with evidence | Restore the affected balance and application capacity. No repeat management approval for the reversal. |
| Write off any amount | Jason proposes. Either manager explicitly approves the disposition separately or as a distinct term of a conditional approval. | Approval to pursue never authorizes abandonment. Document reason, decision and applicable accounting disposition. |
| Classify a realized loss | Jason explicitly classifies after reviewing accounting evidence | No automatic classification from a write-off. No automatic profitability impact. |

Record the actual decision maker, decision date, method, evidence version, approved amount, scope and proposal revision separately from Jason's authenticated identity and the system entry time. External decisions do not imply the manager authenticated in Cronus. A future direct approval action requires separate authorization. Decisions already made remain visible after revision, decline or reversal.

### Holds

Each hold has an independent ID, case, type, reason, placed-by identity, placement time, owner, optional review date and release history. Show active holds on every case and overdue items on the dashboard. Approval, settlement and releasing another hold do not clear them.

| Hold | Placement | Release |
| --- | --- | --- |
| Investigation | Jason | Jason |
| Outreach | Jason | Jason |
| Management review | Jason | Jason records documented direction from Rogers or Steve, including the decision date and evidence |

Keep financial status and workflow restrictions separate. A hold cannot erase a verified accounting event. A fully settled case with an active hold remains visible for follow-up. The preview models holds as independent flags and has no outbound actions.

### From finding to case

- Default to all open cases across service periods. Keep closed, declined and superseded history accessible. Allow manual intake when there is no current finding.
- Capture counterparty, contract when applicable, facility, service month, equipment, original invoice or payment lineage, source revisions, reason, evidence, owner and next review. Keep estimates and disputed portions distinct. Probable is a confidence label, not an extra amount.
- Preserve a source snapshot when the report changes, a coverage finding disappears or a correction is made. Offer existing case links and only the new eligible portion of overlapping selections. An exception row key checks freshness and cannot serve as durable identity.
- Trace sigmaReportController.js, monthlyReconciliation.js, coverageExceptions.js, customerChargeExceptions.js, coverageDecisions.js and CoverageLedger.js alongside billing and vendor terms. Preserve [coverage decisions](Coverage-Resolution.md). A pattern or price schedule does not establish payment. Require evidence before promoting ambiguous or incomplete leads.

## QuickBooks verification and allocation

Record a Cronus transaction ID, company, counterparty, transaction type, document number when available, transaction date, currency and amount. Preserve the original invoice reference when applicable, verification notes, direct evidence and its version. Jason downloads and attaches the memo or other support when available. Derive verifier and verification timestamp automatically. No direct QuickBooks integration is assumed.

An unsolicited vendor credit memo or refund can be recorded in **Credits & Refunds Register** immediately, without a recovery case or approval. Keep unmatched, investigating, partially allocated, fully allocated and settled items distinguishable. Intake never creates a claim, recovery or gain automatically.

**One original, many allocations.** Shared credits across contracts and facilities are required at launch. Store a single accounting document and original file. Allocate in cents to authorized cases and source lines. Preserve the prior and new splits, method, evidence, actor and time. An application can consume several allocations. Never copy the full face value into each case.

1. Suggest eligible matches using counterparty, facility, agreement, equipment or serial number, invoice references, service dates and available balances. Show supporting reasons. Jason may accept, change, reject, split or enter a fully manual allocation and leave a residual unmatched.
2. A suggestion has no financial effect. Confirmed allocations reserve document capacity. Never exceed the document face value or eligible case amount. Do not reduce an allocation below its verified applications without first reversing those applications.
3. For an unpaid charge, verify the superseding correction and unpaid amount. For a paid charge, verify the applied credit or cleared refund. Separate mixed payment portions. Unknown payment status blocks correction. A memo issued or received remains unapplied until verified use.
4. Cap each settlement by the remaining charge and document capacity. Prevent a credit and a correction consuming the same charge. A refund consuming a memo is one settlement. Link each reversal to its original event, cap by the unreversed amount and restore exactly that capacity.
5. Reconcile all disputed portions and remaining memo balances before final closure. Preserve original amounts, application history and independent vendor and customer terms.

| Measure | Rule |
| --- | --- |
| Unallocated document value | Face value less confirmed allocations |
| Allocated and unused | Confirmed allocations less net verified applications |
| Customer outstanding | Approved amount less net verified settlements and any separately authorized dispositions against that approval |
| Vendor acknowledged outstanding | Acknowledged amount less net recovered and any separately authorized dispositions against the acknowledged portion |
| Vendor unresolved | Keep amounts awaiting acknowledgment and disputed remainders visible separately from acknowledged outstanding |
| Net verified settlement | Unique applied credits, eligible corrections and cleared refunds less linked reversals |
| Realized loss | Explicit verified classification only. Reconcile with existing expenses before any profitability recognition. |

Never add overlapping milestones. A separately approved disposition of a disputed remainder does not reduce acknowledged outstanding a second time. Avoid subtracting a credit already reflected in historical reconciliation. Any scenario comparing potential credits with expected recoveries must remain separate from actual balances and actual margin.

## Access and evidence

Jason is the financial editor. Steve is a viewer. Rogers is an intended viewer pending account verification. The preview simulates both managers. Other roles, including Accounting, receive no financial access solely by job title or administrator status. Preserve existing facility and operational restrictions. Follow-up access checks remain in [Open Threads](../ai-memory/Open%20Threads.md).

**Shared document rule.** Require financial authorization for every represented facility before revealing the original, any version, preview, download or complete allocation history. A partial viewer receives only the authorized local allocation and local events. Omit other identities, totals, residuals, filenames, counts and links that would reveal hidden scope. Apply the same rule to search, exports, notifications and history. Recheck on every request, scope change and revocation. Require editor authority over the complete scope to change a shared split. For unresolved scope, propose restricted central intake until all represented facilities are verified.

| Area | Preserve for authorized operational users | Restrict to financial permission |
| --- | --- | --- |
| Asset coverage and contracts | Covered status, dates, equipment, service provider, warranty, duties, exclusions and escalation instructions | Values, customer rates, vendor fees, renewal pricing, amendment amounts, commercial terms and financial history |
| Billing and performance | Operational coverage decisions and responsibility dates | Invoices, credits, equipment billing, schedules, reconciliation, financial exceptions, revenue, expenses, profitability, margins and adjustments |
| Work orders | Tasks, technician and vendor hours, parts and quantities, service status and completion | Cost reviews, labor rates, travel charges, parts costs, vendor charges, invoice references and supporting evidence |
| Parts and suppliers | Part number, compatibility, supplier identity, usage and availability | Offers, pricing comparisons, purchase costs, tax, shipping and price history |
| Asset and template lifecycle | Age, expected service life, maintenance events and operational condition | Purchase, replacement, book and salvage values, depreciation, maintenance costs, cost-based recommendations and forecasts |
| Reporting and administration | Operational counts, service activity and downtime | Cost rate settings, monetary aggregates, financial charts, filters, search results, exports, PDFs, attachments and historical snapshots |

### Storage and retention

Use a dedicated Cronus-managed protected directory on Ubuntu outside Git, application deployments and public static paths. MongoDB stores metadata, ownership, relationships, hashes, audit history and opaque version identifiers. Keep file bytes out of case events. Coordinate encrypted database and document backups, verify matching snapshots and rehearse restoration. Require private authenticated delivery over TLS, no shared caching, actual file type and size validation, quarantine before scanning, and SHA-256 integrity checks.

Group documents as original billing, contractual evidence, approval evidence, financial adjustments, settlement evidence, correspondence or other support. Retain all cases, transactions, approval records, audit events, original documents, superseded versions and error flags indefinitely pending future Sigma policy. No scheduled purge or user deletion. Jason can supersede or mark an item entered in error with a reason. Preserve version number, original, uploader, timestamp, prior version and linked events. Require reverification of all linked decisions and financial events without silently changing verified amounts. Audit previews, downloads, denials and changes without logging file contents. No existing workpaper migration.

## Proposed implementation for review

Contract-service owns financial cases, document reservations and settlement events. Core continues to resolve grants and own operational records. Avoid new direct cross-service writes. Retain separate effective dates, service months, document dates, application dates and server audit timestamps. Use integer USD cents.

| Record | Fields and constraints |
| --- | --- |
| Case | Immutable ID, facility, optional contract and work order, investigation ID, side, counterparty, reason, currency, related case IDs, owner, next review, hold, version. One counterparty and side per case. |
| Source allocation | ID, case, service month, asset if known, original charge lineage, line, allocated cents, classification, evidence references and snapshot. Several months and invoices may share a case. Preserve billing group, document revision, line and originalLineId where available, schedule revision, vendor link and term, coverage requestId and issue. Report keys only validate freshness. |
| Case document | Document and version IDs, case scope, private storage key, display name, type, size, checksum, scan status, category, uploader, upload time, superseded version and related event IDs. |
| Decision event | Case, allocation, prior and new disposition, amount, proposal revision, deciding manager, authenticated recorder, method (written, email, meeting or attested verbal), authority, reason, evidence reference, decision date, recorded timestamp and effective date, request ID, payload fingerprint and expected version. Append corrections. Never overwrite a decision. |
| Accounting reference | Company, source system, transaction type and immutable external ID, counterparty, face amount, revision, date and verification. Link existing CustomerBillingDocument records. A printed number alone is insufficient. Hold missing IDs for manual verification. |
| Application event | Unique external application ID or verified transaction and split ID, document, target charge, source allocation, event kind, cents, effective date, actor, evidence, optional reversed event ID. One application can distribute cents across several lines. |

Replace the old one-contract reservation proposal with a shared accounting document and explicit per-case allocations. Protect document identity across facilities. Use a stable QuickBooks company and transaction identity when available. A printed number by itself is insufficient. Route uncertain identities to private review before application. Confirm which identifiers are reliably available in Jason's QuickBooks view.

Evaluate atomic updates covering the shared document, charge reservations, allocations and linked events. Verify deployment support before choosing a transaction mechanism. A single contract version cannot protect two facilities from spending the same memo. Guard expected revisions, unique request IDs, document identity and split identity. Exact retries return the earlier result. Reject changed payloads or stale versions without disclosing another facility. Recheck source revisions and flag drift. Verify indexes before enabling writes. Start empty. Disable writes and retain records on rollback.

### Release sequence

See the [ten-increment implementation plan](Adjustments-Recoveries-Plan.md) for 2a through 2j, dependencies, release evidence, deferred work and rollback. Shared documents require joint verification of 2e and 2f before settlement writes.

### Preview boundaries and next decisions

The dashboard, case registers, simulator, narrative snapshots and detailed CSV share session data. Scope filters apply to dashboard, simulator and current reports. The register retains all authorized cases. Mock role switches share the same fictional session. Scenario comparisons explain outcomes. The separate practice exercises use independent data. The line exercise is shared by scenarios 9, 10 and 12. Reset clears both practice and register state.

The Phase review exercises use independent records. The allocation exercise demonstrates pending attribution separately from the original direct-application register. Portfolio numbers are illustrative and independent of the case ledger. The technician projection demonstrates operational visibility only. The mockup uses section shortcuts, fixed illustrative ages, simplified role projections, example dates and sample financial baselines. Search covers the example registers. The meeting exercise supports whole-case decisions and the separate line exercise demonstrates partial decisions. A single preview cadence illustrates template preferences. Cross-session recovery, full search, organizational settings, automated detection, exact cohort metrics, detailed export formats and real enforcement remain implementation work.

The demo models evidence review at the record level. Production must bind every review to specific event and evidence versions. Report previews illustrate audience boundaries. Customer and vendor output uses the first eligible case. Accounting can list multiple lines. Its CSV is a real download of fictional data. PDF, native Excel, ZIP, actual attachments, persistent preferences, timed jobs, enforcement, notifications and cross-module navigation remain design specifications. The template examples do not implement a complete reporting engine.

The HTML uses fictional data, fixed matching candidates and a role selector. It demonstrates visible access differences only. All sample data is embedded in the page. Do not load real evidence. The demo uses sample references, whole-event reversals of the latest application, fixed dates, and a simplified write-off path. A shared memo uses its own register. The paid-invoice example uses a single-case memo. Production should use one document model for both.

Before the dependent phases, confirm the QuickBooks edition, minimum QuickBooks identifiers, the exception process for missing references, evidence for a write-off without an accounting entry, and access to unmatched items whose facility scope is unknown. Review partial reversals, simultaneous allocations, duplicate requests, source changes, revoked access during download, failed uploads, coordinated restore and report reconciliation in integration tests. No automatic postings or outreach.
