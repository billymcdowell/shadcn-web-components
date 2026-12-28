export default {
  title: 'Switch',
  summary: 'A form control that immediately toggles a setting on or off.',
  useWhen: 'binary settings whose effects occur immediately',
  avoidWhen: 'selecting values for later form submission; use Checkbox',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: '<shadcn-switch name="notifications" value="enabled">Notifications</shadcn-switch>',
  guide:
    'The element is a form control. It is submitted under `name` with `value` (default `on`) while on, `required` blocks the form, and a reset returns it to its `checked` attribute. As on a native checkbox, the attribute stops mattering once the user or a script has changed the switch, so bind live state to the `checked` property. `size="sm"` is the small size.',
  accessibility:
    'The control is a native checkbox with the role `switch`. Name it with the text inside the element, a `<label>`, a `shadcn-label`, `aria-label` or `aria-labelledby`. Space and Enter toggle it. The hit area reaches 8px past the track.',
  rules: {
    do: 'Listen for `change`, or read `checked` or the form data. Name the setting, not its state.',
    dont: 'Do not use a switch for a choice that only takes effect when a form is saved; use Checkbox.',
  },
};
