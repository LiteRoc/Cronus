# Resume Phase 5B.2c.3c.2a RC2 - Financial Foundation and Investigations

**December 28, 2026 | HOLD deployment and activation.** Begin with a read-only readiness review. Jason approved the infrastructure transition and standalone 2a scope. Neither grants permission to deploy, provision indexes, change topology, accounts or grants, or enter live cases.

## Read first

- [AGENTS.md](../../AGENTS.md), [Current Context](../ai-memory/Current%20Context.md), [Open Threads](../ai-memory/Open%20Threads.md), [transition journal](../engineering-journal/2026-12-28-FourStones-Transition.md) and [release and rollback plan](Phase-5B2c3c2a-Release.md).
- Local evidence outside Git at `C:/Users/jason/Documents/ChatGPT/Cronus/outputs/phase2a-rc2/Deployment-Recommendation.md` and sibling `logs2/`. Use the report for original hashes, test boundaries and staging details.
- Request the latest FS-2, FS-3 and FS-7 evidence from [FourStones](https://chatgpt.com/g/g-p-6b32a7a1d7d881918b9a79e7d141c482/project). Its private Gitea project is `LiteRoc/FourStones-Infrastructure`. Check what has actually been completed. The hardware upgrades and full infrastructure roadmap are separate work.

## Re-establish the baseline

1. Check PowerShell, working directory, SSH availability and Git status in `C:/Users/jason/Documents/ChatGPT/Cronus/repository`. Compare both remote main tips and local history to the exact tested candidate `0236543a8aa34e91eaf7efe6056e38b6be9c4d23`. Distinguish later documentation commits from runtime changes. Revalidate any changed candidate. Preserve the pre-existing 13 local entries including assignment work and the untracked access review. No reset, clean or broad staging.
2. Last reported live bind mount was `/home/thecapt/apps/cronus-main` at `07d8c3618c01eb7b72e2049d8fb9d723fda9eaac`. The adjacent `/home/thecapt/apps/cronus` was a different checkout. Recheck active mounts, images, revisions, prior UI and sanitized configuration. Compare the report hashes for tracked `core-service/src/routers/assetsRouter.js`, `core-service/src/routers/departmentRouter.js` and untracked `core-service/src/services/departmentCreation.js`. Preserve all three and reconcile drift before proposing rollout.
3. Isolated Ubuntu regression passed 3,146 tests. Keep staging helpers, synthetic selectors, copied dependencies and test data out of the release. Build only from a clean reviewed revision with locked dependencies.

## Evidence to bring back to Jason

| Owner | Required evidence |
| --- | --- |
| FourStones FS-2/3 | Independent recovery from each protected key copy. Step 1B.5 requires a consistent encrypted production capture, verified independent copies and service recovery. Step 1B.6 requires an isolated restore with outbound integrations disabled. Compare records, indexes, linked contract and billing sources, core identities, grants, application changes and configuration. Preserve baseline defects. |
| FourStones FS-7 and Cronus | Recheck database reachability and authentication. Standalone MongoDB 8.2.6 at last review blocked transactional writes. Separately review any conversion and additive provisioning. Verify all nine model collections, declared indexes including uniqueness and transaction startup probe on the intended topology. Preserve existing data and indexes. |
| Cronus | Exercise actual browser sign-in against isolated staging with fictional Wayne and Mary Rutan data. Check editor, viewer and no-grant access, facility changes, direct links, revoked source permissions, case-line return navigation, private drafts, journal corrections, promotion replay and audit continuity. Compare billing, cost and profitability before and after. Rehearse rollback on the intended topology. |

Return a dated pass, fail or unknown for each gate with evidence and outstanding risks. If production information is unreachable, state the gap. Do not infer readiness from previous sessions.

## Only after separate approvals

Review recoverable prior builds and configuration before deployment. Deploy core, contract with `FINANCIAL_WORKSPACE_MODE=off`, then matching frontend built with `VITE_FINANCIAL_WORKSPACE=false`. Verify existing access and reports. Review read-only activation first. Rebuild static UI when changing its flag. Single-facility writes require recovery, transaction, index and browser acceptance plus explicit approval. Confirm live editor access without grant changes. Start Wayne, then Mary Rutan. Keep cross-facility writes, evidence uploads (2b), decisions, outreach, posting, settlement and changes to reported totals out of 2a.

For exposure, stop reads immediately. For exposure, missing audit history, duplicate promotion, transaction failure or report drift, block financial writes, drain requests and disable the router and UI. Restore prior builds and configuration while preserving unrelated edits and every financial record, counter and audit event. Verify access and report baselines. Database restoration requires its own decision.
