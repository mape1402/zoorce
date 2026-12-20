# Changelog

All notable changes to ZoorceCode are documented in this file.

## [Unreleased]

## [v1.5.0] - 2026-12-20

### Added

- `net9.0` support across the twelve aggregate Web UI modules while retaining `net10.0`; the optional SignalR adapter remains separate and net10-only.
- Native `IHtmlContent` composition for shared dropdown actions, preserving host Razor links and forms.
- Optional wizard snapshot visibility for conditional flows, preserving panel DOM while updating eligible navigation, numbering and finish detection.

### Fixed

- Shared layouts now import MVC tag helpers so asset version declarations emit content hashes during package upgrades.
- Cards preserve nested controls' native keyboard/click behavior and activate only their own interactive surface.
- Dialog focus trapping includes native form controls, skips hidden content and preserves opener restoration without repeated-close focus changes.
- Dropdown keyboard activation runs native actions once and preserves expanded state when opening another menu.
- Boolean field state attributes serialize valid ARIA values; theme storage failures retain an operational UI and a single shared lifecycle event.

## [v1.4.0] - 2026-11-13

### Added

- `ZoorceThemeSelectorOptions`, an optional host-configured top-bar selector that applies complete light/dark preset pairs at runtime, can restrict the available catalog, and can persist a visitor's selection in browser storage.
- Ten additional complete palette pairs—Seafoam, Azure, Periwinkle, Orchid, Mulberry, Terracotta, Apricot, Citron, Moss and Onyx—bringing the built-in catalog to 40 themes.
- The `zoorce:theme-preset-change` document event for host code that needs to synchronize with a selected runtime preset.

### Fixed

- Persisted runtime theme presets now resolve in the document head before the first visible paint, preventing the configured server default from flashing during navigation.

## [v1.3.0] - 2026-11-13

### Added

- Twenty-seven additional complete theme preset pairs, expanding the built-in catalog to 30 light/dark semantic palettes.
- `ZoorceThemePresets.Available` for host-owned preset selectors and `ZoorceThemePresets.CreatePalette` for independent scoped palette creation.
- A theme gallery in the sample that previews every semantic palette and can temporarily apply a preset to the sample shell.

## [v1.2.1] - 2026-10-28

### Fixed

- Smooth line and area curves no longer draw extrema outside the values of adjacent observations, preventing non-negative series from visually crossing below zero.

## [v1.2.0] - 2026-10-26

### Added

- Expanded the native SVG chart catalogue with range-area, combo, radar, radial, calendar heatmap, scatter, bubble, bullet, histogram, waterfall, lollipop, slope, candlestick, box plot, treemap, Sankey and Gantt visualizations.
- `ZoorceChartCurve.Monotone`, an opt-in cubic monotone interpolation for line and area charts that preserves the bounds and order of source data, including non-uniform X spacing.
- Stacked and 100%-stacked area modes through `ZoorceChartAreaMode`.
- Independent chart presentation options for the component surface, plot surface, header, legend, axes, grid, scales, labels, line details, target markers, tooltips and viewport height.

## [v1.1.0] - 2026-10-25

### Added

- An optional top-bar back action configured globally or per page, with a host-provided destination or behavior.
- Valky, an animated help companion with customizable content and idle, thinking, talking and celebrating states.
- A configurable standalone sign-in page that delegates authentication to the host application.
- A reusable standalone status page with configurable content, actions and an animated astronaut, including defaults for 401, 403, 404, 500 and 503.

### Changed

- Reduced the top bar height to make more vertical space available for application content.

### Fixed

- Sign-in, status-page, and top-bar back actions accept valid root-relative destinations on Linux.
- The infinite-scroll data grid header now extends over the reserved scrollbar gutter before and after overflow appears.
- Data grid rows retain their bottom separator when there is only one row or when the row is the last one displayed.

## [v1.0.0] - 2026-10-24

### Added

- The `Zoorce.Web.UI` aggregate package and independently consumable packages for abstractions, data, theming, foundation, layout, navigation, forms, timelines, charts, data grids, diagrams and optional SignalR invalidation.
- Typed, encapsulated Razor components with scoped client behavior, keyboard interaction and host-owned configuration contracts.
- Complete light and dark semantic palettes, preset themes and runtime token switching.
- Date/time selection, drawers, notifications, breadcrumbs, pagination, split panes, workflow steppers and wizards.
- A sample application that demonstrates and functionally exercises the component catalog.
- Automated build, CSS generation, test coverage enforcement, package creation and marker-driven GitHub and NuGet releases.
