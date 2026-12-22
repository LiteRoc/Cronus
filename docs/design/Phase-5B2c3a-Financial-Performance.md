# Phase 5B.2c.3a — Financial performance

Approved December 22, 2026. Read-only addition above the existing as-of
view on Financials. Reconciliation retains the internal report and CSV.

[Deployment closed December 22, 2026](../engineering-journal/2026-12-22-Financial-Performance.md).
The display correction in 5B.2c.3a.1 preserved the calculations.

## Operating questions

What did we bill for recurring service? How does that compare with the
equipment schedule and the contract value? What remains after estimated
recurring vendor fees? These are three alternative views of the same
period. Adding them together would count the same business multiple times.

Use the scoped Sigma report for full UTC service months. Default to verified
net recurring billing including recurring adjustments and credits. Show
additional charges and nonrecurring credits separately. Keep the equipment
subtotal provisional until confirmed. Never promote preliminary differences
to confirmed variances. Missing months must not produce partial totals
presented as complete. Preserve confirmed zero billing. Convert dollar
estimates to cents once and leave margins blank for nonpositive bases.

Contribution here subtracts only estimated recurring fees. Show work-order
cost evidence separately. The existing operating estimate also subtracts
direct maintenance when available. Neither measure establishes actual profit,
collections or a margin after overhead.

## Lessons from coverage reconstruction

A customer billing cutoff, a vendor cancellation and a credited service
period can all differ. A rate can change without any equipment change.
Use the dated vendor estimate with its established 365-day convention,
never today's price applied retroactively. Preserve provisional dates and
follow-ups outside the dashboard. An invoice omission alone cannot prove
termination. Never subtract a credit again from an already reduced estimate.

Surface report-backed issues only. Future work includes linked customer
and vendor reviews with independently approved terms, invoice and credit
tracking, supported unit pricing and full internal cost attribution.
Keep private evidence and financial workpapers outside this repository.
