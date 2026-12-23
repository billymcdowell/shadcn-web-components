export default {
  title: 'Input',
  summary: 'A single-line text-like form control.',
  useWhen: 'short text, email, password, number, search, or related scalar values',
  avoidWhen: 'multi-line prose; use Textarea',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field label="Email" required>
  <shadcn-input type="email" name="email" autocomplete="email" required></shadcn-input>
</shadcn-field>`,
  rules: {
    do: `Use the reflected attributes for initial markup and the \`.value\` property for live programmatic updates.`,
    dont: 'Do not use placeholder text as the only label.',
  },
};
