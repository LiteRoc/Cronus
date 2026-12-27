# Phase 5B.2c.3c.2a · Financial Foundation and Investigations

**Technical proposal for Jason’s review · December 27, 2026 · source baseline fb6f92c**

[Handoff](Phase-5B2c3c2a-Handoff.md) · [Business decisions](Adjustments-Recoveries.md) · [Release plan](Adjustments-Recoveries-Plan.md)

## First review

Update after the walkthrough. The [release plan](Phase-5B2c3c2a-Release.md) supersedes the proposed combined 2a and 2b rollout below. Production activation remains pending.

Start with a finding that has no known financial direction. Record the original discrepancy, journal activity and source versions. Its explanations can overlap. Promote only distinct, supported portions to preliminary customer or vendor lines. A finding can also end with a documented explanation and no financial case.

**Proposed first slice** — create and reopen a private draft, save a facility-scoped investigation and one finding, attach a source snapshot, append a dated note and review immutable history. Then add multi-source promotion and overlap detection. No real customer data, adjustments to source records, ledger entries, notifications or evidence files in this increment. Initial production eligibility is 2a plus 2b after separate approval.

## Repository evidence

Static inspection only. Local main matches GitHub at the stated baseline. This does not confirm the running Ubuntu version or database topology.

| Source relative to repository | Observation and consequence |
| --- | --- |
| core-service/app.js, src/routers/authRouter.js and src/middleware/financialAccess.js | Core mounts /auth and exposes authenticated GET /auth/financial-access. It reloads the account, compares roles, excludes QA and checks membership for non-admins. A financial grant is still necessary for admins. Assets and work orders are mounted under /assets and /workorders. |
| contract-service/app.js and src/routes/contractRoutes.js | Mounts /contracts and /qa. Contract routes attach a request-local core client. Financial reads require authentication and viewer access. Existing adminMutation also requires admin role and editor access. Keep those rules unchanged. |
| contract-service/src/middleware/{forwardCoreHeaders,currentGrant,tenantScope,financialAccess}.js | The client forwards one selected facility and caller authorization. A grant must match actor and facility. A different facility argument alone cannot change the forwarded header. Protected reads set private, no-store. Do not reuse generic admin/global tenant filters for new finance records. |
| frontend/src/hooks/useFinancialAccess.ts and pages/Contracts/Contracts/ContractDetailPage.tsx | Hook refreshes on focus and every 60 seconds and binds the decision to actor and facility. The contract screen also checks the admin role for edits. Hide stale state on scope changes. Server checks remain decisive. |
| contract-service/src/models/{CustomerBillingDocument,EquipmentBillingSchedule,Contract,CoverageLedger}.js | Billing groups retain document and line IDs, supersession and optimistic versions. Schedules append revisions. Contract version checks cover specific fields. Coverage has its own versioned events. These are separate version domains. |
| contract-service/src/services/{coverageExceptions,coverageDecisions,monthlyReconciliation}.js | Coverage computations include index-derived keys. Decisions carry request IDs, event data and versions. Use rows to locate source facts. Persist their underlying lineage instead of report positions or current filters. |
| core-service/src/models/{Asset,WorkOrder}.js | Facility-bound records have durable IDs and timestamps. Work order contract linkage may be absent. Keep work orders and assets in core. Never link by display number alone. |

## Proposed relationship model

Contract-service would own the new financial records. Core remains authoritative for identity and operational sources. No reciprocal collection writes. Represent a cross-facility investigation as a protected parent with facility-specific findings and child cases. Keep each source portion within a single facility. Cross-site association requires a verified shared scope.

```mermaid
erDiagram
    Investigation ||--o{ Finding : groups
    Investigation ||--o{ Case : groups
    Case ||--|{ CaseLine : contains
    Finding ||--o{ Contribution : explains
    CaseLine ||--|{ Contribution : cites
    SourceSnapshot ||--o{ Contribution : supports
```

A finding can cite snapshots before any contribution exists. Journal entries, draft revisions and audit events reference the authorized subject by type and internal ID. A case may begin manually with a documented provisional source. No approval or settlement follows from promotion.

### Fields and constraints

| Record | Proposed fields | Invariant |
| --- | --- | --- |
| Common | _id, scopeFacilityIds, revision, createdBy, createdAt, updatedAt, schemaVersion | Server assigns IDs, timestamps, scope and actor. Scope derives from verified relationships. Empty scope cannot mean unrestricted. |
| Investigation FI | number, title, description, category, ownerId, priority, reviewFrom, reviewThrough, contractRefs[], status, nextAction, reviewOn | Owner is accountable, never implicitly authorized. Start investigating. No financial balance stored on the parent. |
| Finding FIF | investigationId, number, facilityId, discoveryDate, discoveredBy, sourceKind, direction, estimateCents?, currency, confidence, explanation, calculation, justification, cause, prevention, ownerId, nextReview, state, sourceRefs[], relatedFindingEdges[] | Direction unknown, customer or vendor. Null means unknown, zero means known zero. Explanation, overlap and duplicate edges are non-additive. Prevent cycles in explanatory relationships. |
| Preliminary case CA or VR | investigationId, number, facilityId, contractId?, workOrderId?, counterpartyRef, side, reason, state, ownerId, nextReview, revision | Single side and party. A direct work order or operating expense needs no artificial contract. Preliminary only. |
| Case line | lineId, caseId, sourcePortionId, component, serviceFrom, serviceThrough, amountCents, currency, eligibility, explanation | Positive safe integer USD cents for priced lines. Keep amounts unsigned. Distinguish eligible, unresolved and legitimate expense. No allocation on unpriced lines. |
| Contribution | findingId, findingRevision, lineId, snapshotId, relationship, coveredPortion | Many findings may support one line. The amount belongs only to the case line. Support links do not contribute additional money. |
| Source snapshot | sourceType, service, facilityId, sourceId, childIds, revisionAtRead, effectiveDates, capturedAt, allowedFacts, predecessorId?, evidenceVersionRefs[] | Append on change. Preserve old facts. Store references only for future 2b evidence. No raw response bodies or document bytes. |
| Journal | subject, activityDate, authorId, recordedAt, category, note, correctsId? | Preserve the historical activity date and actual server entry time separately. Append corrections. |
| Private draft | authorId, subject, baseRevision, draftRevision, scope, fields, savedAt, supersedesId? | Explicit owner isolation. Version on autosave. No published effect, no case number and no reserved amount until submitted. |
| Audit and replay | subject, actorId, command, priorRevision, revision, recordedAt, reason, requestId, payloadFingerprint, outcomeRef | Append immutable command history. Recheck access before returning any prior result. Never log a token, full attachment or private draft narrative. |

Use an internal ObjectId for joins. Propose one non-reusable display sequence per type and creation year in the verified organizational namespace, for example FIF-2027-00001. A historical activity date cannot backdate numbering. Allocate atomically with a unique index, allow gaps and never recycle a number. Confirm the namespace and accounting year boundary before implementation. Do not infer an organization from an arbitrary facility header.

### Prevent double counting

- A parent estimate is a review control. Unclassified and unresolved amounts stay visible separately. Only distinct active eligible leaf portions contribute to directional preliminary exposure. Maintain separate customer and vendor columns. Never add a finding, a case header and its lines.
- Preserve the portion identity through promotion. Split a confirmed subset into priced lines and an explicit unpromoted residual. Ambiguous overlaps stay in review. Keep explained differences and unsupported estimates out of confirmed totals. Never change actual revenue or expenses.
- Use an immutable original charge lineage plus facility, side, counterparty, component and service slice. Follow invoice supersession, originalLineId and the original document line. Retain prior IDs and versions. Separate supporting references from consuming source portions.
- For schedules retain revision, equipment, effective interval and component. For contracts retain amendment and vendor-link IDs, applicable term dates and relevant source facts. For coverage retain ledger ID, event request ID when present, issue type, asset and service slice. For derived monthly comparisons retain contributing IDs and revisions. Missing or unstable lineage requires manual review.
- Resolve authorized asset and work order IDs through core with facility and freshness facts. If a source disappears, keep the historical snapshot, mark it unavailable and withhold new promotion. If rights change, restrict the stored snapshot too. No search or timeline bypass.
- Aggregate by the underlying source facts before window filters. A partial overlap proposes only newly eligible months. Never assume straight-line proration when source terms are ambiguous. Concurrent promotions must check shared source capacity, even across different investigations.

## Proposed API and access

Mount a dedicated /financial router in contract-service using the existing request-bound authorization pattern. Do not require an artificial /contracts/:id parent. All paths below are proposals relative to /financial. No endpoints have been added.

| Request | Viewer | Authorized editor | Constraints |
| --- | --- | --- | --- |
| GET /investigations, /findings, /cases, /search | Scoped | Scoped | Filter before counts, paging, suggestions and joined text. Use stable cursors. |
| GET /investigations/:id, /findings/:id, /cases/:id, /subjects/:kind/:id/history | Scoped | Scoped | No private drafts. Deny the whole parent when shared narrative cannot be safely projected. |
| POST /investigations, /investigations/:id/findings | No | Yes | Validate owner and every source. New records only, no backfill. |
| POST /subjects/:kind/:id/revisions, /subjects/:kind/:id/journal | No | Yes | Allowlisted fields and subject types. Require prior version and reason where correcting facts. |
| POST /findings/:id/sources, /findings/:id/resolve | No | Yes | Snapshot source after revalidation. Document explained or legitimate outcome. No write-off authority. |
| POST /promotions/preview, /promotions | No | Yes | Return exact eligible slices and conflicts. Confirm once against fresh revisions. No action on a stale preview. |
| GET /drafts/:id, PUT /drafts/:id, POST /drafts/:id/publish | No | Author only | Fresh grant and linked scope required. Restore the last authorized version. Recheck base before publication. |

**Access decision for review.** Initially reuse the existing admin plus editor condition on mutations. A viewer can read permitted published investigation records. A future non-admin editor path needs explicit business authority and tests. No manager authority derives from this route. No access through an operational role, Accounting title or administrator role alone.

1. Authenticate and validate selected facility. For each additional facility use a fresh request-scoped core call bound to the same principal and that facility. Check actor, facility, role, authorized tenant and required grant. Never mutate shared headers. Deny when complete scope is unavailable. Do not enumerate facilities via client-supplied IDs.
2. Intersect record scope with source permissions. A permitted local child can be reviewed without returning a protected parent label, hidden totals, other facilities or reverse links. If no safe child projection exists, withhold it. New multi-site writes stay off until all represented grants can be checked reliably.
3. Exclude drafts, notes and financial identifiers from operational alerts, URL suggestions, generic exports, browser persistence and logs. Use actor/facility/grant-aware caches and clear on changes. No reminder jobs in 2a.
4. Return 401 for unauthenticated requests, 400 for malformed input, 403 for missing feature authority, uniform 404 for missing or inaccessible objects, 409 for stale or changed requests and 503 for grant-provider failure. Do not reveal inaccessible conflict details.

## Write protocol and indexes

- Require an opaque request ID per command and expected revision for existing subjects. Validate schema, scope and freshness. A replay by the same authorized actor with identical payload returns the saved result. Changed payload under that ID conflicts. Source or subject drift returns an authorized comparison and requires new confirmation.
- Persist revision, event, source reservations and replay receipt atomically. Prefer a single-document conditional append where bounded. Verify transaction capability before cross-document promotion. If unavailable, withhold the command until an atomic alternative is reviewed. A read-then-insert duplicate check alone is insufficient.
- Proposed unique keys cover namespace/type/year/sequence, actor/namespace/requestId, subject/revision and source slice identity. Track priced partial usage against one conditional capacity record per source slice. Separate evidence-only links. Index facility/status/reviewOn/_id, owner/facility, facility/source type/source ID, draft author/subject/revision and subject/recordedAt. Verify index creation explicitly in isolation.
- Keep proposed server capabilities for investigation reads, drafts, case editing, shared edits and promotion disabled by default. No automatic schema change or import. Stop writes first on rollback. Preserve authorized drafts, events and snapshots. Later releases must tolerate unknown record versions by failing closed.

## Isolated acceptance fixtures

These are proposed tests, not executed application results. Use synthetic local-only persistence with fail-closed connection guards. No environment fallback, live API, real evidence or scheduled activity.

| ID | Setup | Expected |
| --- | --- | --- |
| A01 | Parent $1,200, unique explanations $800 and $400, second note describing the same $400 | No $2,800 exposure. Once classified, distinct portions total $1,200. Promote $800 and retain $400 residual. |
| A02 | Single removal leads to a $300 customer line and independent $250 vendor claim | Two cases, two independent totals. No $50 net obligation. |
| A03 | Two findings support the same $500 charge | One active $500 line, two links. Parallel promotions leave one reservation. |
| A04 | $100 per month January–June already linked, April–September proposed | Three overlapping months. Only July–September, $300, newly eligible. Filtering June never changes principal. |
| A05 | Non-contract work order, later assigned to a contract | Same event and source ID. No additional portion. |
| A06 | Prior-year note recorded today and subsequently corrected | Original activity date, distinct recorded time and preserved actor history. |
| A07 | Two tabs edit revision 4, stale tab republishes | One revision 5. Second request conflicts. Restored private draft remains separate. |
| A08 | Repeated request, changed payload and concurrent number requests | Exact replay returns the same ID, changed payload rejected, unique numbers under concurrency. |
| A09 | Source superseded, removed or inaccessible after preview | No stale promotion or leaked identity. Authorized history shows retained prior version. |
| A10 | Scope A only, scope A+B, viewer, ungranted admin, QA, revoked owner, provider unavailable | Verify list, detail, history, search, count, draft recovery and replay independently. No hidden metadata. |
| A11 | Finding explained without a case, unknown amount and zero amount | Preserve distinction. No exposure automatically created. |
| A12 | Compare pre/post billing, monthly reconciliation, profitability and gross lifecycle fixtures | All existing values identical. No financial posting, task, email or external write. |

## Proposed development order

1. Review this record structure, initial mutation authority, scope behavior and source identities with Jason. Reconfirm current Git and runtime facts before implementation. Keep separate assignment work outside the candidate.
2. Capture baseline fixtures and implement isolated types, validation and access tests. Establish capability gates and error contracts before any routes.
3. Implement private drafts, FI, FIF, snapshots and journal with integrated audit and replay. Prove restoration and denial cases.
4. Add overlap previews, many-to-many contributions and provisional CA/VR promotion only after atomicity and scope checks. Prove race behavior and unchanged totals.
5. Build the scoped workspace, finding drawer, timeline, comparison and source navigation. Recheck UI projection after facility or role switches.
6. Run isolated regression and review the evidence. Hand off versioned evidence references to 2b. No production activation before 2a and 2b pass together and the release is approved.

**Deferred decisions** include the protected storage path, scanner and restore workflow, ambiguous intake rights, QuickBooks edition and transaction proof. None is needed to decide whether the first finding is distinct from its explanations.
