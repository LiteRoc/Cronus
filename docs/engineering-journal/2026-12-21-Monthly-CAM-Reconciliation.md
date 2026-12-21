# Phase 5B.2c.1 monthly CAM reconciliation deployment

December 21, 2026. Deployment review closed.

## Release evidence

The operator's Git output showed GitHub main, Gitea main and the detached
Ubuntu checkout at `f9812572d5906af5133c8a2e21f829c73a0fe0fc`, following
`c0fdbe6`. The operator stopped the frontend and contract service before
switching revisions and restarted the contract service first. Core and
MongoDB stayed running. The three existing local core changes remained
in place. Startup logs showed MongoDB connected, contract service listening,
the lifecycle job disabled and Vite ready.

## Read-only validation

The operator's report screenshots and earlier Equipment billing views
agreed on schedule subtotals and recurring charges. The report separated
one-time charges from recurring comparisons. Expanded rows showed the
reasons for pending confirmation. Preliminary differences stayed out of
confirmed totals. With no comparable months, the dashboard left confirmed
variance and summary amounts blank.

This check covered the preliminary path. Confirmed comparisons remain
covered by the [pre-release checks](../design/Phase-5B2c1-Monthly-Reconciliation.md#pre-release-implementation-verification).
The deployment review did not confirm schedules or invoice histories,
authorize credits or establish actual profitability. Vendor expense
estimates still require separate evidence.
