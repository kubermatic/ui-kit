---
'@kubermatic/ui-kit': minor
---

`TabsList` scrolls sideways when its tabs do not fit, for example on a phone. Until now the tabs ran
over the edge of the page.

Remove any `overflow-x-auto` wrapper you added for this. The list cuts off what sticks out of it, so
two details look different: the focus ring is drawn inside the tab, and the `underline` list is one
pixel taller, with the selected line above the border instead of on top of it.
