export default {
  title: 'Label',
  summary: 'A visible label associated with a form control.',
  useWhen: 'naming a control when Field is unnecessary',
  avoidWhen: 'displaying general text or headings',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-label for="display-name">Display name</shadcn-label>
<shadcn-input id="display-name" name="displayName"></shadcn-input>`,
  accessibility:
    'Point `for` at the control’s `id`, or put the control inside the label. Native and shadcn controls take their name from it. An `aria-label` or `aria-labelledby` on the control wins over the label.',
  rules: {
    do: 'Give the control an `id` and point `for` at it; both must be in the same document or shadow root.',
    dont: 'Do not label a group of controls with one label; use `shadcn-field-set` and a legend.',
  },
};
