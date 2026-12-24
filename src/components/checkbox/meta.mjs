export default {
  title: 'Checkbox',
  summary: 'A form control for an independent boolean choice.',
  useWhen: 'one or more options that may each be selected independently',
  avoidWhen: 'the choice takes effect immediately and represents on/off state; use Switch',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<form>
  <shadcn-checkbox name="updates" value="yes">Email me updates</shadcn-checkbox>
  <shadcn-button type="submit">Save</shadcn-button>
</form>`,
  guide:
    'The element is a form control. It is submitted under `name` with `value` (default `on`) while checked, `required` blocks the form, and a reset returns it to its `checked` attribute. As on a native checkbox, the attribute stops mattering once the user or a script has changed the box, so bind live state to the `checked` property. `indeterminate` shows a dash until the user clicks.',
  accessibility:
    'The control is a native checkbox. Name it with the text inside the element, a `<label>`, a `shadcn-label`, `aria-label` or `aria-labelledby`. Space toggles it and Enter presses the form’s submit button. The hit area reaches 8px past the box.',
  rules: {
    do: 'Listen for `change`, or read `checked` or the form data.',
    dont: 'Do not use one checkbox to represent a mutually exclusive group.',
  },
};
