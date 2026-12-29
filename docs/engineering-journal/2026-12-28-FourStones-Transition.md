# December 28, 2026 - FourStones transition and RC2 release hold

## Why responsibility moved

The [December 27 checkpoint](2026-12-27-Financial-Foundation.md) left Ubuntu verification open. A subsequent isolated run passed. The production preflight then identified shared infrastructure risks affecting Cronus, Anton and other services. Jason approved an independent FourStones Infrastructure project for those responsibilities. Cronus retains application engineering, acceptance, release decisions and its existing history.

## Evidence and limits

- The December 27 deployment recommendation recorded matching local, GitHub and Gitea main at `0236543`. Ubuntu staging passed 1,971 core, 431 contract, 108 native and 636 frontend tests with zero failures or skips. TypeScript, both frontend builds and eight Compose checks passed. Synthetic sign-in, facility and grant checks, promotion, rollback and restore were exercised in isolation.
- Restoring the financial collections alone had omitted linked sources. The corrected rehearsal included contract and billing records but retained the synthetic core database. Production recovery and authenticated browser acceptance remain open.
- The subsequent read-only preflight reported standalone MongoDB with authentication disabled and LAN access. Public exposure was not established. The last observed logical backup job invocation was October 25 UTC. Scheduling gaps and a time zone change warrant investigation. No single cause for all missed runs was proven.
- Both Ubuntu virtual disks share the same physical virtualization drive. Weekly VM exports and a NAS mirror cannot establish application recovery. Review identified partial generations counted for retention, possible removal of an unrelated drive mapping and mirror failures that can be masked. Preserve existing copies.
- Jason confirmed the private FourStones repository, clean local checkout at initial commit `fbc3421` and project folder connection. The new project has its own instructions and initial handoff. Anton's Infrastructure Domain Index and INV-004/INV-005 remain historical references. Cross-linking is pending.

## Transition checkpoint

FS-1.1 through FS-1.3 completed. FS-1.4 governance is next. FS-2 continues the diskless recovery workstation and separate offline key custody. The Ubuntu desktop image and imaging utility passed verification. Final 128 GB media results, imaging, key generation and independent key tests were outstanding at handoff. FS-3 owns production capture and restore. FS-7 owns database hardening and topology in coordination with Cronus.

This documentation pass confirmed local HEAD and cached remote references. SSH access was denied here. The prior reports supply staging and live observations. No live state was refreshed. See the [resume checklist](../design/Phase-5B2c3c2a-RC2-Handoff.md) for the release boundary and evidence location.
