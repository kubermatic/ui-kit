---
'@kubermatic/ui-kit': minor
---

New `FormDialog`: a dialog with one form, a cancel and a submit button.

Pass the submit handler of your form library as `onSubmit` and the fields as children. While `busy`,
the dialog cannot be closed or submitted again. For "are you sure" there is still `ConfirmDialog`.
