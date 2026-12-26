# Financial Access Control

December 26, 2026 · Phase 5B.2c.3c.1 closed · Application release `07d8c3618c01eb7b72e2049d8fb9d723fda9eaac`

## Why the phase was split

People who maintain equipment need to know who is responsible for service. The same records can contain prices, costs, invoice references and private attachments. Before adding financial cases, Cronus needed a permission independent of operational administration and consistent across both services and the frontend.

## What shipped

Core resolves an optional financial grant against the current account and facility. Missing grants confer no financial access. Contract-service checks the returned actor and facility before serving protected requests. Financial writes require editor access and existing business authority. Operational views retain coverage and provider information. QA uses separate projections. The frontend refreshes grants on focus and periodically and replaces scoped caches when identity, facility or permission changes.

Mixed operational responses remove recognized financial fields and sensitive narratives. Whole files that cannot be safely filtered are restricted. Pattern matching cannot establish that arbitrary free text is safe. Review new fields, exports and attachments as they are introduced. Historical records were preserved.

The pre-release review reproduced HTTP 403 on a technician's location-only edit. The form resubmitted the entire projected asset, including attributes that could overwrite hidden import history. The corrected form submits changed fields, preserves schedule siblings, makes custom attributes read-only for non-editors and clears stale drafts. Server restrictions stayed in place.

## Verification

| Check | Evidence |
| --- | --- |
| Isolated RC1 regression | 1,971 core Jest, 431 contract Jest, 52 native and CSV, 625 frontend. All 3,079 passed. TypeScript and patch replay passed. |
| Combined staging | 73 checks passed including 24 browser checks across seven synthetic sign-ins. The expanded 53 service checks overlap that run. |
| Operational continuity | A browser location edit persisted. An editor reread confirmed protected values survived. Labor, parts, vendor service, completion and department creation and reuse passed. |
| Authorization | Viewer writes were denied. Revocation took effect in the session. Missing or mismatched facility context and unavailable core denied protected reads. |
| Recovery | 17 checks passed after restoring 65 changed paths and removing ten candidate-only files. All 744 baseline files matched. Synthetic business records and grants survived. |

An initial harness run used the contract service's fixed test identity. It was discarded. The counted runs used normal authentication with isolated synthetic persistence. This difference matters when testing real service-to-service grant decisions.

## Deployment and live confirmation

GitHub, Gitea and the detached Ubuntu checkout reached the application release from `1e6ed4d`. The reviewed 75 paths excluded assignment-engine changes. A verified incremental bundle allowed publication through Ubuntu after the Windows credential helper failed. No credential or network configuration changed.

The three bind-mounted applications stopped before source changes. Two checks verified the application ports were closed. MongoDB stayed running. The private recovery archive was verified on extraction. All 77 combined file checksums passed, including the existing Ubuntu asset and department changes. Default denial was verified before provisioning. No operational role or facility membership changed.

Core, contract-service and frontend restarted in order. Original container identities were retained. Both database connections and one core scheduler registration were observed. Unauthenticated protected requests returned 401. All 56 account and facility permission decisions matched the intended grants. The CRM filter recognized five of six existing records without rewriting them.

Jason confirmed live editor access to Financials, customer invoices, equipment billing and reconciliation. Steve's viewer grant was verified server-side. His live browser check, a fresh QA sign-in after a 403, Rogers' future account and a same-period totals comparison remain in [Open Threads](../ai-memory/Open%20Threads.md).

## Recovery constraint

The previous version exposed the purchase cost to an administrator without a financial grant during rehearsal. Keep the UI and both APIs restricted throughout any rollback. Restore the application and Ubuntu edits together, preserve current business records and revalidate enforcement before reopening. Removing grants alone cannot secure the previous version.

Continue with the [financial adjustments and recoveries handoff](../design/Phase-5B2c3c2-Handoff.md).
