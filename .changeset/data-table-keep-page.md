---
'@kubermatic/ui-kit': minor
---

`DataTable` no longer jumps back to page 1 when `data` changes. A list that refetches in the
background passes a new array on every poll, so a reader on page 2 was sent to page 1 each time.
The page is now kept across refetches. Typing in the search box or changing the
sort still goes back to page 1. If rows are removed and the current page no longer exists, the table
moves to the last page that does.

Nothing to change in your code. If a test expected the old reset after rerendering with new
`data`, update it to expect the page to be kept.
