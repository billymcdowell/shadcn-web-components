---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Calendar and Date Picker are rebuilt with the current shadcn look, ranges and
full keyboard and form behaviour.

**New**

- `mode="multiple"` and `mode="range"` on Calendar, `mode="range"` on Date
  Picker, with `min-days`, `max-days` and `exclude-disabled`.
- Several months, month and year dropdowns (`caption-layout`), week numbers,
  `fixed-weeks`, `button-variant`, and own content in a day (`dayContent`,
  `modifiers`).
- `disabled-dates`, `disabled-days-of-week` and `isDateDisabled`.
- `editable` on Date Picker: a text field that reads dates as the locale writes
  them. Slots `presets` and `footer`.
- `calendar-value-change`, `calendar-month-change` and
  `date-picker-open-change` fire before a user's change and can be cancelled.
  Date Picker fires `input` and `change`, and `setCustomValidity()` works.

**What you must do**

- **Check the first day of the week.** It now comes from the locale; it was
  Sunday. Set `week-starts-on="0"` for the old order.
- **Set `fixed-weeks` if the height must not change.** A month was always six
  rows; it now has as many as it needs.
- **Set `required` if a second press must not clear a date.** Pressing the chosen
  day again now clears it.
- **Do not expect events from scripts.** `calendar-month-change` and
  `date-picker-open-change` fire only for user actions.
- **Read `value` from the property of Date Picker.** The `value` attribute is now
  the value a form reset goes back to, and no longer follows the choice.
- **Check styles of the calendar.** A day is 1.75rem, not 2.25rem
  (`--calendar-cell-size`), and the background is transparent
  (`--calendar-background`).

**Behaviour**

- Dates are plain calendar dates in the Gregorian calendar; no time zone or
  daylight saving change can move them.
- `min` and `max` also limit the months that can be reached.
- A disabled day has `aria-disabled` instead of `disabled`, and the arrow keys
  pass over it. The arrow keys follow the text direction.
- Date Picker validates as a native date field does, returns focus when it
  closes, and can be named by `shadcn-field` and labels.
- A range is submitted as one entry, `2026-06-08/2026-06-12`.

**Deprecated**

- `calendar-change`. Use `calendar-value-change`.
- `date-picker-change`. Use `change`.
