# Phase 5B.2c.3c.2a · Financial foundation and investigations

**Resume with a technical design review.** Jason has approved the business design and delivery sequence. This checkpoint did not authorize application implementation, branch changes, deployment, new grants, evidence storage or live financial entry. Follow any new instructions in the next session.

## Start here

1. Verify PowerShell and the Cronus workspace. Run the project SSH preflight with BatchMode=yes and ConnectTimeout=5 against ubuntu-lab for hostname, whoami and uptime. Report connectivity issues before continuing. The Git worktree is the repository subdirectory.
2. Read [AGENTS.md](../../AGENTS.md), [Current Context](../ai-memory/Current%20Context.md), [Open Threads](../ai-memory/Open%20Threads.md), the [access release](../engineering-journal/2026-12-26-Financial-Access-Control.md) and the [checkpoint journal](../engineering-journal/2026-12-27-Financial-Design-Checkpoint.md).
3. Check Git status, staged paths and main on GitHub and Gitea. Find the checkpoint by this handoff's Git history. The starting main was 4951935. The current session encountered SSH denials on Ubuntu port 22 and Gitea port 222. Verify mirror parity explicitly and finish any pending authorized fast-forward sync. Never force an update. Ubuntu should remain on its application release, last documented at 07d8c36. Do not deploy documentation.
4. Preserve the separate assignment-engine edits and tests, untracked Financial-Access-Release-Review.md and Ubuntu changes to assetsRouter.js, departmentRouter.js and departmentCreation.js. Do not clean, switch, stage or overwrite unrelated work.
5. Use the [approved requirements](Adjustments-Recoveries.md), [delivery plan](Adjustments-Recoveries-Plan.md) and [fictional walkthrough](Adjustments-Recoveries.html). The earlier 2 handoff is historical. Do not restart the scenario interviews.

## First deliverable for Jason

Present a proposed field-level design, relationship diagram, endpoint and access matrix, implementation order and isolated acceptance fixtures. Distinguish observed repository behavior from proposals.

- Trace mounted routes and current grants through core-service, contract-service financialAccess, currentGrant, tenantScope and the frontend access hook. Validate every represented facility, including shared sources. Check direct queries, search counts, drafts, history and notifications. Operational administrators and Accounting have no implicit grant. Preserve editor Jason, viewer Steve and intended viewer Rogers pending verified provisioning.
- Propose FI investigation → FIF finding ↔ CA customer adjustment or VR vendor recovery. Include durable IDs, private revisioned drafts, activity date versus actual entry time, current owner, line-level USD cents, unknown direction, confidence, calculation, related findings and prevention. Explain a finding without a case. Never add both an explanation and its parent total to exposure.
- Trace original invoice lines, agreements, amendments, schedules, assets, work orders, coverage and reconciliation versions. Preserve snapshots, overlaps and independent obligations. Do not use transient report keys as identities. Show behavior for optional contracts, stale sources, changed filters and repeated submissions.
- Define safe reads and draft commands, optimistic revisions, audit events, request replay, scoped indexes and restoration after session expiry. Propose capability flags with all new production writes off. Plan protected evidence references for 2b without provisioning storage.
- Test a parent discrepancy with overlapping explanations, one finding leading to two independent cases, partial duplicate months, historical notes, stale concurrent edits, revoked draft access, filtered search and unchanged billing and profitability. No customer workpapers or private evidence in Git.

## Release boundary

2a alone is isolated. Combine with 2b only after protected upload, scanning, versioning, permission and coordinated restore checks. Investigation Mode permits reviewed preliminary intake only after release approval. Wayne first, then Mary Rutan. Confirm original evidence and overlap before recording amounts. Defer approvals, posting, exports, recognition and closeout to their own gates.

Keep QuickBooks edition, alternate transaction evidence, ambiguous intake scope and storage feasibility open for the relevant phases. They need not block read-only 2a planning. No automatic external posting or outreach.
