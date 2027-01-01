---
'@kubermatic/ui-kit': patch
---

`AppHeader`'s `actions` slot now shrinks on narrow screens. It used to be `shrink-0`, so on a phone
a wide set of actions pushed the user menu off the right edge with no way to scroll to it.

To let a control give up space, give it `min-w-0 shrink` and `truncate` its label, or hide a text
label below `sm`. Buttons are `shrink-0` by default and keep their width unless told otherwise.
