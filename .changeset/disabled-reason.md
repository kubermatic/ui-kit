---
'@kubermatic/ui-kit': minor
---

`Button` and `MenuItem` take a `disabledReason`. It disables them and shows the reason in a tooltip,
for example when the user lacks a permission.

```tsx
<Button disabledReason={canEdit ? undefined : 'You need the editor role.'}>Edit</Button>
```

A tooltip around a `disabled` button never opens, because such a button takes neither focus nor
pointer. If you wrapped it in a `<span>` to work around that, use this prop instead.
