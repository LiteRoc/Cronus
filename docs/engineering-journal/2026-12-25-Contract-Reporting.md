# Contract reporting | December 25, 2026

## Date selection

Core accepts reportingDate for work order reporting. Use requestDate when present, otherwise completionDate. Exclude orders without either date. A request outside the window stays outside even if completion falls inside. The dashboard and CSV explain the date rule. Stored dates remain unchanged.

## Cost attribution

Customer profitability and reconciliation share a contract lookup. Compare the same facility, contract and period. Year-to-date profitability respects the contract term and includes the selected UTC day. The service rejects duplicate, archived, out-of-window or incorrectly scoped rows.

Vendor cost breakdowns use linked orders and coverage on each reporting date. Overlapping vendor agreements count an order once in customer totals. Current equipment counts and recurring payout proration retain their separate roles. No billing changes, automatic linking or data migration are included.

## Verification

The deployed views agreed on work order count and known costs over the same year-to-date window. Review incomplete costs before relying on margin.

The isolated release passed 1,954 core Jest tests, 45 core native tests, 426 contract Jest tests, 36 contract native tests and 617 frontend tests. The frontend type check used the installed TypeScript 5.6 compiler with --ignoreDeprecations 5.0 for compatibility. Project configuration was unchanged.

## Rollback

Revert this reporting commit on a clean branch and verify the inverse diff against parent 2cfe252. Deploy only the affected application paths, preserving unrelated server edits. Restore the frontend and contract service before removing core support for reportingDate. Restart affected services and check both reports against the previous baseline. No database rollback is required for this release.
