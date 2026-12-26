# Phase 5B.2c.3c.2 - Financial Adjustments & Recovery Tracking

December 26, 2026 · Design continuation · Financial access released at `07d8c36`

## Start the next conversation

1. Follow the project PowerShell and SSH preflight. The Git worktree is the `repository` subfolder of the Windows Cronus workspace. Read [AGENTS.md](../../AGENTS.md), [Current Context](../ai-memory/Current%20Context.md), [Open Threads](../ai-memory/Open%20Threads.md) and the [financial access journal](../engineering-journal/2026-12-26-Financial-Access-Control.md).
2. Check local status, both remote main refs and Ubuntu's detached checkout. Expect a documentation-only commit after the runtime release. Preserve the local contract assignment work and the Ubuntu edits to assetsRouter.js, departmentRouter.js and departmentCreation.js.
3. In the original worktree, look for the untracked design notes and interactive walkthrough named `docs/design/Adjustments-Recoveries.md` and `docs/design/Adjustments-Recoveries.html`. They predate deployment. Their simulated cases remain useful. The journal supersedes their access rollout status. This handoff captures the decisions needed if the local drafts are unavailable.
4. Resume the walkthrough with synthetic cases. Resolve the open business decisions below with Jason before implementing the ledger. The previous approval covered the financial access release. No live case intake, migration, posting, outreach or new account provisioning is authorized by this handoff.

## Business outcome

Under Contract → Financials, show separate customer adjustments and vendor recoveries. Default to all outstanding cases across periods. Keep history accessible after settlement, rejection or disappearance of the source finding. A report filter must never change a case balance. A related customer and vendor case may share context. Never offset their balances automatically. QuickBooks remains the accounting system of record.

## Agreed workflow

- Jason investigates and proposes. Either Rogers or Steve can approve by email or in a meeting. One decision suffices. Jason records who decided, when, what amount and scope they approved, and the evidence. Preserve the recorder and entry time separately. No self-approval. Direct in-app approval is deferred.
- Accounting records the transaction in QuickBooks and sends confirmation. Jason verifies the reference, date and amount before recording the outcome. Approval, receipt of an email and memo issuance alone do not settle a charge.
- Separate approval to pursue a vendor claim, vendor acknowledgment and actual recovery. Keep disputed remainders open. Every vendor write-off needs separate approval by Rogers or Steve regardless of amount. A write-off never increases recoveries.
- Store supporting documents in Cronus with restricted access. Keep approval evidence, invoices, correspondence, memos and accounting confirmations out of Git and public static directories. Existing workpapers stay in place. Verify grant, action, facility, contract, case and attachment ownership on every operation. No operational previews or metadata.

## First design review

Start with a paid customer invoice, then compare an unpaid correction. Demonstrate a partial application, a reversal and an overlapping report window. Then walk through a partially acknowledged vendor claim. Ask only about unresolved decisions.

1. Who can reopen a case, reverse a settlement or release a review hold? What requires fresh approval when an amount changes?
2. Which QuickBooks identifiers and line references can Accounting consistently provide? Must one memo span contracts or facilities at launch? How should unsolicited refunds be held and matched?
3. What evidence completes an approved write-off? What separate evidence establishes realized loss?
4. Confirm allocation rules, the private storage backend, document retention and the smallest implementation scope before coding.

## Proposed engineering approach

Trace contract-service's sigmaReportController.js, monthlyReconciliation.js, coverageExceptions.js, customerChargeExceptions.js, coverageDecisions.js and CoverageLedger.js alongside customer billing and vendor term history. Review [coverage resolution](Coverage-Resolution.md). A report row key protects a submission against stale data. Design a durable source identity across report windows and a manual intake path when a finding is absent.

Keep a case snapshot with service months, source lines, revisions and evidence references. Use integer cents and dated events. Distinguish estimates, disputes, approvals, unapplied memo balances, verified applications, reversals, write-offs and realized loss. Show vendor acknowledgment separately from approved pursuit. Never count a refund consuming a memo twice or subtract a credit already included in reconciliation again.

Evaluate a versioned contract-service ledger with unique accounting-document reservations, explicit allocations and bounded reversals. Keep this proposal open until concurrency, cross-facility conflicts, storage limits and index availability are reviewed. Reject stale revisions and conflicting retries without disclosing another facility. Preserve historical billing. Start empty, with no automatic backfill or cross-service writes.

## Synthetic acceptance examples

| Scenario | Expected result |
| --- | --- |
| A 1,200 case appears as 600 in a narrower report | One original case remains at 1,200. |
| Apply 750 of an approved 1,200 credit, then reverse it | Outstanding moves to 450 and back to 1,200. |
| Correct an unpaid 450 invoice | A second credit against those same dollars is rejected. |
| Pursue 825, obtain acknowledgment and recover 600 | Keep 225 disputed until separately resolved. An approved write-off of 225 adds nothing to recovery. |
| Two reviewers submit the same application | One effective event. An identical retry returns the prior result. A conflicting request fails. |
| Switch facility or revoke a grant while evidence is open | Recheck on retrieval. Clear stale views and deny further access without disclosing file metadata. |
