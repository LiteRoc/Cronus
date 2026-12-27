# Phase 5B.2c.3c.2a RC1 | Financial investigations

December 27, 2026. Source checkpoint only. Jason agreed to target standalone investigation intake before protected document storage. Deployment requires separate approval. Keep evidence uploads, management decisions, outreach, posting, settlement and changes to reported totals outside this release.

## Before deployment

1. Match the release commit on local main, GitHub and Gitea. Build from a clean checkout. Exclude local assignment edits, temporary servers, synthetic identity selectors and test databases. Record runtime revision, local changes, service images, configuration and prior UI build. Preserve unrelated Ubuntu edits.
2. Resolve startup activation in a reviewed follow-up. The contract app accepts financial options but normal startup supplies none. Keep reads, writes, drafts, journal, cases and promotions off by default. Leave shared writes disabled. Verify the intended combinations with the frontend build flag VITE_FINANCIAL_WORKSPACE. Confirm absent routes and hidden navigation when disabled. Align TypeScript configuration with the installed compiler and repeat the regression in an environment with telemetry disabled.
3. Check MongoDB transaction support and all model indexes including uniqueness before enabling writes. Confirm a consistent backup and restore it to an isolated database. Compare collection counts, identifiers, audit trails and private draft versions. Never test restore against production.
4. Stage matching core, contract and frontend builds against synthetic data. Test normal sign-in as editor, viewer and user without financial access. Check facility switching, direct URLs, private drafts, cross-site denials and revoked source permissions. Verify partial and repeated promotions, case return navigation, journal corrections and unchanged billing, cost and profitability reports. Repeat rollback on the staged topology.

## Approved rollout

After separate approval, drain writes and deploy core, then contract with the router disabled, then the matching frontend. Verify existing operational access. Enable reads first and verify authorized and denied sessions. Enable approved single-facility features and writes last. Verify the editor's real sign-in without changing grants. Check errors, audit continuity and report baselines before releasing intake. Begin with Wayne and then Mary Rutan. Leave document intake for 2b.

## Rollback

Stop for unexpected visibility, missing audit records, duplicate promotions, transaction failures or report drift. Block new financial writes immediately, drain requests and disable the financial router and UI. For a disclosure, restrict reads immediately too. Restore previous frontend, contract and core builds and their configuration. Preserve all collections, indexes, snapshots, drafts, counters, reservations and audit events. Never delete records or roll back unrelated work. Verify disabled endpoints, existing operational access, reconciled counts and unchanged reports. Escalate any data mismatch before reopening. A database restore requires a separate recovery decision.
