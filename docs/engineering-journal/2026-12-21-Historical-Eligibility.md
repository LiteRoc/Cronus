# Historical billing eligibility | December 21, 2026

## Phase 5B.2b.2 closeout

The operator verified both remotes and deployed 629a2d7. The approval
screen showed the corrected opening base with the applied ledger intact.
Later reconstruction included an ultrasound addition, deferred first
billing months and corrected equipment cutoffs. A customer invoice can
contain nonrecurring work. Compare recurring charges separately and
keep unrelated services and consumables outside CAM reconciliation.
Management still needs to review the private reconciliation.

## Phase 5B.2b.3

The old confirmation rule required a decision for every asset on the
combined inventory, including assets added years after the service month.
A fictitious exclusion would misrepresent the billing history.

For each asset ID, use the earliest applied itemized event when it is
an unambiguous addition within the contract. Earlier calendar months
show "Not yet covered" and the effective date. Require a decision in the
addition month even for a mid-month start. Never infer a price, proration,
removal cutoff or gap between coverage periods. Keep undated, conflicting,
financially excluded and unsupported histories in review. Preserve earlier
decisions. Shared serials cannot establish identity.

The service computes eligibility for reads and writes. Reject pre-coverage
decisions and confirmation with no eligible assets. Keep the inventory key
stable across service months and include eligibility in the request token.
No automatic decisions, schema migrations or changes to current membership.

## Verification

74 targeted backend tests and 20 frontend tests passed. The endpoint suite
used isolated MongoMemoryServer and mocked asset lookups. Type checking
passed with the existing --ignoreDeprecations 5.0 override.

For visual review, use a synthetic January asset and a March 15 addition.
Check February with one decision, filter for the later asset, then switch to
March and verify that the second decision becomes required. No pilot changes
or deployment in this step.

Offline Chrome walkthrough passed at 1360 and 390 CSS pixels with synthetic
data and mocked requests. February allowed the confirmation dialog with
one eligible asset. March required the new asset and blocked backdating
into February. Both filters worked. The phone table scrolls horizontally.
The walkthrough did not submit a confirmation or connect to live services.
Jason approved the interface on December 21, 2026.

## Deployment and live validation

Operator output showed GitHub main, Gitea main and detached Ubuntu HEAD at
`c0fdbe6`. The three existing local core-service changes remained in place.
The frontend and contract service restarted successfully. Core and MongoDB
stayed up and the contract lifecycle scheduler remained disabled.

Nine operator screenshots across three calendar years matched all expected
decision counts and pre-release schedule subtotals. Each month showed 100%
of eligible decisions recorded and zero awaiting review. The sample covered
deferred billing, new additions, exclusions and a month with a verified invoice.
No monthly confirmation was submitted during validation. These checks do not
establish invoice completeness, equipment identity or customer authorization.
The private reconciliation and any adjustments remain under management review.
