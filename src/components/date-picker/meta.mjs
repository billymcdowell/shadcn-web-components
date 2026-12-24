export default {
  title: 'Date Picker',
  summary: 'A form field that opens a calendar, for one date or a range.',
  useWhen: 'choosing a date or a range in a form, with min, max and required validation',
  avoidWhen: 'a month grid that stays on the page; use Calendar',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field label="Start date" required>
  <shadcn-date-picker name="startDate" min="2026-01-01" required></shadcn-date-picker>
</shadcn-field>`,
  accessibility: `Name it with \`shadcn-field\`, \`<label>\`, \`shadcn-label\`, \`aria-label\` or \`aria-labelledby\`; otherwise it is named by \`choose-label\`.

The button is a combobox that opens a dialog: its name is the label and its value is the date. With \`editable\`, the text field carries the name, and a button beside it opens the calendar. ArrowDown opens it from either. Focus moves to the chosen day, or today, and returns when it closes. The calendar's keys are those of Calendar.`,
  rules: {
    do: `Use \`YYYY-MM-DD\` for \`value\`, \`min\` and \`max\`. Listen for \`change\`, as on a native field.`,
    dont: `Do not set \`value\` to text in the locale's form, or expect it from the form: it is always \`YYYY-MM-DD\`.`,
  },
  guide: `## Values and forms

In \`single\` mode \`value\` is \`YYYY-MM-DD\`. In \`range\` mode it is an ISO 8601 interval, \`2026-06-08/2026-06-12\`, and \`range\` reads and writes it as \`{ from, to }\`.

\`\`\`html
<form>
  <shadcn-date-picker name="arrival" value="2026-06-08"></shadcn-date-picker>
  <shadcn-date-picker name="stay" mode="range" value="2026-06-08/2026-06-12"></shadcn-date-picker>
</form>
\`\`\`

The form receives \`arrival=2026-06-08\` and \`stay=2026-06-08/2026-06-12\`: one entry per picker. Split a range at the \`/\` on the server. An empty, unfinished or unreadable value is submitted as an empty string. A reset goes back to the \`value\` attribute.

The picker fires \`input\` and \`change\` as a native field does. A script that sets \`value\` fires nothing. \`date-picker-open-change\` fires before a user action opens or closes it, with \`{ open, reason }\`; \`preventDefault()\` keeps it as it is. \`date-picker-change\` is deprecated.

In \`range\` mode the popover stays open until the last day is chosen. Closed before that, the field is invalid.

## Typing

\`editable\` gives a text field with a button for the calendar, for single dates.

\`\`\`html
<shadcn-date-picker editable locale="en-GB" placeholder="DD/MM/YYYY"></shadcn-date-picker>
\`\`\`

It reads what the locale writes, in numbers or with month names, and \`2026-06-21\`. A two-digit year is read as the one within 80 years back or 20 ahead. The year is required. Text that is not a date stays in the field, \`value\` is empty and the field is invalid.

## Validation

\`required\`, \`min\` and \`max\` work as on a native date field, and their messages are the browser's own. The other messages are attributes to translate: \`invalid-message\`, \`incomplete-message\`, \`range-length-message\` and \`unavailable-message\`. \`setCustomValidity()\` adds your own.

## Presets and footer

Elements in the \`presets\` slot are shown beside the calendar. A press on one with \`data-value\` chooses it and closes the picker. Dates are plain dates, so work them out from the user's own calendar, not from \`toISOString()\`.

\`\`\`html
<shadcn-date-picker>
  <shadcn-button slot="presets" variant="ghost" data-value="2026-06-10">Today</shadcn-button>
  <shadcn-button slot="presets" variant="ghost" data-value="2026-06-17">In a week</shadcn-button>
</shadcn-date-picker>
\`\`\`

## Calendar options

\`min\`, \`max\`, \`disabled-dates\`, \`disabled-days-of-week\`, \`isDateDisabled\`, \`caption-layout\`, \`number-of-months\`, \`week-starts-on\`, \`show-week-number\`, \`fixed-weeks\`, \`min-days\`, \`max-days\`, \`exclude-disabled\`, \`modifiers\` and \`dayContent\` mean what they do on Calendar.`,
};
