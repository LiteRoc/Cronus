# Phase 5B.2a - Verified customer billing reconciliation

December 18, 2026 | Closed | Application commit edcf6e4

The Sigma report now separates verified documents issued in the selected
range from charges allocated by service month. The two views overlap.
Credits follow original charges for service reporting and retain their
issue date for document reporting. Review flags leave observed totals
intact. The report does not change contract prices or operating estimates.

## Release and verification

- Passed 47 backend, 31 frontend and 7 CSV checks. TypeScript passed with
  the existing command-line deprecation override.
- GitHub main and Gitea main reached edcf6e4. Ubuntu received a verified
  incremental Git bundle from af98a98 via offline/main. The detached checkout
  retained three unrelated Core changes. Only the frontend and contract
  service were restarted. Refresh github/main before relying on it locally.
- The owner supplied a live two-month report and matching CSV. Both service
  rows matched verified invoices. The additional charges appeared once.
  Issue and service totals agreed, with no unallocated lines or credits.
  The owner confirmed both document links opened the corresponding records.
- Recalculation reproduced nine amendment balances, eight estimated vendor
  fees, period proration, contribution and margin. The duplicate baseline
  warning and five equipment exceptions remain unresolved. No linked work
  orders in the period does not establish zero service expense.

## Remaining work

[Phase 5B.2b design](../design/Phase-5B2-Customer-Billing-Reconciliation.md)
requires independent evidence of equipment prices, billable periods and
invoice completeness. The live comparison validates observed billing only.
Late credits and duplicate billing scenarios were tested with synthetic
records. Keep customer evidence outside the repository.
