# Phase 5B.2 - Customer billing reconciliation

Design proposal for review, December 17, 2026. The six billing rules below are approved for the pilot.
Phase 5B.2a deployed December 18, 2026. [Billing history baseline](../engineering-journal/2026-12-17-Customer-Billing-History.md)

## What a reviewer should learn

For a selected facility, customer contract and period, show what Cronus can
substantiate about monthly recurring charges, what the customer was billed
and which differences need evidence. Open a month to trace its documents,
credit targets, service dates and rate sources. Keep the existing operating
estimate, work orders, coverage, contract rates and payments unchanged.

### Proposed report layout

Place Customer billing reconciliation below the Phase 5A rate review in the
Sigma internal contract report. Label the selected inclusive UTC range and
generation time. Use two distinct views of the same documents.

1. **Issued in range** reproduces Customer billing with all statuses visible
   and identical issue-date filters. Show recurring, additional, credits and
   net. Include a link to the contract billing history.
2. **Service months** compares recurring amounts by service date. Show all
   eligible months, including gaps. Identify credits issued later and
   documents issued outside the selected window. Show unallocated lines
   separately with reasons. Never add the totals of the two views together.

Synthetic example in USD. The schedule and invoice history are confirmed
for the first two months. A February credit corrects January service.

| Service month | Expected | Recurring before credits | Recurring credits | Net recurring | Variance | Review |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| January | 100.00 | 100.00 | -10.00 | 90.00 | -10.00 | Trace February memo |
| February | 100.00 | 100.00 | 0.00 | 100.00 | 0.00 | Matched |
| March | 100.00 | Pending | - | - | - | No verified record |

The first two comparable months total 200.00 expected and 190.00 billed.
Label -10.00 as a **partial variance, 2 of 3 months**. Full-period variance
is unavailable. A January-only issue-date report still shows 100.00.
If January also has 25.00 in parts, its issued net becomes 125.00 and the
January recurring variance stays -10.00.

## Calculation design

### Expected billing

For equipment-based agreements, reconstruct each full month from the approved
annual customer price of each billable item. Count the opening equipment
schedule once. Apply supported additions, removals and price changes on
their customer billing effective dates. A replacement price ends the prior
price for that item. Preserve prior periods. Never add a cumulative contract
base to the same underlying inventory.

Each item needs a facility, contract, stable equipment identity, annual
customer price in cents, billing start and inclusive end (or confirmed open
term), and evidence reference. Keep retirement, customer service coverage
and vendor dates separate. Do not infer a billing cutoff from those dates.
Treat conflicting identities, duplicate charges, missing prices and uncertain
boundaries as exceptions. A confirmed zero is distinct from an unknown price.

### Month-end billing and equipment changes

Sigma bills at the end of each month for that month's service. Management
selects the first billable month for each addition and the first excluded
month for each removal. Show the last included month alongside the cutoff.
Keep the decision date, reason, decision maker and evidence separate from
the effective month and actual invoice. Preserve corrections. An unknown
decision stays unresolved. A partial charge requires review. A mid-month
equipment event alone does not require proration.

Illustrative acceptance cases, independent of any historical customer dates

| Event | Customer billing decision | Expected result |
| --- | --- | --- |
| CT retired November 15 | October last included, November first excluded | October includes the CT. The November 30 invoice excludes it for all of November. Vendor coverage ends November 15. |
| Ultrasound coverage begins November 15 at $12,000 annually | Management selects December 1 | No November charge. Include $1,000 for December on the December 31 invoice. No automatic next-month rule. |

### Vendor removal on retirement or replacement

Under the negotiated drop provision described by management, vendor coverage
for the outgoing unit ends when it is removed from service due to retirement
or replacement. Record the expected drop date from the removal event. Track
vendor confirmation separately. The incoming unit needs its own billing
decision. Never infer historical removal dates from monthly invoice omissions.

Flag vendor coverage or charges for service after the expected drop date for
review. A later invoice for earlier service alone is not an exception.
Vendor coverage through November 15 is consistent with excluding the CT from
the full November customer bill. Do not assume a refund amount or trigger
automatic contract changes, credits or vendor notifications.

### Asset intake and technician warning

Confirmed requirement, December 17. Register equipment in Cronus when it
enters service, including equipment under warranty. Record the documented
warranty period on the asset. Opening an asset under warranty must show a
prominent warning at the top before a technician begins disassembly,
orders parts or performs a repair. Inventory entry alone does not establish
CAM membership, a zero-dollar contract line or a billing start.

Current gap: the Core Asset model has serviceStartDate but no dedicated
warranty period. Work-order vendor service can describe warranty work.
That classification does not establish asset coverage.

Proposed behavior for review

- Let staff register the asset immediately and enter or update warranty
  start and inclusive end dates independently of the service start. Record
  provider, service contact, coverage limitations and evidence when known.
  Preserve unknown coverage separately from confirmed absence of warranty.
- In EditAssetPage, place a persistent, high-contrast banner directly
  below the title, before form fields and work orders. Include text and
  an icon, visible in read-only mode. Use the saved asset in the current
  facility. Do not carry a prior asset's warning across navigation.
- Suggested copy: **Under warranty through [date].** Check coverage with
  [provider] before opening the unit, ordering parts or starting repairs.
  Show a contact and a link to terms when available. Never imply every
  component or repair is covered.
- Compare inclusive calendar dates in the facility's local time. Test
  first day, last day, next day, future coverage, missing dates and failed
  loads. Missing evidence must not imply expiry. For a newly registered
  asset awaiting dates, show **Warranty unconfirmed**.

### Warranty acknowledgment

Approved (Option B). For equipment under warranty, require the technician
to acknowledge the warning before starting repairs or ordering parts.
Acknowledgment alone is sufficient. Do not prompt for a reason, explanation
or management approval. Record the acknowledgment in work-order history.
This records that the technician saw the warning. It does not establish
coverage or manufacturer authorization. No automatic dispatch or billing changes.

Proposed implementation, separate from read-only reconciliation

- Show the warning on direct work-order access. Allow viewing, intake and
  contact with the warranty provider without acknowledgment. Before a
  repair or parts order, offer **Review warranty** and **Acknowledge and
  continue**. Canceling or failing to save leaves the action pending.
- Record the authenticated technician, server timestamp, facility, work
  order, asset, action and warranty details shown. Reuse acknowledgment
  only for that technician, work order, asset and unchanged warranty.
  Require another acknowledgment after reassignment to a different
  technician or a material coverage change. Preserve prior events.
- Check protected actions on the server as well as in the UI. Test direct
  access, cancellation, save failures, stale coverage and user changes.
- Confirm where repair and ordering decisions occur before implementing.
  An In Progress status can include work unrelated to repair. Recording
  parts used cannot prevent an earlier external purchase. If orders occur
  outside Cronus, provide the check before the technician leaves Cronus
  and document the limit on enforcement.

### Equipment replacements under warranty

End the outgoing unit's recurring charge at its confirmed billing cutoff.
Preserve its history and identify the replacement separately. Exclude the
replacement from recurring CAM charges throughout manufacturer warranty.
Use the replacement's own approved price after warranty. Never carry the
old price forward or assume a standard warranty length.

Proposed reconciliation checks

- If the old unit was last billed in October and its replacement is under
  warranty November 1 through October 31 of the following year, neither
  unit contributes a recurring charge during those twelve months. The next
  November is the first full billable month at the approved replacement rate.
- If warranty covers through November 15, November 16 is the first uncovered
  day. Flag the remainder of November for review. Do not assume a full charge,
  a prorated amount or a December deferral.
- If warranty dates or the post-warranty price lack support, flag the affected
  comparison as unresolved. Flag unexpected charges during warranty and
  missing verified charges after billing becomes due. Do not alter invoices.

### Monthly calculation

For each complete month, sum applicable annual customer prices in integer
cents, divide the combined total by 12 and round once to the nearest cent.
Sum the resulting monthly charges for multi-month comparisons. Partial
months remain in review. Several annual totals can yield the same monthly
charge, so annualized invoices serve only as cross-checks.

Acceptance examples for a full month

- Three items at $10,000 annually each must produce $2,500.00.
- Two items at $100 annually each must produce $16.67.
- Reject per-item rounding results of $2,499.99 and $16.66 respectively.

For a $12,000 annual item added on April 1 and billed through June 30, the
monthly increment is $1,000 in April, May and June only. A July invoice for
June vendor service has no effect on that calculation.

The 365-day operating estimate stays separate. Verified invoices corroborate
actual charges only. Require a documented item-level reconstruction before
publishing a contractual total. Show a supported subtotal and exceptions
when incomplete. The source mapping and evidence of invoice completeness
remain open. Phase 5B.2b.1 covers the contract-owned model and calculation only.

### Actual billing and attribution

- Read the current verified versions only. Show draft-only months as pending.
  Exclude voided and superseded versions. Report generation uses current
  knowledge, including later corrections. Historical as-of replay is deferred.
- For each invoice line prefer the complete line service interval, then the
  complete document interval. Unknown dates stay unallocated. Never substitute
  an issue date. Preserve exact dates for leap years and contract boundaries.
- Compare full calendar months only. Flag partial report windows, partial
  contract months, mid-month price changes and multi-month lines. Show known
  amounts once in detail. Do not split or round them across months without
  an approved rule. An undated recurring line makes potentially affected
  results provisional until resolved.
- Include recurring and signed recurring adjustments. Group parts, service,
  projects, pass-through and other separately. Preserve the 5B.1 additional
  bucket for issue-date parity, but flag unclassified amounts for review
  before concluding that recurring billing is complete.
- Resolve a credit by its original line within the same group. Its sign is
  already negative. Use the original classification and service month.
  Apply each memo line once. Flag conflicting dates or missing links and
  withhold affected comparisons. Credits on additional charges cannot reduce
  recurring billing. An upstream corrected invoice without a memo requires
  no invented credit.
- Show overlapping recurring charges with document references as possible
  duplicates. Keep both in actuals until reviewed. Multiple lines may be
  legitimate. A missing verified invoice indicates a gap in Cronus.
  Treat it as zero only with independent evidence of complete history and
  no billing. Until that evidence exists, withhold the comparison.
- Restrict expected months to the contract term. Surface out-of-term charges
  separately. Billing cannot establish asset membership or service liability.

### Arithmetic and confidence

Use signed integer cents and validate safe totals. Net issued equals recurring
plus additional plus signed credits. Net recurring equals recurring charges
plus signed adjustments plus recurring credits. Monthly variance equals net
recurring minus expected. Positive means above schedule. Negative means
below. Neither result alone establishes a billing error.

Show observed amounts even when incomplete. Flag incomplete manual history.
Publish a confirmed variance only when the expected basis, actual completeness
and allocation are established and duplicate questions resolved. Otherwise
show the blocking reasons. Sum comparable months only and display the count
and excluded months. No comparable months means unavailable. A fully credited
verified charge may legitimately net to zero.

## Proposed implementation boundaries

Extend the existing admin-only report in contract-service. Preserve exact
facility and customer contract checks in sigmaReportController. Read scoped
billing groups once, projecting only fields needed for comparison. Do not
filter solely by issue date. An earlier invoice or later credit can change
a service month. Avoid exposing notes, audit actors, internal keys and
unrelated customer data. No writes, index creation, imports or scheduled jobs.

Add a pure reconciliation function alongside sigmaReportService. Pass the
report period, contract term, Phase 5A warnings, schedule evidence and
billing groups. Return an additive billingReconciliation section with
generatedAt, issued, months, unallocated, exceptions and comparableTotals.
Each month carries nullable amounts, reason codes, supporting document
numbers and comparison status. Distinguish no records from a failed read.
On billing read failure return an unavailable section while preserving the
existing report. Authorization failures still reject the whole request.

Render the returned values in SigmaContractReport and export the same
snapshot through sigmaReportCsv. Include date basis, generation time,
signed amounts, incomplete counts and reason codes. Preserve CSV escaping
and spreadsheet formula safety. Do not recalculate in the browser.
An older response without the section must not display fabricated zeros.

## Delivery and acceptance

| Proposed slice | Acceptance evidence |
| --- | --- |
| 5B.2a - Observed billing | Synthetic endpoint and pure-function tests prove scope isolation, issue-date parity, monthly gaps, date overrides, draft exclusion, signed adjustments and out-of-range credits. No writes. |
| 5B.2b - Expected and variance | Test equipment additions, price changes, removals, rounding, exact, above and below schedule, missing evidence, overlapping rates, duplicate baseline, partial periods, leap day, zero net, multiple credits, replacements and incomplete history. |
| 5B.2c - Dashboard and CSV | Compare every displayed amount and exception with the same CSV snapshot. Test unavailable billing, stale facility changes and older responses. Existing estimates and accounting availability remain identical. |

For owner validation, compare two adjacent verified months with the billing
panel. Confirm that a one-time charge appears once, an edited draft is
excluded and no credit is inferred from a note. Check each month separately
and together. Use synthetic data for destructive and exceptional paths.
Rollback removes the optional report section without changing stored billing.

## Decision record - December 17, 2026

1. **Approved - equipment-based pricing (Option A).** Each item's approved
   annual customer charge enters the full-month calculation. Method A is
   approved. Sum annual prices first, divide by 12 and round once per month.
   Confirm applicability before extending to other agreements.
2. **Approved - partial periods.** Keep partial periods in review until a
   documented allocation rule exists.
3. **Approved - late credits.** Attribute credits to the original service
   month for reconciliation and the memo issue month for issued totals.
4. **Approved - equipment removals (Option D).** Management determines the
   customer billing cutoff case by case. A whole-month exclusion can include
   the month of removal. There is no universal automatic cutoff.
5. **Approved - equipment additions (Option D).** Management selects the
   first billable period case by case. Bill at month end for that month.
6. **Approved - equipment replacements (Option A).** Remove the outgoing
   equipment from billing. Start recurring CAM billing for the replacement
   when its manufacturer warranty ends, subject to partial-period review.

## December 18, 2026 - Equipment billing ownership (Option C)

The customer contract owns equipment billing history. Authorized staff manage
prices and billing decisions in the contract's Equipment Billing tab. The asset
page will offer authorized users a read-only view of the same history and a
link to the contract. Keep pricing out of technician warranty notices. Never
copy customer prices into asset records.

1. 5B.2b.1 introduces the contract-service pricing history model and a pure
   monthly calculator with synthetic tests. Keep revisions and their approval
   evidence. Require explicit schedule completeness for each month. Distinguish
   an approved zero or exclusion from missing information. Never import a
   default zero delta as a price. Do not alter the contract value engine.
2. 5B.2b.2 resolves duplicated opening inventory through a separate administrator
   review. Equipment management shipped in 5B.2b.1. The approved exception to
   the original valuation design applies only after a documented correction.
   The signed opening addition becomes the base and is omitted from subsequent
   financial additions. Its equipment and amendment history remain available.
   See [approval conditions and consequences](../engineering-journal/2026-12-20-Opening-Inventory.md).
3. 5B.2b.3 identifies equipment added after the service month. Keep it
   searchable as "Not yet covered" and omit it from required decisions.
   Preserve earlier decisions and require review for ambiguous cases.
   See the [eligibility rules](../engineering-journal/2026-12-21-Historical-Eligibility.md).
   Live reconstruction and confirmation remain separate operator actions.
4. 5B.2c starts with the [approved read-only dashboard design](Phase-5B2c1-Monthly-Reconciliation.md).
   The proposed sequence moves new export fields to 5B.2c.3. An aggregate recurring
   invoice supports a monthly comparison. Identifying a specific omitted
   asset requires itemized evidence. Warranty alerts follow separately.
