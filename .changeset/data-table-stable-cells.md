---
'@kubermatic/ui-kit': patch
---

`DataTable` keeps the controls in its cells when the columns are created again.

Before, columns written inside a component remounted every cell on each render. Buttons lost their focus
when the data was fetched again, and a click could be lost. Nothing to change in your code.
