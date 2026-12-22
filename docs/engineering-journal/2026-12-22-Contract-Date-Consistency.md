# December 22, 2026 - Inclusive customer contract dates (5B.2c.2b)

A vendor change preview counted 180 days in a non-leap January through
June term. The customer end date was being treated as the first instant
outside coverage. That also made a complete final billing month look partial.

The [date rule](../design/Phase-5B2c2b-Contract-Date-Consistency.md) includes
the stated UTC end day for date-only customer terms. Explicit non-midnight
end times, vendor terms, stored dates and the 365-day divisor are unchanged.

## Release and evidence

GitHub and Gitea main matched `eb208964ec4fcc5aa641b0015e3fa9973d5d3670`.
The operator stopped the frontend and contract service, advanced the detached
Ubuntu checkout from `7c9d9cc` and restarted both. Three local core-service
changes remained present. Core and MongoDB stayed up. Startup logs showed
a database connection, both application listeners and disabled lifecycle cron.

- Pre-release checks passed 304 Jest, 44 native and 77 frontend tests,
  TypeScript and whitespace checks. Isolated tests covered next-day rejection,
  final-instant reporting and lifecycle transitions.
- In the deployed preview, both recorded and proposed estimates matched
  181 covered days. The longer vendor term still stopped contributing at
  the customer boundary. The operator left the simulated change unsaved.
- Equipment billing showed a complete final calendar month without partial
  or outside-term warnings. All eligible decisions were present. Schedule
  confirmation, month closure and invoice evidence remained separate checks.

Deployment review closed. No live confirmation, migration or scheduler run
formed part of validation. Imported date semantics and historical vendor
charges still require source evidence. Keep those workpapers outside Git.
