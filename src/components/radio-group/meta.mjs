export default {
  title: 'Radio Group',
  summary: 'A form control for choosing exactly one option from a visible set.',
  useWhen: 'a small set of mutually exclusive options that benefit from comparison',
  avoidWhen: 'zero or multiple options may be selected; use Checkbox',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<form>
  <shadcn-radio-group name="plan" value="pro" aria-label="Plan" required>
    <shadcn-radio value="free">Free</shadcn-radio>
    <shadcn-radio value="pro">Pro</shadcn-radio>
  </shadcn-radio-group>
</form>`,
  guide:
    'The group is the form control: it submits the chosen `value` under `name`, `required` blocks the form, and a reset returns to the `value` attribute or, without one, to the radio marked `checked`. `orientation="horizontal"` lays the radios in a row. Radios can sit inside your own layout elements within the group.',
  accessibility:
    'Name the group with `aria-label`, `aria-labelledby`, a `<label>`, a `shadcn-label` or a fieldset `<legend>`, and each radio with its text, a label or `aria-label`. The group is one Tab stop; the arrow keys move and select, following the text direction, and skip disabled radios.',
  rules: {
    do: 'Listen for `change` on the group, or read its `value` or the form data.',
    dont: 'Do not use `shadcn-radio` outside a group.',
  },
};
