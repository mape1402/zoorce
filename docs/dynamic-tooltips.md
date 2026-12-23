# Dynamic hover and focus tooltips

Add `data-z-tooltip-text` to a control that needs a visible explanation on both
pointer hover and keyboard focus. Keep its accessible name independently defined.

```html
<button type="button" aria-label="View details" title="View details"
        data-z-tooltip-text="View details" data-z-tooltip-placement="top">
  <span aria-hidden="true">...</span>
</button>
```

The Layout source loads the shared Foundation tooltip controller. It delegates
events, so newly rendered and virtualized controls require no per-button setup.
Hosts using another layout can load the same Foundation stylesheet/script. The
contract is `data-z-tooltip-text`; existing diagram `data-z-tooltip` CSS behavior
and passive `ZoorceTooltip` markup are preserved. The dynamic controller reuses
the Foundation `.z-tooltip` visual style with a managed floating modifier.

The default document controller is `window.ZoorceTooltips`. Hosts may construct
`ZoorceTooltipController({ document, window })` with explicit dependencies.
`start()` is idempotent, `hide()` clears the current surface, `refresh()` updates
current label/geometry, and `dispose()` releases owned resources. Do not start
multiple default controllers against the same document.

Built-in shell back/navigation/theme controls and generated toast dismissals emit
this contract. Theme and responsive sidebar updates keep tooltip copy, native
title and accessible action name synchronized. The current-mode label remains
separate from the action explaining what activation will do.

Foundation dialog and drawer close buttons, message and initial toast dismissals,
floating action buttons, notification triggers and speed-dial triggers also emit
the shared contract with their existing accessible copy and a native title
fallback. Both dialog header modes are covered. Labels supplied through models
remain Razor encoded; dismissal, disabled state and popup semantics are unchanged.
Ordinary buttons require visible text and keep their existing presentation.

The shared surface renders text, appends its owned `aria-describedby` token and
preserves existing descriptions and focus. Native title fallback is suppressed
while visible and restored on dismissal. A body portal avoids a clipped grid or
card ancestor. A title-only control retains its title so its accessible-name
fallback is not removed; give icon controls an independent accessible name.
Top/bottom/left/right placement flips where possible and clamps
inside the viewport. Hidden, disabled, inert, disconnected and off-screen anchors
cannot retain a popup; label and layout mutations update the current surface.
Resize and captured scroll refresh its position.

Escape dismisses the tooltip before an ancestor dialog consumes that first key;
a subsequent Escape remains available. Activation and click dismiss without
preventing the control's action. A dismissed source stays suppressed until it is
left or another source is activated. Pointer exit has a short grace interval so
users can enter and hover the tooltip itself. Focus and hover are tracked
independently; no focus transfer, form-value access, storage or network operation
belongs to this component. Keep tooltip content explanatory and non-interactive.

This is changed Foundation/Layout source. Existing published 1.4.0 hosts do not
gain the API automatically. Actual AG-cell/action consumers and an immutable
matched package cohort remain necessary before deployment qualification. Keyboard
AG focus must target the actual cell/control carrying the contract; returning a
decorated child span does not by itself prove a focused cell can reveal it.

`node --test tests/js/foundation-tooltips.test.js` executes the full controller in
a DOM port. On Windows, `tests/browser/Run-TooltipSmoke.ps1 -ResultsDirectory ...`
runs the local standalone fixture in a new isolated headless Edge profile. It
retains result JSON, DOM, stderr and the generated profile for evidence review.
The fixture exercises real DOM focus, event propagation, CSS geometry and mutation
delivery; pointer/key events are synthetic. It is not real AG Grid, application
host QA or assistive-technology validation. Actual Layout theme activation and
generated toast dismissal are also exercised in that fixture.
Review generated profiles before any
later cleanup; never point the runner at a user's existing browser profile.
