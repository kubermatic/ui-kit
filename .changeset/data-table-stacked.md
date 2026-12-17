---
'@kubermatic/ui-kit': minor
---

`DataTable` takes a `stackBelow` prop (`'sm'`, `'md'` or `'lg'`). Below that breakpoint each row
stacks into a card: the header row hides and every cell is labelled with its column's header. Use it
for tables that do not fit a phone even with horizontal scroll.

The first column is the card's title and gets no label, and neither does a column whose header is
not a string. Sorting is not available while stacked, because it lives in the header row.

Nothing changes for tables that do not set it.
