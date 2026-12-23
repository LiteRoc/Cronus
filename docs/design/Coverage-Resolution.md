# Financials coverage decisions · 5B.2c.3b.2

The existing report computes findings and financial estimates independently. Financials opts into the decision overlay with decisions=1. A verified administrator, matching selected contract facility and verified report inventory are required. The legacy projection stays available to existing callers.

## Review

- Select full service months in Financials. Groups use the vendor link or the immediately preceding agreement for a gap. Select only the affected findings. The first is checked by default.
- Record an investigation or pending vendor response with evidence, owner and review date. Owner is a text reference. There is no assignment notification.
- Resolve a documented issue after checking the evidence for each selected item. Responsibility acceptance additionally requires the team, duties and verified dates. Use Resolved to reopen. History includes prior findings outside the report window.
- Document cancellation and credit issuance separately from credit application and disputed balances. Source notes are internal. Keep restricted CRM content in its original record and cite references only.

## Persistence and deployment

Financials requests charges=1 for customer billing findings on reads and saves. Older clients retain the original finding types. Only comparable months without recurring credits qualify. The report checks up to two neighboring months on either side for context and returns findings only in the selected period.

- Early billing matches an excess to a future scheduled monthly rate, or isolates that rate when a flat invoice reaches the scheduled start and the excess drops by that rate.
- A possible repeated catch-up requires a recurring increase that matches a whole number of scheduled months since the start (including or excluding the current month) or an explicit matching adjustment. The charge must persist into the following month on a stable schedule. Other patterns may need manual review.
- Bundled amounts are hypotheses. Multiple matches block saving. Verify the customer terms, invoices and prior credits before marking selected months pending customer credit review. Only current pending findings in the period contribute to its displayed amount. Recheck history after source changes. Resolve with evidence after accounting review. No invoice, credit or agreement is written.

POST /contracts/:id/coverage-decisions re-evaluates the selected period and checks the selected keys and ledger version. A single atomic append to coverageDecisionLedgers stores the evidence, prior state, issue snapshots, actor, timestamp and request ID. MongoDB enforces uniqueness via contract _id. No migration, new dependencies or core-service changes. A first save creates the ledger. Monitor the per-contract document size before approaching MongoDB's 16 MiB limit.

Stable issue identity uses equipment, finding type, vendor links, billing starts and source transitions. Material changes or an extended period beyond a closed decision show up for fresh review. Open investigations persist across report windows. No automatic financial changes. A subsequent change to a source during a save is checked on report refresh. Warnings remain visible and truncated reports cannot be saved.

Run the isolated sigma report endpoint and coverage exception suites and the frontend Contracts tests. Deploy only contract-service and frontend. Rolling back the two services to the prior feature commit hides decisions while retaining the ledger. Do not delete historical records.
