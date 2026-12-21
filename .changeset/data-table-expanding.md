---
'@kubermatic/ui-kit': minor
---

`DataTable` can render a tree. Pass `getSubRows` to nest rows. An expanded row's children render
beneath it and are paged with the other rows. `aria-rowcount` now counts the expanded rows too.

The table draws no toggle. Render one in a cell with `row.getCanExpand()`, `row.getIsExpanded()` and
`row.toggleExpanded()`, and indent the cell by `row.depth`. Pass `getRowCanExpand` when children
load on demand and are not in `data` until the first expand. Pass `getRowId` as well, so expanded
rows stay expanded when the order changes. Rows also stay expanded when `data` changes, so loading
a row's children no longer collapses it.

Search only matches top-level rows. A child whose parent does not match is not found, even when it
is expanded. Turn search off for a tree whose children are what people look for.

If a Storybook `meta` uses `component: DataTable`, type it as `component: DataTable<YourRow>`.
Otherwise the spread `args` widen the row type, and `columns` no longer typecheck.
