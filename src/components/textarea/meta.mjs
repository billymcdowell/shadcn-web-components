export default {
  title: 'Textarea',
  summary: 'A multi-line text form control.',
  useWhen: 'messages, descriptions, notes, or other free-form prose',
  avoidWhen: 'the value is short and has one line; use Input',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field>
  <shadcn-field-label>Message</shadcn-field-label>
  <shadcn-textarea name="message" rows="5" maxlength="500"></shadcn-textarea>
</shadcn-field>`,
  accessibility:
    'Name it with a `<label>`, a `shadcn-label`, a `shadcn-field` label, `aria-label` or `aria-labelledby`.',
  guide: `## Size

The textarea grows with its content where the browser supports \`field-sizing: content\`. Without it, the box keeps its starting height and scrolls, and the user can resize it by hand. \`rows\` sets the height it starts at; \`--textarea-min-height\` sets it when there are no rows. To stop it growing, set \`max-height\` on \`::part(textarea)\`.`,
  rules: {
    do: 'Use `.value` for live programmatic updates and `input` or `change` for user edits.',
    dont: 'Do not use placeholder text as the only label.',
  },
};
