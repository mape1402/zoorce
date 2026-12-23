# Zoorce UI delivery standard replication (EC-347)

The evaluated inventory lists13exact packages:12retain net9/net10, while the
optional Realtime.SignalR package remains net10only. Sample/tests cannot publish.
Source Version1.5.0, package IDs, dependency pins, Razor/documentation checks,
CSS/assets, original JavaScript/.NET tests and coverage runsettings are unchanged.
Original IncludeSymbols is unset and no public snupkg entry exists: retain-only
preserves that policy; this migration does not add a symbol publisher/verifier.

Read-only PR/main and release-source checks replace the combined source publisher
and its package uploads. Only coverage/test/security evidence is uploaded from
source workflows; package bundles and authoritative provenance remain private in
the shared controller. Both controller qualification paths already install Node24.
The authenticated source-main reconciler binds the exact triggering SHA, immutable
internal versions, resolved graph, original hashes, content-equality retries,
retention/privacy and isolated readers. Registry stays disabled pending paired
review, authorized rebase integration and separately reviewed first-run boundary.

Original npm ci/css:build/test:js and tests/coverage.runsettings remain the basis.
The verification wrapper invokes the same collector/settings directly so explicit
private/public verification versions apply consistently rather than letting the
legacy Node coverage runner rebuild at source Version1.5.0. That original runner
and its negative tests remain unchanged and usable. Require all13original coverage
assemblies and exact line counts at90percent; there was no numeric branch gate,
so branchMinimum0records no additional floor. No class/file exclusion is added.
Baseline136.NET+39JS pass,2858/3138lines91.08percent and1121/1442branches;
rebuilt CSS is byte-identical to the tracked asset. No UI behavior is changed.

NuGet audit binds all15restored project/framework graphs and all vulnerability
severities/direct and transitive dependencies. npm audit is also fail-closed.
The analyzer wrapper includes a fresh npm-only security check, so the existing
private controller cannot qualify packages using only its NuGet audit stage.
Baseline npm audit has1HIGH ws7.5.13 advisory GHSA-37g9-w4hg-h9qr, via locked
@microsoft/signalr10.0.11. Separate EC-464 owns remediation: no dependency upgrade,
advisory suppression or waived security gate is mixed into this migration.
Clean complete security qualification is BLOCKED until that matched dependency
revision is corrected and qualified. Passing tests are not security clearance.

Actual private publication/privacy/reader/cohort evidence, native hosted Git
SourceLink/reproducibility, QA/UAT and explicit complete-delivery human release
acceptance remain separate gates. No package, registry or workflow is activated
here. Rollback removes only this migration, retaining original assets/source,
existing packages, unrelated work and private publisher security boundaries.
