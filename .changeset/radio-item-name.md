---
'@kubermatic/ui-kit': patch
---

A `RadioGroupItem` inside a `Field` is announced by its own label again.

Before, a screen reader read the field's label for every option, so the options could not be told apart.
Nothing to change in your code.
