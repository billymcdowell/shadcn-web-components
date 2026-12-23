export default {
  title: 'Textarea',
  summary: 'A multi-line text form control.',
  useWhen: 'messages, descriptions, notes, or other free-form prose',
  avoidWhen: 'short single-line values; use Input',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field label="Message">
  <shadcn-textarea name="message" rows="5" maxlength="500"></shadcn-textarea>
</shadcn-field>`,
  rules: {
    do: `Use \`.value\` for live programmatic updates and \`textarea-change\` for user edits.`,
    dont: 'Do not use placeholder text as the only label.',
  },
};
