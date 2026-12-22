# December 22, 2026 - Financial performance dashboard and display correction

## Deployment closed

| Phase | Local commit | Deployed commit | Result |
| --- | --- | --- | --- |
| 5B.2c.3a | `8950282` | `6e9d82e` | Financial comparison verified. Live review found corrupted text. |
| 5B.2c.3a.1 | `5b7d618` | `ce8e8f1` | Display corrected. Figures unchanged. |

The GitHub connector published each change on its corresponding remote
parent. Git tree comparisons verified identical contents for each pair.
GitHub main, Gitea main and the detached Ubuntu checkout reached
`ce8e8f1a85c2510a6cd6c28e0328fd7be597454e`.

For each rollout the operator synchronized Gitea, stopped only the frontend,
switched commits and restarted the frontend. The three existing local Core
changes remained present. Core, contract service and MongoDB stayed up.
Vite reported ready after both restarts. Neither rollout required a data
migration, configuration change or scheduler action.

## Verification

The [dashboard](../design/Phase-5B2c3a-Financial-Performance.md) reuses the
scoped Sigma report. The initial release passed 85 frontend contract tests.
The first live review showed corrupted separators, legend markers, navigation
arrows and missing-value dashes. Inspection found the damaged characters in
the committed component. A regression test reproduced the failure before
the fix. The correction uses escaped text, HTML entities and CSS markers.
All 86 contract tests passed after correction. Application type checking
and whitespace checks passed for both releases.

The operator's before-and-after screenshots covered the same two service
months. All three revenue bases, vendor fees, contributions and margins
matched the expected figures. Preliminary differences remained separate
from confirmed variance. The corrected screenshot showed readable labels,
colored markers, dashes and arrows with the same review items and fee
breakdown. The screenshots verify link appearance. Live navigation to
individual records was not independently exercised.

## Financial scope

Deployment acceptance covers the read-only comparison. Actual net margin
remains unknown. The dashboard subtracts estimated recurring fees only.
Keep invoice confirmation, credit application, vendor terms and direct
cost attribution in the separate financial review. Private workpapers
and screenshots remain outside Git.
