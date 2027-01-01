---
'@kubermatic/ui-kit': minor
---

New `Meter` and `Progress` bars.

`Meter` shows how much of a known limit is in use, such as a quota. Pass `valueText` ("12 / 16 vCPU")
so the state does not depend on the colour alone. `Progress` shows a task that is running and will
finish, such as an upload; `value={null}` makes it indeterminate.
