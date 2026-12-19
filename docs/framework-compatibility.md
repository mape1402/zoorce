# Shared UI framework compatibility

EC-10, KnOwl UI feature EC-5, 2026-12-16.

The twelve modules in the `Zoorce.Web.UI` dependency chain now target both
`net9.0` and `net10.0`. This retains KnOwl's existing UI framework boundary
without introducing conditional legacy presentation or dropping a supported target.
The optional `Zoorce.Web.UI.Realtime.SignalR` adapter remains `net10.0`; it is
not a dependency of `Zoorce.Web.UI` or the KnOwl migration.

The dependency chain builds successfully for both targets with the installed
.NET 10 SDK, including Razor compilation and static assets. Local integration
packages currently use `1.4.1-ec5.10` and are built into the owning feature's ignored
`artifacts/local-packages` feed. This is a development package version; no public
NuGet package, release marker or existing published version was changed.

Verification includes building the complete dependency graph for both targets,
packing each module and restoring/building a consumer from those packages.
Existing Zoorce behavior tests run on their current `net10.0` test target.
Application host and visual qualification remain part of EC-5/EC-53; a successful
framework build alone is not evidence that KnOwl's workflows have migrated.

Rollback: return to the previous verified Zoorce package set. Adding `net9.0`
assets does not change `net10.0` public APIs. Shared shell/API changes are tracked
in their own commits and qualification steps.
