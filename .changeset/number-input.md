---
'@kubermatic/ui-kit': minor
---

New `NumberInput`: a number field with step buttons, for replica counts, ports and sizes.

Use it instead of `<Input type="number">`, which changes its value when the page is scrolled over a
focused field. The value is `number | null`. A typed value outside `min`/`max` is clamped on blur;
pass `allowOutOfRange` if your schema should report it instead.
