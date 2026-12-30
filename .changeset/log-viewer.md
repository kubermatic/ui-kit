---
'@kubermatic/ui-kit': minor
---

New component `LogViewer`, for text that grows at the end, such as the output of a process. It
follows the end until somebody scrolls up to read, and can save the text to a file. `appendLog`
adds text to a log and drops the oldest lines.
