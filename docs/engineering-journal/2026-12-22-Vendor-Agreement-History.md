# Phase 5B.2c.2a vendor agreement history deployment

December 22, 2026. Deployment review closed. Financial date correction open.

## Release

Operator logs and confirmation established that GitHub main, Gitea main
and the detached Ubuntu checkout reached
`7c9d9ccbc303b9d1589271a7f8a72fbc4493bc37` from `f981257`. The release
includes the design checkpoint `053041e`. Local implementation commit
`218c2ea` and the deployed commit have identical Git trees.

The operator stopped the frontend and contract service, preserved three
local core-service changes, switched revisions and started the contract
service before the frontend. Core and MongoDB stayed up. The logs showed
four running containers, MongoDB connected, contract service on 5001,
Vite ready on 5173 and lifecycle automation disabled. The Browserslist
warning did not block startup.

## Verification and limits

Pre-release verification passed 158 backend tests, 28 native tests and
76 frontend tests, plus TypeScript and whitespace checks.

- Live screenshots showed the facility filter, nine agreements in the
  120-day view, two past end dates, four due soon and three active.
  No renewals, cancellations or date verification flags appeared.
  A smaller successor equipment list does not prove full renewal.
- History displayed the opening term, coverage, equipment, annual cost,
  monthly equivalent and no reconstructed revisions.
- Removing one asset in a draft preserved the bundled price and estimate.
  A second draft reduced the annual rate by a hypothetical $12,000.
  The preview showed a $1,000 monthly reduction and preserved earlier terms.
  The operator reported no save. Persistence and competing saves were
  tested with synthetic records only. No live cancellation or renewal
  was exercised during this review.

The preview arithmetic matched the implemented 180-day interval. The
approved rule requires 181 days for January through June 2027 inclusive.
This affects the estimate and final-month eligibility. It does not
establish a charge, credit or vendor obligation. Follow the
[date consistency review](../design/Phase-5B2c2b-Contract-Date-Consistency.md)
before relying on final-period totals.
