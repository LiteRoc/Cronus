# Phase 5B.2c.2a — Vendor agreement history

Design approved December 21, 2026. Deployed December 22, 2026.
[Deployment and verification](../engineering-journal/2026-12-22-Vendor-Agreement-History.md).

## Approved interface

- Agreement history stays within the contract's Vendor agreements tab.
  Selecting a period shows its equipment, coverage, annual cost, monthly
  equivalent, change from the previous period and supporting evidence.
- Record change handles equipment additions, removals and rate changes.
  Collect the effective date, new annual total, reason and evidence.
  Preview changes to equipment, dates and cost before saving. Removing
  equipment may leave a bundled price unchanged.
- Renewal dashboard gets a permanent entry in the main Cronus navigation.
  Show only authorized facilities. Support facility filtering, clickable
  summary counts and navigation to the relevant agreement.

## History and oversight

Preserve earlier periods and record who made each change and when. Keep
administrative edits separate from changes to coverage or pricing. Renew
creates a linked successor. Cancellation ends coverage and retains history.
Vendor changes leave customer billing decisions unchanged.

Calculate estimates using the applicable annual rate for each covered
interval and the existing 365-day convention. Track the 120, 90, 60 and
30-day renewal thresholds. Separate uncertain dates from past end dates.
A past end date calls for review of possible replacement coverage.

## Implemented behavior

The stored agreement supplies the opening terms. No earlier rate is
inferred. Each dated change records a full equipment and price snapshot.
Backdating affects only the interval before the next decision. A correction
on an existing revision date supersedes the earlier entry and retains its
audit trail. The original opening day stays protected. A cancellation
specifies the first uncovered day in the final period.

Same-vendor overlapping terms require distinct equipment or complementary
parts and labor coverage. A full renewal requires a linked, contiguous
successor covering the previous equipment with matching coverage and
verified successor dates. A past end date alone cannot establish a gap.

Review impact is read-only. Saving requires a matching preview and writes
the revision and audit entry together. Automated outreach and vendor
invoice or credit processing remain outside this design.
