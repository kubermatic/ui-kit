---
'@kubermatic/ui-kit': minor
---

`Combobox` and `MultiCombobox` can group options and show that options are loading.

Give an option a `group` to list it under that heading. Pass `loading` while options are being
fetched: the control shows a spinner, and the list says "Loading…" instead of "No matches.".

Nothing to change in your code.

A value that is set before its options arrive now shows its label once they are there. Before, the field
stayed empty.
