export default {
  title: 'Calendar',
  summary: 'An accessible single-date calendar with month navigation.',
  useWhen: 'inline date grids, popover content, or custom date-selection UIs',
  avoidWhen: 'a compact labeled form field with validation; use Date Picker',
  category: 'Forms',
  gallery: 'Layout and data',
  example: '<shadcn-calendar value="2026-06-21" month="2026-06" min="2026-01-01" max="2026-12-31"></shadcn-calendar>',
  accessibility: `Dates use ISO \`YYYY-MM-DD\` strings. Arrow keys move between days; Page Up/Down change months. Keep \`min\` and \`max\` synchronized with business rules.`,
  rules: {
    do: `Use ISO \`YYYY-MM-DD\` for \`value\`, \`min\`, and \`max\`; use \`YYYY-MM\` for \`month\`. Listen for \`calendar-change\` and update \`value\` programmatically with the \`.value\` property.`,
    dont: `Do not pass locale-specific display strings as \`value\`; always use ISO dates.`,
  },
  guide: `## ISO dates and live updates

Use ISO \`YYYY-MM-DD\` for \`value\`, \`min\`, and \`max\`, and \`YYYY-MM\` for \`month\`. Listen for \`calendar-change\` and update the selected date through the \`.value\` property or attribute.

\`\`\`js
calendar.addEventListener('calendar-change', (event) => {
  console.log(event.detail.value, event.detail.date);
});

calendar.addEventListener('calendar-month-change', (event) => {
  console.log(event.detail.month);
});
\`\`\``,
};
