# December 24, 2026 - Billing and coverage exceptions

## Release scope

Phase 5B.2c.3b closed with a fast-forward from `dbad1e0` to `cb2cbf0` on
GitHub and Gitea main. Ubuntu already ran the feature tip. The release
changes contract-service and frontend only. See the
[operator guide](../design/Coverage-Resolution.md).

| Commits | Review outcome |
| --- | --- |
| `6bd8898`, `b0fa410`, `9acf63e` | Financials compares service periods and flags gaps, fees, overlap and renewal questions. Review uses the existing administrator and selected-facility rules. Saving rechecks findings, version and request identity before appending evidence. |
| `53ca85f`, `8090b99` | Count each recurring invoice once per allocated month. Separate invoices still warrant review. Look at adjacent months to detect early billing or repeated catch-ups. Only selected months contribute to pending review. |
| `9807c76`, `cb2cbf0` | Preserve an unchanged decision when its schedule gains verification. Preview removal effects against confirmed months. Validate removal signs and membership before application. |

## What the operational review established

Current coverage, scheduled billing and vendor obligations can move on
different dates. A removal at zero annual change can retain previously
confirmed months when the earlier inventory can be reconstructed exactly
and the affected months already exclude the item. Contradictory evidence
still requires review. The preview reports comparability, not a promise
that every amount is correct. Check monthly amounts after application.

The earlier operational comparison retained the confirmed history and
total variance through coverage cleanup. Some service questions require
manual follow-up even when there is no current billing finding. A credit
memo can be disputed or unapplied after a cancellation is documented.
No customer data or accounting exhibits belong in these tests or notes.

## Closeout verification

- Node 24.14.1 on Windows. All 422 contract-service tests passed across
  26 Jest suites with VM modules and serial execution. The integration
  harness guards loopback MongoMemoryServer connections. Runtime downloads
  were disabled and the binary came from the local cache.
- All 616 frontend tests passed across 73 Vitest files with
  `--minWorkers=1 --maxWorkers=4`. An initial maximum-only worker setting
  conflicted with the default minimum before collection.
- Application type checking passed with TypeScript 5.6.3 and
  `--noEmit -p tsconfig.app.json --ignoreDeprecations 5.0`. The checked-in
  6.0 option is incompatible with that compiler. No configuration changed.
  Changed backend JavaScript syntax and Git whitespace checks passed.
- Ubuntu had matching application sources and the expected bind mounts.
  The frontend and coverage component returned HTTP 200. Unauthenticated
  Sigma report and core asset requests returned HTTP 401. These checks
  do not exercise a signed-in session. No live data rerun, migration,
  container restart or scheduler action was needed for closeout.

## Operations

Keep Ubuntu detached. Preserve local edits to `assetsRouter.js` and
`departmentRouter.js` plus untracked `departmentCreation.js`. Compare their
hashes before and after checkout. Keep the ledger and billing revisions
intact on rollback. A pre-feature client cannot display the decision history.
Recheck reconciliation before relying on an older projection.
