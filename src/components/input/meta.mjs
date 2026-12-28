export default {
  title: 'Input',
  summary: 'A single-line form control for text, numbers, dates and files.',
  useWhen: 'short text, email, password, number, date, search, file, or related scalar values',
  avoidWhen: 'the text has several lines; use Textarea',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-label for="email">Email</shadcn-label>
<shadcn-input id="email" type="email" name="email" autocomplete="email" required></shadcn-input>`,
  guide: `## In forms

The input belongs to its form as a native one does. Its value is submitted under \`name\`, a disabled input or fieldset leaves it out, a reset goes back to the \`value\` attribute, and Enter submits by the browser's rules, also when the submit button is a \`shadcn-button\`.

Validation is the native input's: \`required\`, \`type\`, \`pattern\`, \`min\`, \`max\`, \`step\`, \`minlength\` and \`maxlength\`, with the browser's messages. \`setCustomValidity()\`, \`checkValidity()\`, \`reportValidity()\`, \`validity\` and \`validationMessage\` work on the element.

The element gets \`aria-invalid="true"\` and \`data-invalid\` once the value is invalid and the user has changed it or tried to submit, not on page load. Set \`aria-invalid="true"\` yourself for an error that comes from elsewhere.

Listen for the native \`input\` and \`change\` events.`,
  accessibility:
    'Name every input with a `<label>`, a `shadcn-label`, `aria-label` or `aria-labelledby`, and describe it with `aria-describedby`. All of these are set on the element and reach the input inside it. A placeholder is not a label.',
  rules: {
    do: 'Use attributes for initial markup and the `.value` property for live programmatic updates.',
    dont: 'Do not use placeholder text as the only label.',
  },
};
