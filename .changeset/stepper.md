---
'@kubermatic/ui-kit': minor
---

New `Stepper`: shows where the user is in a multi-step form.

It renders the steps only. Your wizard owns the current step and renders the panels. Completed steps
can be revisited; later ones are disabled unless you pass `allowSkip`.
