export default {
  title: 'Field',
  summary: 'A form-field wrapper for labels, help text, and validation errors.',
  useWhen: 'giving a control a consistent accessible presentation and validation context',
  avoidWhen: 'laying out unrelated prose or controls',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field label="Email" helper="We will never share it." required>
  <shadcn-input type="email" name="email" required></shadcn-input>
</shadcn-field>`,
};
