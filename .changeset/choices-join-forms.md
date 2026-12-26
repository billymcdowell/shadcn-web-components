---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Checkbox, Switch, Radio Group and Slider work in forms, and Toggle, Toggle Group
and Button Group follow current shadcn.

**Forms now receive them.** Check every `<form>` that holds a checkbox, switch,
radio group or slider:

- With a `name`, each is submitted: a checkbox or switch as `value` when checked,
  a radio group once under its own `name`, a slider with every thumb's value.
  Remove hidden fields or submit code that copied the value.
- `value` of a checkbox, switch or radio is `on` by default, as on a native one.
- `required` blocks submission, a reset goes back to the attributes, and a
  disabled `<fieldset>` disables them.
- The `checked` attribute is the default a reset returns to. Once the user or a
  script has changed the box, changing the attribute does nothing: set the
  `checked` property.

**Keys changed.**

- Enter no longer toggles a checkbox or selects a radio. It presses the form's
  submit button. A switch still toggles.
- A radio group is one Tab stop, and arrows move and select. In a toggle group,
  arrows move the focus. Both follow right to left.

**Looks changed.** The switch is 32 by 18.4px, with `size="sm"`. The slider's
thumb and track are thinner. A toggle is 32px high with 10px corners, and `sm`
and `lg` are new, as is `variant="outline"`. Items of a toggle group are 8px
apart; set `spacing="0"` to join them as before. A button group has 10px outer
corners. Its `--button-group-gap` now does what it says.

**Parts changed.** `::part(checkbox)`, `::part(switch)` and `::part(radio)` are
now the native inputs. Recheck overrides.

**Removed.** `inputElement` of a checkbox, and `trackElement` and `thumbElement`
of a slider, which were there for the components themselves.

New:

- `indeterminate` on a checkbox.
- A slider takes several thumbs (`value="20,80"` or an array), `orientation`,
  `thumb-labels` and `getValueText`.
- `shadcn-toggle-group-item`, with `variant`, `size`, `spacing`, `orientation`
  and `disabled` set on the group.
- `shadcn-button-group-text` and `shadcn-button-group-separator`. A button group
  also joins inputs, input groups, native selects and the button in a dropdown
  menu or popover trigger, and takes button groups inside it.
- Labels, `aria-label` and `aria-describedby` on the element name and describe
  the control inside. A `<legend>` names a radio group.
- `toggle-pressed-change`, `toggle-group-value-change` and native `input` and
  `change` events. A `preventDefault()` on the first two keeps the state.

Deprecated, still working:

| Deprecated | Use |
| --- | --- |
| `checkbox-change`, `switch-change` | `change` |
| `radio-change`, `radio-group-change` | `change` on the group |
| `slider-change` | `input`, or `change` once a drag ends |
| `toggle-change` | `toggle-pressed-change` |
| `toggle-group-change` | `toggle-group-value-change` |
| `shadcn-toggle` in a toggle group | `shadcn-toggle-group-item` |
| `required` on `shadcn-radio` | `required` on the group |
