# Phase 5B.1 - Customer billing history

December 17, 2026 | Closed | [Phase 5A](2026-12-17-Contract-Reconciliation.md) | [Next design](../design/Phase-5B2-Customer-Billing-Reconciliation.md)

## Purpose and boundaries

Phase 5A exposed uncertainty in calculated contract values. An independent
invoice history lets reviewers compare those calculations with what was
actually billed. The approved first release uses manual entry, one customer
contract per invoice and evidence references. Native PDF storage is deferred.
Payment status is recorded separately. Verification does not establish
collection, earned revenue, coverage or accounting margin.

## Shipped behavior

Contract service owns customerBillingDocuments. Each group contains an
invoice, its revisions and linked credit memos. Amounts use integer cents.
The selected facility and customer contract scope each admin request.
A version check protects concurrent edits to a group. Unique reference
keys guard against duplicate entries across contracts for the issuer.
The first valid write ensures indexes before saving. A failed index build
blocks the save. Deployment requires no startup migration.

The Contract Detail panel loads on expansion. It filters by inclusive issue
date and status. Only currently verified documents contribute. Recurring
charges and signed recurring adjustments are separate from additional lines.
Negative credit amounts reduce the net once. Dashes indicate no verified
documents. Editing a draft preserves its previous snapshot. Verification
locks amounts. Use a reasoned replacement or void for a correction, subject
to linked-credit restrictions. After an uncertain save, refresh and inspect
the record before retrying.

## Deployment and validation

GitHub main advanced from 233fcea to af98a989a525b7e7f06320b0b78cee77a47a6c40.
Gitea main and Ubuntu HEAD matched. The local development commit cab6030
has identical tree 11d054fcf65a17901eae570419e15477de255175 and the same parent.
Use af98a98 as the deployment reference. Ubuntu advanced from 4564885 with
frontend and contract-service stopped. The three unrelated Core changes
remained intact. Core and MongoDB stayed up. Contract service reconnected,
the lifecycle scheduler remained disabled and Vite started.

| Evidence | Result |
| --- | --- |
| Isolated billing and Sigma endpoint suites | 39 passed, including scope, collisions, revisions and credit limits |
| Billing and Contract Detail component suites | 10 passed, including filters, stale facility responses and interrupted saves |
| Static checks | Whitespace passed. TypeScript passed with a command-line ignoreDeprecations override of 5.0 |
| Owner-provided Ubuntu screens | First draft excluded, then verified. Second draft left totals unchanged. Its edit retained the prior due date and the audit showed create, edit and verify |
| Two consecutive service months | Two recurring charges counted once each. Parts and one-time service counted only in the first month. No credits. Net matched both invoice totals combined |

The second invoice recorded an upstream correction before verification.
No separate credit event was evidenced. Both payment states remained unknown.
Live credit, replacement, void and concurrent write paths were not exercised.
No live accounting or contract-rate reconciliation was established. Keep
customer documents, actor identifiers and customer amounts outside Git.

## Operational fallback

If necessary, pause billing entry and stop the frontend and contract service
together. Restore the previous application at 233fcea (same application as
4564885), preserving the local Core changes. Start contract service then
frontend, check startup and reload the browser. The prior application lacks
billing access. Preserve the collection and indexes. Code rollback neither
reverses nor deletes saved invoices. Recheck history after restoring 5B.1.
