---
'@kubermatic/ui-kit': minor
---

`KeyValueEditor` no longer loses focus after every character typed into a key.

It can also show validation errors. Pass `errors`, an array that lines up with `value`, to mark the key
or value of a row as invalid with a message below it.
