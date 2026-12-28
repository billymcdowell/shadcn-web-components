---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Button and Input work in forms as native controls do, and look like current shadcn.

**Forms now receive them.** Check every `<form>` that holds a `shadcn-button` or
`shadcn-input`:

- An input with a `name` is submitted, and a reset returns it to its `value`
  attribute. Remove hidden fields or submit code that copied the value.
- `type="submit"` submits and `type="reset"` resets. Remove click listeners that
  called `requestSubmit()` for them, or the form submits twice.
- Enter in an input submits by the browser's rules.
- `required`, `pattern`, `type="email"` and the rest block submission.
- In the `submit` listener, `event.submitter` is a hidden native button with the
  same `name` and `value`, not the `shadcn-button`.
- A disabled `<fieldset>` disables them.

The default button `type` is still `button`.

**Sizes and looks changed.** The default button and the input are 32px high.
`xs`, `icon-xs`, `icon-sm` and `icon-lg` are new. Input text is 16px below
768px and 14px above. The link variant is underlined only on hover. A button is
now as wide as a flex column that stretches its children, as a native button
is; set `align-self: flex-start` to keep it narrow. Recheck layouts and
overrides.

New:

- `href`, `target`, `rel` and `download` on a button render a link.
- `data-icon="inline-start"` or `"inline-end"` on a button icon.
- `aria-label`, `aria-labelledby`, `aria-describedby` and labels on the element
  name the control inside, and so do `aria-expanded`, `aria-haspopup`,
  `aria-pressed` and `aria-controls` (the last needs a browser with ARIA element
  references).
- Inputs take `min`, `max`, `step`, `minlength`, `maxlength`, `pattern`,
  `inputmode`, `list`, `readonly`, `spellcheck`, `enterkeyhint`, `accept` and
  `multiple`, the types `date`, `time`, `datetime-local`, `month`, `week` and
  `file`, and the native selection and validation members.
- Clicking a `shadcn-label`, or a `<label>`, focuses or activates the element.

Deprecated, still working:

| Deprecated | Use |
| --- | --- |
| `button-click` | `click` |
| `input-change` | `input` |
| `input-focus`, `input-blur` | `focus`, `blur` |
| `error` on an input | `aria-invalid="true"` or `setCustomValidity()` |
