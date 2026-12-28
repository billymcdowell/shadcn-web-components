export default {
  title: 'Toggle Group',
  summary: 'A coordinated group of single- or multiple-selection toggles.',
  useWhen: 'compact toolbar choices or segmented selection',
  avoidWhen: 'options need long labels or explanation; use Radio Group or Checkbox',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-toggle-group value="center" aria-label="Alignment">
  <shadcn-toggle-group-item value="left">Left</shadcn-toggle-group-item>
  <shadcn-toggle-group-item value="center">Center</shadcn-toggle-group-item>
  <shadcn-toggle-group-item value="right">Right</shadcn-toggle-group-item>
</shadcn-toggle-group>`,
  guide:
    'Give each item a `value`. With `type="multiple"`, `value` is a comma-separated list and `values` is the same as an array. A user’s press fires `toggle-group-value-change` before the value changes; `preventDefault()` keeps the selection, and setting the value from a script fires nothing.\n\nItems are 0.5rem apart. `spacing` sets the gap in steps of 0.25rem, and `spacing="0"` joins them. `orientation`, `variant`, `size` and `disabled` on the group apply to every item. It is not part of a form’s data.',
  accessibility:
    'Name the group with `aria-label` or `aria-labelledby`, and icon-only items with `aria-label`. The group is one Tab stop; arrows, Home and End move the focus and Space or Enter presses.',
  rules: {
    do: 'Listen for `toggle-group-value-change` on the group, or read `value`.',
    dont: 'Do not use it for a form field that has to be submitted; use Radio Group or checkboxes.',
  },
};
