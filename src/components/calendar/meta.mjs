export default {
  title: 'Calendar',
  summary: 'A month grid for choosing one date, several dates or a range.',
  useWhen: 'choosing dates from a grid that stays on the page, or inside your own popover or dialog',
  avoidWhen: 'a labelled form field with validation; use Date Picker',
  category: 'Forms',
  gallery: 'Layout and data',
  example: '<shadcn-calendar mode="range" value="2026-06-08/2026-06-12" number-of-months="2" aria-label="Stay"></shadcn-calendar>',
  accessibility: `The month is an ARIA grid with one Tab stop. Arrow keys move by day and week, following the text direction. Home and End go to the start and end of the week, Page Up and Page Down change the month, and with Shift the year. Moving past the edge changes the month and keeps focus.

Each day is named by its full date, followed by the word for today and "selected" where they apply. The month is announced when it changes. A disabled day cannot be chosen, and the arrow keys pass over it.

Name the calendar with \`aria-label\` or \`aria-labelledby\`; otherwise it is named by the month shown. Translate \`previous-label\`, \`next-label\`, \`month-select-label\`, \`year-select-label\`, \`week-number-label\` and \`selected-label\` with the page.`,
  rules: {
    do: `Pass plain dates as \`YYYY-MM-DD\` strings. Listen for \`calendar-value-change\`, or read \`value\` in \`calendar-change\`.`,
    dont: `Do not pass \`Date\` objects, timestamps or formatted text as dates. Do not build a date with \`new Date('2026-06-21')\`: that is midnight UTC, the day before in much of the world.`,
  },
  guide: `## Values

A date is a plain calendar date, \`YYYY-MM-DD\`, with no time and no time zone. How \`value\` is written depends on \`mode\`:

| \`mode\` | Attribute | Property |
| --- | --- | --- |
| \`single\` (default) | \`value="2026-06-21"\` | \`value = '2026-06-21'\` |
| \`multiple\` | \`value="2026-06-08 2026-06-12"\` | \`dates = ['2026-06-08', '2026-06-12']\` |
| \`range\` | \`value="2026-06-08/2026-06-12"\` | \`range = { from: '2026-06-08', to: '2026-06-12' }\` |

\`value\` reads and writes the same string as the attribute in every mode. \`dates\` and \`range\` are other views of it. A range with no last day yet is its first day alone. \`month\` is \`YYYY-MM\`.

## Events

A user action fires \`calendar-value-change\` or \`calendar-month-change\` before anything changes; \`preventDefault()\` keeps things as they are. Setting a property from a script fires nothing.

\`\`\`js
calendar.addEventListener('calendar-value-change', (event) => {
  const { value, date } = event.detail; // the value about to be set, and the day pressed
});
\`\`\`

\`calendar-change\` is deprecated. It still fires after every choice, with \`{ value, date }\` where \`date\` is a \`Date\` at local midnight.

## Choosing

In \`single\` mode a press on the chosen day clears it, unless \`required\`. In \`range\` mode the first press starts a range, the second ends it, and a press on a finished range starts a new one. \`min-days\` and \`max-days\` limit the length, counting both ends; a press outside the limits starts again from that day.

\`min\` and \`max\` limit the dates and the months that can be reached. \`disabled-dates\` takes a list, \`disabled-days-of-week\` takes numbers from 0 (Sunday) to 6, and \`isDateDisabled\` takes a function. A range may run over a disabled day unless \`exclude-disabled\` is set.

\`\`\`js
calendar.isDateDisabled = (date) => bookedDates.has(date);
\`\`\`

## Months

\`number-of-months\` shows several side by side from 768px wide, stacked below that. \`caption-layout\` turns the heading into \`dropdown\`, \`dropdown-months\` or \`dropdown-years\`. The year list runs from 100 years back to 10 ahead, or between \`min\` and \`max\`.

The week starts where the locale puts it unless \`week-starts-on\` is set. Dates are always in the Gregorian calendar, with the locale's names and numerals.

## Content in a day

\`dayContent\` returns content to show under a day's number, such as a price. It is added to the day's name. \`modifiers\` names sets of days, each of which gets a part called \`day-<name>\`.

\`\`\`js
import { html } from 'lit';

calendar.dayContent = ({ date, outside }) => (outside ? '' : html\`\${prices[date]}\`);
calendar.modifiers = { booked: ['2026-06-12', '2026-06-13'] };
\`\`\`

\`\`\`css
shadcn-calendar::part(day-booked) {
  text-decoration: line-through;
}

shadcn-calendar {
  --calendar-cell-size: 3rem;
}
\`\`\``,
};
