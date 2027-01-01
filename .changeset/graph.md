---
'@kubermatic/ui-kit': minor
---

New component `Graph`, which shows what is connected with what: boxes, groups and arrows, with
calculated positions, zoom and keyboard use.

It has its own entry point, because it needs two more packages. Install `@xyflow/react` and
`@dagrejs/dagre`, and import `Graph` from `@kubermatic/ui-kit/graph` and the styles from
`@kubermatic/ui-kit/graph.css`. Nothing changes if you do not use it.
