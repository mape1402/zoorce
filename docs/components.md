# Component catalog

## Foundation and layout

`ZoorceDropdownMenuOptions.Content` optionally accepts host-rendered Razor entries
instead of `Items`. This keeps native POST forms, anti-forgery fields and domain
attributes intact while the shared menu owns its trigger, popover, outside-click
and Escape behavior. Use `z-menu-item` and `role="menuitem"` on entry actions;
keep native submit buttons inside their forms. Supply encoded Razor content rather
than constructing raw HTML from user strings. Existing item-based menus are unchanged.

`Zoorce.Web.UI.Foundation` contains reusable progress bars (linear and circular), skeletons, wait dialog/spinner, confirmation dialog, generic dialog, toast region, buttons, progress buttons, floating actions, speed dial, dropdown menus, avatars, badges, cards, message surfaces, chips, drawers, and notification centers. `Zoorce.Web.UI.Layout` composes those primitives into a semantic application shell; sidebar navigation, top bar, user menu, command palette, layout regions, and resizable split panes remain separately reusable components.

`ZoorceDrawer` is a focus-managed modal surface with typed placement (`Start`, `End`, `Top`, `Bottom`), standard size tokens and an optional fixed CSS size. It keeps body and footer host-defined. `ZoorceNotificationCenter` owns its unread count, all/unread filter, item read state, close-on-outside-click behavior, item hover/focus treatment, and bubbling notification events. Its default trigger is a bell; `TriggerIcon` may replace it, and `ItemTemplate` may render the contents of each item while the component keeps each item's wrapper, filtering and read state. A template can emit `data-z-notification-action` when it needs the standard action event.

`ZoorceProgressButton` uses semantic `Tone` while it is active and `CompletionTone` after it completes (`primary`, `success`, `warning`, `danger`, `info`, or `neutral`). For an instance-specific brand or workflow color, set `ActiveColor`, `ActiveForegroundColor`, `CompletionColor`, and `CompletionForegroundColor` to a single CSS color value or token such as `var(--workspace-accent)`. Those overrides are scoped to the button and take precedence over its tones.

`ZoorceSplitPane` renders two host-defined regions separated by a pointer-, touch-, and keyboard-resizable divider. `InitialPrimaryPercent`, both pane minimums, orientation, collapse behavior and an optional persistence key are configured per instance. Its outer container is stable; only the allocation inside it changes.

The shell receives `ZoorceShellOptions` from the host. `ZoorceThemeCatalogOptions` supplies the initial palette while `IZoorceThemeService` supports a runtime replacement. Do not copy layout markup into a sample or host page—use `ZoorceLayout` and customize providers/options instead.

## Data-bound components

Grid, charts, timelines, steppers, and diagrams expose `Binding`. A binding is not tied to any backend technology:

```cshtml
@await Component.InvokeAsync("ZoorceDataGrid", new ZoorceDataGridOptions
{
    Id = "orders",
    AriaLabel = "Orders",
    Binding = new ZoorceDataBindingOptions
    {
        Source = "/api/orders",
        InvalidationScope = "orders"
    },
    LoadMode = ZoorceDataLoadMode.InfiniteScroll,
    Columns =
    [
        new("number", "Order"),
        new("status", "Status")
    ]
})
```

The browser data runtime registers source adapters and scoped subscribers. An HTTP adapter is included. A host can call `ZoorceData.register("orders", adapter)` for another source type, and can publish `{ scope, strategy, change }` through `ZoorceData.invalidate(...)`. SignalR is optional: its adapter bridges a hub event to that same function.

`ZoorceLoadingOptions` is enabled by default. Initial loads use skeleton/progress feedback and refreshes retain the last useful content unless an instance chooses otherwise. A grid, chart, timeline, or diagram updates its own root only.

### Templates

`ZoorceDataGridColumn` can declare a cell template key and `ZoorceTimelineItem` can choose an `ItemTemplates` key. The host provides the Razor partial/template once; each data item is rendered inside the component’s isolated root. This provides custom columns and timeline cards without reimplementing paging, keyboard behavior, overflow, data binding, or realtime invalidation.

## Timeline

`ZoorceTimeline` supports activity, agenda, rail, journal, milestones, horizontal, and presentation variants through `ZoorceTimelineVariant`, `Orientation`, and overflow configuration. Use `Interaction` to select read-only, selectable, actionable, or navigable behavior. The component dispatches scoped item events, so a host can open a detail panel or navigate without a global listener.

When a horizontal sequence exceeds its viewport, the instance creates its own horizontal scroll surface. It never converts a long timeline into a compressed set of overlapping cards; controls and focus stay local to that instance.

## Diagram workspace

`ZoorceDiagram` supports flowchart, mind map, organization chart, and architecture profiles. It renders a portable `ZoorceDiagramDocument` with typed nodes, ports, edges, appearance, permissions, and export options. Node/edge changes remain local to the component’s document and can be saved through an optional host endpoint.

Read-only behavior is capability-based: hosts independently allow adding nodes, moving nodes/connectors, editing content, editing appearance, importing, and exporting. Editor-only controls are not merely disabled; they are absent when their capability is unavailable. Tooltips, minimap, zoom, focus mode, connector anchors, and keyboard shortcuts stay encapsulated in the diagram root.

## Forms

Each form field has a dedicated View Component and typed options contract. Examples:

```cshtml
@await Component.InvokeAsync("ZoorceQuantityStepper", new ZoorceQuantityStepperOptions
{
    Id = "dependents",
    Name = "dependents",
    Label = "Number of dependents",
    Value = "3",
    Minimum = 0,
    Maximum = 12,
    Step = 1
})

@await Component.InvokeAsync("ZoorceAvatarPicker", new ZoorceAvatarPickerOptions
{
    Id = "owner-avatar",
    Name = "avatar",
    Accept = "image/png,image/jpeg,image/webp",
    MaximumFileSizeBytes = 2 * 1024 * 1024
})
```

The current catalog includes text, textarea, password, hidden, masked, numeric up/down, quantity stepper, currency, percentage, native date/time/range/duration, calendar date picker, themeable time picker, sliders, checkbox, toggle, single/multi-select, searchable multi-select dropdown, select, combobox, autocomplete, multi-column combobox, listbox, dropdown tree, mention editor, radio/checkbox/chip groups, segmented control, transfer list, rating, tags, color, icon, emoji, phone, address, OTP, key/value, file upload, image gallery, and single-image avatar picker.

`ZoorceDatePicker` is the calendar alternative to native date input. It supports one date or a range, locale-aware visible formatting, min/max constraints, excluded dates, a configurable first weekday, pointer and keyboard grid navigation, and ordinary hidden ISO form fields. Its calendar trigger uses the same token-based field and icon treatment in both themes. In range mode it submits `Name-start` and `Name-end`.

`ZoorceTimePicker` replaces browser-owned time spinners with two direct, keyboard-accessible lists: one for the hour and one for every minute. Twelve-hour mode adds an AM/PM segmented switch; twenty-four-hour mode shows `00`–`23` and no period control. It supports locale, inclusive minimum/maximum bounds, a clear invalid-range message on confirmation, and a standard hidden `HH:mm` submitted value.

Named options expose the common label/value/state contract plus only relevant settings. File/image controls support accepted formats, one or many files, size/count limits, deferred/manual/automatic same-origin upload, persisted assets, and progress events. Avatar is intentionally a single image: its visual target opens selection, Edit replaces the image, and Remove clears it.

Form enhancement is progressive. Every field keeps an ordinary named HTML input and emits bubbling `zoorce:form:*` events only within its containing form/control scope.

`ZoorceSelect` owns its trigger, chevron, listbox and submitted hidden value, so its appearance and interaction do not vary by browser. Set `AllowClear` for an optional clear action. `ZoorceCombobox` owns filtering, its disclosure button, keyboard navigation and empty-result state; `AllowCustomValues`, `OpenOnFocus`, and `EmptyResultsText` configure its behavior. Both controls can render richer option content through `ChoiceTemplate` while retaining their selection semantics.

`ZoorceRating` stores one selected value but uses cumulative visual fill by default: a value of four fills icons one through four. `DisplayMode`, `AllowClear`, choice labels, and choice icons make the control suitable for other scales. Arrow keys, Home, End, Enter, and Space work without requiring a pointer.

## Navigation controls

`Zoorce.Web.UI.Navigation` also provides accordion, tab set, tree view, menu bar, context menu, toolbar, breadcrumbs, and pagination components. They use their own roots for roving focus, expansion and selection state, and emit bubbling `zoorce:navigation:*` events. `ZoorceBreadcrumb` uses semantic navigation and collapses middle locations into an accessible local menu. `ZoorcePagination` supports previous/next and numbered pages, optional page-size and direct-jump inputs, and emits `zoorce:pagination:change`; use `IsControlled` when the host owns page state. Context menus attach to a host selector and position themselves only while open; all other controls preserve ordinary server-rendered content when JavaScript is unavailable.

## Wizard

`zoorce-wizard` is a content-bearing workflow control. It owns the progress rail, exactly one active Razor panel, field-error region, and persistent action footer. Use `ZoorceWizardLayout.Sidebar` for a left rail beside content or `ZoorceWizardLayout.Top` for a horizontal rail above content. Every configured `ZoorceWizardStep` requires one nested `zoorce-wizard-panel` with the matching `step-id`.

```cshtml
@using Zoorce.Web.UI.Navigation.Stepper
@using Zoorce.Web.UI.Navigation.Wizard
@{
    var wizard = new ZoorceWizardOptions
    {
        Id = "workspace-setup",
        Layout = ZoorceWizardLayout.Sidebar,
        ExecutionMode = ZoorceWizardExecutionMode.Manual,
        ShowSaveDraft = true,
        Steps =
        [
            new("identity", "Workspace identity", FormId: "identity-form", State: ZoorceStepperState.Active),
            new("members", "Invite members", FormId: "members-form"),
            new("review", "Review", FormId: "review-form", FinishLabel: "Create workspace")
        ]
    };
}

<zoorce-wizard options="wizard">
    <zoorce-wizard-panel step-id="identity"><form id="identity-form">...</form></zoorce-wizard-panel>
    <zoorce-wizard-panel step-id="members"><form id="members-form">...</form></zoorce-wizard-panel>
    <zoorce-wizard-panel step-id="review"><form id="review-form">...</form></zoorce-wizard-panel>
</zoorce-wizard>
```

In `Manual` mode the component emits `zoorce:wizard:request-change`, `zoorce:wizard:request-save`, `zoorce:wizard:request-cancel`, and `zoorce:wizard:request-finish`. The host owns validation and calls `ZoorceWizards.get(id).commit(stepId, action)` or `.complete(message)` only after approval. In `HostManaged` mode, set `TransitionUrl`; the browser posts `ZoorceWizardTransitionRequest` to that same-origin endpoint and applies the returned `ZoorceWizardTransitionDecision`. A rejected decision can return `FieldErrors` keyed by input name or id.

The wizard and stepper use the same navigation rules (`ZoorceStepperTransitionRules`) and semantic step states/tones. This keeps forward/backward, warning, error, and authorization behavior aligned while the wizard provides the form panels and footer actions that a standalone stepper intentionally does not own.

Backward transitions never run form validation. Activating a step in either rail is normalized to the same semantic `next` or `previous` transition as the footer, so a forward click cannot bypass host validation. Validate forward transitions and finishing in the host, then call `commit`; this lets someone safely return to correct an earlier panel.

For a contained workflow, independently set `PanelHeaderMode` (`Full`, `Title`, or `Hidden`), `ProgressSpacing`, `ContentSpacing`, and `FooterSpacing` (`Standard`, `Compact`, or `None`), and `ContentHeight` (`Fill` or `Auto`). `Hidden` retains the active panel name for assistive technology and sends focus to the first enabled control instead of rendering duplicate step copy. `Auto` prevents a short dialog form from reserving the full-page workspace height.

`ZoorceDialog` is composable rather than prescriptive: `HeaderMode` supports `Standard`, `Compact`, and `None`; `Header` replaces the generated visual header; `ShowCloseButton` controls the dismiss action; and `BodyPadding` supports `Default`, `Compact`, and `None`. `FixedHeight` reserves a stable dialog surface and makes overflowing body content scroll instead of resizing the overlay; omit it for naturally sized dialogs. Keep a `Title` even with `HeaderMode.None`, because it remains the dialog's accessible name. A dense wizard dialog normally uses a headerless, padding-free Dialog together with a wizard using hidden panel headers and compact spacing.

Native `input`, `select`, and `textarea` elements placed directly inside a `z-form-field` in a wizard panel receive the wizard's token-driven control surface, including hover, focus, validation, and light/dark-theme contrast. Existing Zoorce form components retain their own styles.

Conditional wizard flows can call `applySnapshot({ steps: [{ id: "members", isVisible: false }] })`.
`ZoorceWizardStepSnapshot.IsVisible` is optional; omission preserves visibility.
Hidden steps retain their panel/form DOM and are omitted from rail keyboard/footer
navigation, progress numbering and finish detection. Restoring visibility reuses
entered values. A snapshot hiding every step is rejected atomically. If a snapshot
hides the current step, pass a visible `currentStepId`; otherwise the first visible
step becomes current. Visibility describes host workflow eligibility, not security
authorization; the host must still validate native requests and forward transitions.
