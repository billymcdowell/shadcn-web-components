---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Textarea, Native Select and Input OTP work in forms as native controls do. Label
and Field name the control they belong to. Label, Textarea, Native Select,
Field, Input Group and Input OTP look like current shadcn.

**Forms now receive them.** Check every `<form>` that holds a
`shadcn-textarea`, `shadcn-native-select` or `shadcn-input-otp`:

- With a `name`, a textarea and a select are submitted. Remove hidden fields or
  submit code that copied their values.
- A reset returns each to its starting value: a textarea and a code to the
  `value` attribute, a select to the `value` attribute, the `selected` option or
  the first one. A code used to reset to empty.
- `required` blocks submission, and so does `minlength` on a textarea, as on
  native controls. A required code must be complete. `invalid` on a code blocks
  submission.
- Enter in a code submits the form.
- A disabled `<fieldset>` disables them.

**Behaviour changed.**

- A native select's `value` is the option it shows from the start. It was `''`
  until the user chose one.
- A code's `value` keeps only the characters `mode` and `pattern` allow. An
  unset `length` is no longer reflected to the attribute.
- A label now names a native control as well as focusing it, by setting
  `aria-labelledby` or `aria-label` on the control.
- A field names its control with its label and describes it with its description
  and error, by setting `aria-*` attributes on the control. This includes the
  `label`, `helper` and `error` attributes. `required` on a field only draws an
  asterisk; set it on the control too.

**Sizes and looks changed.** Recheck layouts and overrides.

- A textarea starts 4rem high and grows with its content in browsers that
  support `field-sizing: content`. Elsewhere it keeps its starting height and
  scrolls. `rows` sets the smallest height.
- A native select is as wide as its longest option, not full width; set
  `width: 100%` to fill. It is 32px high.
- Text in a textarea is 16px below 768px and 14px above.
- An input group is one bordered box. Prefixes and suffixes no longer have a
  muted background.
- Code slots are 2rem, not 2.5rem. `--input-otp-slot-size` still sets them.
- A label inherits its text colour and is muted beside a disabled control.

New:

- Native select: `size="sm"`, `<optgroup>` children, and options that stay in
  sync when changed. To change the selection, set `value` on the select, not
  `selected` on an option.
- Field: `shadcn-field-label`, `-description`, `-error`, `-group`, `-set`,
  `-legend`, `-content`, `-title` and `-separator`, `orientation` (`vertical`,
  `horizontal`, `responsive`), `invalid`, and `errors` on the error.
- Input group: `shadcn-input-group-addon`, `-button`, `-text`, `-input` and
  `-textarea`.
- Input OTP: `shadcn-input-otp-group`, `-slot` and `-separator`, `pattern`,
  `autocomplete`, `incomplete-message` and `invalid-message`. Markup without the
  parts still works.

Deprecated, still working:

| Deprecated | Use |
| --- | --- |
| `textarea-change` | `input` |
| `textarea-focus`, `textarea-blur` | `focus`, `blur` |
| `error` on a textarea | `aria-invalid="true"` or `setCustomValidity()` |
| `select-change` | `change` |
| `input-otp-change` | `input` |
