# Cronus 5B.2c.3c - Financial adjustments and recoveries

## Start here

Design and review an interactive mockup before application changes. Read
`AGENTS.md`, [Current Context](../ai-memory/Current%20Context.md),
[Open Threads](../ai-memory/Open%20Threads.md), the
[release journal](../engineering-journal/2026-12-24-Coverage-Review.md)
and [coverage decisions](Coverage-Resolution.md). Check current main on
both remotes and the detached Ubuntu checkout. The last application change
was `cb2cbf0`. Leave the three Ubuntu core-service files alone.

## Problem

Financials can explain a variance and record a review decision. It cannot
tell Accounting how much remains outstanding after corrections, partial
credits, refunds or disputes. A filtered report can omit earlier months.
A finding can disappear after source data changes. Neither event proves
settlement. QuickBooks remains the accounting system of record.

## Inspect before proposing storage

- Trace `sigmaReportController.js`, `monthlyReconciliation.js`,
  `coverageExceptions.js` and `customerChargeExceptions.js` in contract-service.
  Distinguish confirmed differences from pattern-based estimates.
- Follow `coverageDecisions.js` and `CoverageLedger.js` through the decision
  history. A row key protects a submission against stale data. Determine
  how a durable case could reference the original event and source lines.
- Inspect customer billing documents, vendor term history and the Financials
  review components. Reuse verified references and access controls. Do not
  copy restricted notes into operational views or write across services.

## Decisions for Jason, Rogers and Steve

1. Who may propose, approve, reopen or record settlement? What evidence
   distinguishes a disputed estimate from an approved obligation?
2. How should one case span several months or multiple invoices? How should
   reviewers create a case when there is no current finding?
3. What identifies an accounting document and its applications across
   facilities? How do we prevent a corrected invoice and a credit for the
   same charge from reducing the balance twice?
4. How should the team handle a partial refund, an unapplied memo, a
   reversal or a memo whose narrative and line items disagree?

## First design session

Mock up separate customer and vendor lists, a case detail with source
months and evidence, and a dated history of approvals and applications.
Show estimates, disputed amounts, approved amounts and outstanding balances
separately. Never offset customer and vendor ledgers automatically. Keep
independent effective dates and prices. No automatic posting or outreach.

Use synthetic examples to walk through a paid versus open invoice, a
repeated catch-up across report windows, a disputed bundled vendor memo
and a partial credit followed by a reversal. Check duplicate submissions,
concurrent reviewers, facility isolation and preservation of historical
reconciliation. Confirm the design and scope with Jason before coding.
