# Phase 5B.2b.1 - Contract detail and equipment billing

December 18, 2026

## Scope

The signed-in workspace shares a header and responsive navigation. Contract Detail
organizes existing workflows into nine tabs. Overview links summary cards to their
detail views. Equipment billing tracks monthly decisions, progress and remaining
review flags. The timeline distinguishes effective periods from recording times
and retains superseded decisions. An effective exclusion resolves the cutoff
prompt while independent identity flags remain visible.

## Billing rules

The contract owns the schedule. The facility-scoped admin endpoint checks equipment
membership and revision tokens. Each decision records a reason and evidence.
Backdated changes stop at the next decision. Current asset status alone cannot
establish historical billing. Decisions leave invoices, vendor obligations and
the operating estimate unchanged.

Sum billable annual prices in cents before dividing by twelve and rounding.
Individual monthly estimates are informational. An incomplete subtotal can be
zero even while expected billing remains pending. Review opening inventory,
equipment identity, schedule completeness and invoice evidence before using
variance. Recording warranty coverage here does not implement technician alerts.

## Verification and release

- 93 backend tests passed across six suites using isolated test infrastructure.
- 64 frontend tests passed across nine suites. The application TypeScript check passed.
- Offline review covered a backdated billable month followed by an existing
  exclusion. The rebuilt walkthrough passed a DOM interaction check and visual review.
- Deployment remains pending. Verify the release hash on both remotes and Ubuntu.
  Preserve local core-service edits. Restart only contract-service and frontend.
  Check navigation, month switching, links and report totals without inserting demo data.
- Previous Ubuntu deployment was edcf6e4. A source rollback should preserve any
  schedule records created after release. No database migration is planned.
