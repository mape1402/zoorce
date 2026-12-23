# Grid feedback for an active failed request

An active data adapter failure displays the grid's static failure message and
clears progress without claiming that its dataset is empty. This includes an
adapter timeout named AbortError and rejection values that are not Error objects.
Cancellation is identified by the owned request's AbortSignal and generation,
rather than the name or shape of the adapter's rejection value.

Superseded searches and disposed grids remain silent. A late old rejection cannot
replace the current search's loading message. Configured loading visibility and
previous-row behavior are unchanged; no private adapter error is displayed.

Tests execute the actual controller through controlled DOM/adapter ports. A local
source-sample check also exercised real Chromium at 1440x1000 and 390x844: pending
loading, real HTTP rows, no matching search results and a registered adapter's
AbortError all passed without page errors. This source-sample evidence does not
qualify an installed Krackend/Hydra dependency cohort or human QA/UAT acceptance.
