# Phase 5B.2c.3c.2a RC2 | Financial investigations

December 27, 2026. Source checkpoint only. Jason agreed to target standalone investigation intake before protected document storage. Deployment requires separate approval. Keep evidence uploads, management decisions, outreach, posting, settlement and changes to reported totals outside this release.

## Startup configuration

Both Compose profiles default to FINANCIAL_WORKSPACE_MODE=off and VITE_FINANCIAL_WORKSPACE=false. The backend controls authorization independently. Set the Vite value when starting the development server or building a static frontend. Rebuild static assets to change it. Restart the contract service to change its mode.

| Contract mode | Behavior |
| --- | --- |
| off | No financial router. The frontend flag should be false. |
| read-only | Authorized investigation, finding, case, source and journal reads. Writes, promotions and private drafts are unavailable. |
| write | Single-facility editor workflow including private drafts and preliminary promotions. Cross-facility writes stay disabled. |

An unknown mode or invalid enabled-service configuration prevents startup before the scheduler starts. Verify the core endpoint and matching authentication configuration. Do not use test-mode authentication. Write startup checks all nine collections, their declared indexes and a transaction read followed by abort. It never builds indexes. On missing prerequisites keep the service off or read-only and diagnose before retrying. Standalone MongoDB cannot support writes.

For a new database, review the additive collection and index changes before applying them. The workspaceModels helper in contract-service/config/financialStartup.js binds the eight record models plus FinancialSequence. The isolated rehearsal used createCollection and createIndexes on those models. Review existing definitions and duplicates first on any populated database. Never drop or replace existing indexes automatically.

## Before deployment

1. Match the release commit on local main, GitHub and Gitea. Build from a clean checkout. Exclude local assignment edits, temporary servers, synthetic identity selectors and test databases. Record runtime revision, local changes, service images, configuration and prior UI build. Preserve unrelated Ubuntu edits.
2. Verify the intended mode and frontend combination on the actual staging host. Confirm absent routes and hidden navigation when disabled. Repeat the full regression with telemetry disabled.
3. Check MongoDB transaction support and all model indexes including uniqueness before enabling writes. Confirm a consistent backup and restore it to an isolated database. Compare collection counts, identifiers, audit trails and private draft versions. Never test restore against production.
4. Stage matching core, contract and frontend builds against synthetic data. Test normal sign-in as editor, viewer and user without financial access. Check facility switching, direct URLs, private drafts, cross-site denials and revoked source permissions. Verify partial and repeated promotions, case return navigation, journal corrections and unchanged billing, cost and profitability reports. Repeat rollback on the staged topology.

Include the linked operational sources in the restore boundary. The first local rehearsal copied only the nine financial collections and failed full-content comparison because the source contract and billing document were absent. Restoring both dependencies resolved the mismatch. Include the matching core data and identities in a target-host recovery plan. The local rehearsal kept its synthetic core database in place.

## Rollout after approval

After separate approval, drain writes and deploy core, then contract with the router disabled, then the matching frontend. Verify existing operational access. Enable reads first and verify authorized and denied sessions. Enable approved single-facility features and writes last. Verify the editor's real sign-in without changing grants. Check errors, audit continuity and report baselines before releasing intake. Begin with Wayne and then Mary Rutan. Leave document intake for 2b.

## Rollback

Stop for unexpected visibility, missing audit records, duplicate promotions, transaction failures or report drift. Block new financial writes immediately, drain requests and disable the financial router and UI. For a disclosure, restrict reads immediately too. Restore previous frontend, contract and core builds and their configuration. Preserve all collections, indexes, snapshots, drafts, counters, reservations and audit events. Never delete records or roll back unrelated work. Verify disabled endpoints, existing operational access, reconciled counts and unchanged reports. Escalate any data mismatch before reopening. A database restore requires a separate recovery decision.
