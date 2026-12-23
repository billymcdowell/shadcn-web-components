export default {
  title: 'Date Picker',
  summary: 'A form-associated date field with calendar popup and validation.',
  useWhen: 'choosing one date in a form with min/max constraints and native validity reporting',
  avoidWhen: 'an inline calendar grid without a trigger; use Calendar',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field label="Start date" required>
  <shadcn-date-picker name="startDate" placeholder="Pick a date" min="2026-01-01" required></shadcn-date-picker>
</shadcn-field>`,
  accessibility: `Pair with Field or supply an accessible name. The trigger exposes \`aria-haspopup="dialog"\` and \`aria-expanded\`. Validation messages surface through native form validity APIs.`,
  rules: {
    do: `Use ISO \`YYYY-MM-DD\` for \`value\`, \`min\`, and \`max\`. Listen for \`date-picker-change\` and \`date-picker-open-change\`.`,
    dont: 'Do not use Calendar alone when the UI needs a labeled form field with validation.',
  },
};
