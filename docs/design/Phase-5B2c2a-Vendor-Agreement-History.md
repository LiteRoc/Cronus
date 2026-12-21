# Phase 5B.2c.2a — Vendor agreement history

Design approved December 21, 2026. Implementation and deployment are pending.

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

## Before implementation

Define how to preserve existing agreements without inventing historical
rates. Specify backdated correction, overlap and audit rules. Test facility
access and historical report calculations with synthetic records. The
preview simulates interactions only. Automated outreach and vendor invoice
or credit processing remain outside this design.
