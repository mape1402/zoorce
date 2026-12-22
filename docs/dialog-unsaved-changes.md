# Guarding form dialog dismissal

Direct `ZoorceFormState` consumers can inspect the read-only `capabilities` getter:
`checkpoints`, `capturedPersistence`, `trackedHiddenFields`, `fileSelectionIdentity`
and `ignoredFormHelpers` identify this matched state contract. The frozen object
contains Boolean metadata only, never control values or a baseline. Verify the
needed flags before capturing or acknowledging a direct editor scope; constructor
presence alone does not identify older hidden/file/capture behavior. This does not
upgrade an older asset, qualify a host, submit fields or establish persistence.

Set `ZoorceDialogOptions.GuardUnsavedChanges = true` to protect changed form
controls in a generic Foundation dialog, including wizard forms. The default is
false for existing hosts. `DiscardChangesMessage` customizes the prompt text.
The reusable guard handles close buttons, backdrop, Escape and `dialog.close()`.
It compares current form state with the baseline captured after the open event,
including values in hidden wizard panels, checkbox/radio selection, multi-selects,
ordered File object identity and contenteditable markup. Hidden input tokens and action buttons
are excluded. No form reset or backend mutation is performed by dismissal.
Use `data-z-form-state-ignore` only on explicitly nonpersisted UI helpers, such
as an environment-option search query. Those fields are excluded from baseline
and capture comparisons; editable persisted fields must retain tracking.
`dialogCapabilities.ignoredFormHelpers === true` identifies this source support.

Opt a hidden persistence field into tracking with
`data-z-form-state-track-hidden`, for example a tag-chip backing value or selected
domain/team ID. Its value then participates in the same private baseline, discard
checkpoint and scoped captured-persistence rules as visible controls. A newer
selection cannot reuse an older discard approval or save acknowledgement even
when the visible display text is unchanged. Ordinary hidden inputs, anti-forgery
tokens and server metadata remain excluded unless explicitly marked. The ignore
attribute still excludes a field; do not mark persisted controls as ignored.
`dialogCapabilities.trackedHiddenFields === true` identifies the matched source
contract. Hosts must qualify state/Dialog assets together and deliberately mark
only their actual persistence fields. No token inclusion, model binding,
authorization, payload submission or persistence acknowledgement is added by the
marker. Values remain private and are never included in lifecycle events or logs.

File selections are compared by object identity and order, not name, size, MIME
type or timestamp. A different File object remains dirty even with identical
metadata. Repeated reads of the same selected objects stay clean; replacing the
FileList wrapper alone does not change the selection. The tracker never reads
file metadata, bytes or contents. References remain in private transient snapshots
and are not serialized or exposed through lifecycle events. Captured persistence
acknowledges only the submitted objects; later replacement selections stay dirty.
An older discard confirmation cannot approve a newer file selection. Reset releases
the baseline and invalidates outstanding fences without changing the file input;
release any caller-owned checkpoint/capture closures after their bounded operation.
`dialogCapabilities.fileSelectionIdentity === true` identifies the matched source
contract. Consumers needing this behavior must qualify both state and dialog
assets together; adding a property to an older installed component is insufficient.
Object identity is a local edit fence, not a content comparison, upload result,
persistence proof, retry policy or server authorization. No file is restored,
submitted or cleared by tracking. Existing host import/reconciliation/close routes
still require their own integration and immutable dependency qualification.

Run `tests/browser/Run-FileSelectionSmoke.ps1 -ResultsDirectory <evidence-folder>
-BrowserPath <browser-executable>` for an isolated headless fixture using actual
File/DataTransfer inputs and these Foundation assets. It retains source hashes,
browser version, results and profile evidence. Synthetic selections exercise local
identity, captured acknowledgement and discard fencing; they do not upload files
or qualify an installed application, screen reader or human UAT candidate.

The root emits cancellable `zoorce:dialog:before-close` before dismissal with only
`id`, `reason` (programmatic, button, backdrop or escape) and `dirty`. A handler may
prevent dismissal. Keyboard Escape is consumed by this dialog so a cancelled
close cannot bubble into another dialog. Existing focus trapping remains.

Hosts can assign a synchronous `dialog.canClose = () => !writePending` callback.
The component rechecks it immediately before hiding, including after an awaited
discard confirmation. Only literal true permits dismissal; false, exceptions or
an asynchronous return keep the dialog open. This guards a write that starts
while confirmation is visible. Keep backend authorization separate and never
cancel or replay a write merely because dismissal was rejected.
`dialog.dialogCapabilities.synchronousCloseGuard === true` identifies this
source contract; setting a callback on an older component cannot add support.

Hosts may assign `dialog.confirmDiscard = options => confirmationService(options)`
to use their established confirmation UI. The callback may return a Boolean or
a Promise; only literal true accepts. The options contain title, message,
confirmText, cancelText and type. Without a callback, the standalone component
uses browser confirmation. Rejection or callback failure keeps the form open;
failure emits `zoorce:dialog:discard-error` without private exception details.
Form values stay in transient private memory and never enter lifecycle events,
storage, logs or network calls through this component.

`dialog.hasUnsavedChanges()` reports a Boolean. After a confirmed successful save,
call `dialog.markClean()` to acknowledge the persisted state, then close or keep
editing. Do not mark clean at request start or after a failed save. A save that
returns an unconfirmed outcome has not established a new baseline. Reopening a
closed dialog captures its newly initialized data; reopening an already visible
guarded dialog keeps its current baseline. Initialize asynchronous data before
marking clean, and acknowledge a reset only after the host completes it.

When a wizard persists one panel at a time, call `dialog.markClean(panelElement)`
for that attached descendant only. This preserves unsaved state in other panels
and accounts for controls replaced within the same panel. An unrelated scope is
rejected. A whole-dialog acknowledgement is appropriate only when its entire
tracked form state is known to be saved; saving one step cannot establish that.
An initial whole-root baseline must exist before acknowledging an individual
panel. A scoped first acknowledgement returns false rather than silently
acknowledging unrelated controls.

For asynchronous saves, call `const acknowledge = dialog.capturePersistence(panel)`
immediately before capturing the submitted payload. Pass an array of attached
controls or panels when that one operation persists all of them; a form containing
unpersisted helper fields must not automatically acknowledge those helpers. After verifying the server's
actual persistence, operation/record identity and complete field scope, invoke
`acknowledge()` once. It replaces only that scope's baseline with the captured
submitted state. Later edits, added/removed/replaced controls and unsaved fields
elsewhere remain dirty; current control values are never overwritten.

The Boolean return means the client baseline was updated, not that the server
saved anything. Do not call the callback after a failed/uncertain operation,
credential response or probe that did not persist the selected fields. A host
must verify hidden-field effects too; a form or panel name alone does not define
the server's persistence scope. No request, retry or acceptance is performed by
this API. `dialog.dialogCapabilities.capturedPersistence === true` identifies
support; an older library cannot acquire it by setting an option.

An initial root baseline is required. Empty/unrelated selections, detached
scopes, moved controls with different owners, reset/reopen or any intervening
baseline acknowledgement reject the callback. Use one multi-panel capture for
one operation, rather than independent callbacks that would invalidate each
other. Every attempt is consumed once, invalidates older discard checkpoints
when accepted and releases its retained submission snapshot. Drop an unused
callback after a failed operation so its private transient snapshot can be
collected. No values are returned through the callback or lifecycle events.

`dialog.close()` returns a Promise of whether it closed. Clean dialogs still hide
synchronously before the resolved Promise is returned. Repeated dirty close
requests share one confirmation. If data changes during confirmation, an older
acceptance cannot discard newer edits. A baseline acknowledgement or close/reopen
also invalidates an outstanding confirmation. Successful dismissal returns focus
to the opener; cancelled confirmation restores the prior editing focus.

This API belongs to the changed Foundation source. Existing published packages
do not gain it automatically. Qualify matching library/consumer versions and
actual browser, keyboard and assistive behavior before adoption. In particular,
do not treat changing an option or local source as an installed host upgrade.

The form-state implementation is shared through `window.ZoorceFormState` in
`zoorce-foundation-form-state.js`, loaded before the dialog controls by Layout.
Custom editor hosts can construct an isolated tracker with `{ root, isElement }`,
where `isElement` checks identities in the host's DOM realm. Its `markClean`,
`capturePersistence`, `hasUnsavedChanges`, `checkpoint` and `reset` methods never return control values.
`checkpoint()` returns a function that reports whether current values/control
identities and acknowledgement/reset revision still match. Restoring identical
values without an acknowledgement may match again; it is a state comparison,
not a history of every input event. The callback retains private transient state;
release it after the bounded confirmation completes. `reset()` releases the
baseline, invalidates older checkpoints and leaves inputs unchanged.

The tracker alone does not own close routes, focus, confirmations, request
authorization or persistence acknowledgements. A custom drawer must integrate
those explicitly; constructing a tracker does not guard its close button. Hosts
must not acknowledge unrelated panels, pending/uncertain writes or newer edits.
Existing dialogs use the same service and retain their before-close events,
coalescing and stale-confirmation rules. No per-host copy of the form algorithm
is required. The new asset, changed dialog controls and Layout include must ship
as a matched source/dependency set. Manual Foundation-only hosts must add the
state asset before controls too. Reverting requires restoring that matched set;
no persisted data or server mutation is undone. Published 1.4.0 and existing
Krackend custom drawers have not adopted this service by changing local source.
