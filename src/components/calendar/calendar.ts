import { css, html, LitElement, nothing } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { isRtl } from '../_internal/direction.js';
import { NamingController } from '../_internal/naming.js';
import { printedStyle } from '../_internal/state-styles.js';
import '../button/button.js';
import type { ButtonVariant } from '../button/button.js';
import {
  addDays,
  addMonths,
  addToMonth,
  daysBetween,
  endOfWeek,
  formatParts,
  formatRangeValue,
  isBlocked,
  isDate,
  isMonth,
  monthOf,
  parseDate,
  parseDates,
  parseRange,
  startOfWeek,
  today,
  toLocalDate,
  weekNumber,
  type DateRange,
  type Weekday,
} from './date.js';
import {
  firstDayOfWeek,
  formatDate,
  formatNumber,
  monthName,
  resolveLocale,
  todayName,
  weekdayName,
  yearComesFirst,
} from './locale.js';

export type CalendarMode = 'single' | 'multiple' | 'range';
export type CalendarCaptionLayout = 'label' | 'dropdown' | 'dropdown-months' | 'dropdown-years';

/** What `dayContent` is told about a day. */
export interface CalendarDayInfo {
  /** The day, `YYYY-MM-DD`. */
  date: string;
  /** Its number in the month. */
  day: number;
  /** Whether it belongs to the month before or after the one shown. */
  outside: boolean;
  today: boolean;
  selected: boolean;
  disabled: boolean;
  rangeStart: boolean;
  rangeMiddle: boolean;
  rangeEnd: boolean;
}

export interface CalendarValueChangeDetail {
  /** What the value is about to be. */
  value: string;
  /** The day that was pressed. */
  date: string;
}

export interface CalendarChangeDetail {
  value: string;
  /** The day that was pressed, at local midnight. */
  date: Date;
}

export interface CalendarMonthChangeDetail {
  /** The first month about to be shown, `YYYY-MM`. */
  month: string;
  date: Date;
}

/** Days named in a list, or picked out by a function. */
export type CalendarModifier = readonly string[] | ((date: string) => boolean);

const datesConverter = {
  fromAttribute: (value: string | null): string[] => parseDates(value),
  toAttribute: (value: string[]): string => value.join(' '),
};

const weekdaysConverter = {
  fromAttribute: (value: string | null): Weekday[] =>
    (value ?? '')
      .split(/[\s,]+/)
      .filter((each) => /^[0-6]$/.test(each))
      .map(Number),
  toAttribute: (value: Weekday[]): string => value.join(' '),
};

const optionalNumber = {
  fromAttribute: (value: string | null): number | undefined =>
    value === null || value.trim() === '' || Number.isNaN(Number(value)) ? undefined : Number(value),
};

const chevron = (path: string) => html`<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d=${path} />
</svg>`;

/** The dates of the weeks that show `month`. */
function weeksOf(month: string, weekStartsOn: Weekday, fixed: boolean): string[][] {
  const first = `${month}-01`;
  const weeks: string[][] = [];
  let start = startOfWeek(first, weekStartsOn);
  while (fixed ? weeks.length < 6 : start <= first || monthOf(start) === month) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)));
    start = addDays(start, 7);
  }
  return weeks;
}

/**
 * A month, or several, to choose days from. Dates are plain calendar dates
 * written `YYYY-MM-DD`, with no time and no time zone.
 *
 * `value` holds what is chosen, as an attribute and as a property:
 *
 * - `mode="single"`: one date, `2026-06-21`.
 * - `mode="multiple"`: dates separated by spaces, `2026-06-03 2026-06-10`. Also
 *   the `dates` array.
 * - `mode="range"`: an ISO 8601 interval, `2026-06-08/2026-06-12`, or only the
 *   first day while the last is not chosen. Also the `range` object.
 *
 * A choice the user makes fires `calendar-value-change` first. A script setting
 * a property fires nothing.
 *
 * Arrow keys move by day and week, Home and End to the ends of the week, Page Up
 * and Page Down by month and with Shift by year. Days that cannot be chosen are
 * passed over.
 *
 * @element shadcn-calendar
 *
 * @slot footer - Content under the months.
 *
 * @fires {CustomEvent<CalendarValueChangeDetail>} calendar-value-change - Before
 * a press changes the value. Cancelable.
 * @fires {CustomEvent<CalendarMonthChangeDetail>} calendar-month-change - Before
 * the user moves to another month. Cancelable.
 * @fires {CustomEvent<CalendarChangeDetail>} calendar-change - Deprecated: use
 * `calendar-value-change`. After a day is pressed.
 *
 * @csspart calendar - The box around everything.
 * @csspart months - The box around the months.
 * @csspart month - One month.
 * @csspart caption - The heading of a month, or its dropdowns.
 * @csspart previous - The button for the month before.
 * @csspart next - The button for the month after.
 * @csspart weekday - A column heading.
 * @csspart week - A row of days.
 * @csspart week-number - The number at the start of a row.
 * @csspart day - A day's button. It also has `day-today`, `day-outside`,
 * `day-selected`, `day-range-start`, `day-range-middle`, `day-range-end`,
 * `day-disabled` and `day-<modifier>` when they apply.
 * @csspart day-content - What `dayContent` put under the number.
 * @csspart footer - The box around the `footer` slot.
 *
 * @cssprop --calendar-cell-size - Width and height of a day. Default 1.75rem.
 * @cssprop --calendar-cell-radius - Corner radius of a day.
 * @cssprop --calendar-background - Background colour. Default transparent.
 */
@customElement('shadcn-calendar')
export class Calendar extends LitElement {
  static override styles = css`
    :host {
      --_cell: var(--calendar-cell-size, var(--spacing-7));
      --_radius: var(--calendar-cell-radius, var(--radius-md));
      display: inline-block;
      color: var(--foreground);
      font-family: var(--font-sans);
    }

    :host([hidden]) {
      display: none;
    }

    .calendar {
      box-sizing: border-box;
      width: fit-content;
      padding: var(--spacing-2);
      background: var(--calendar-background, transparent);
    }

    .months {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--spacing-4);
    }

    @media (min-width: 768px) {
      .months {
        flex-direction: row;
      }
    }

    .nav {
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      display: flex;
      justify-content: space-between;
      pointer-events: none;
    }

    .nav shadcn-button {
      pointer-events: auto;
    }

    .nav shadcn-button::part(button) {
      width: var(--_cell);
      height: var(--_cell);
      border-radius: var(--calendar-cell-radius, var(--radius-lg));
    }

    .nav shadcn-button:dir(rtl) svg {
      rotate: 180deg;
    }

    .month {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-4);
    }

    .caption {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1-5);
      height: var(--_cell);
      padding-inline: var(--_cell);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      white-space: nowrap;
      -webkit-user-select: none;
      user-select: none;
    }

    .dropdown {
      position: relative;
      border: 1px solid transparent;
      border-radius: var(--_radius);
    }

    .dropdown:focus-within {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      border-color: var(--ring);
      box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .dropdown select {
      position: absolute;
      inset: 0;
      width: 100%;
      margin: 0;
      opacity: 0;
      font: inherit;
      cursor: pointer;
    }

    .dropdown option {
      background-color: Canvas;
      color: CanvasText;
    }

    .dropdown-label {
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
      box-sizing: border-box;
      height: var(--spacing-6);
      padding-inline: var(--spacing-1-5) var(--spacing-1);
    }

    .dropdown-label svg {
      width: 0.875rem;
      height: 0.875rem;
      color: var(--muted-foreground);
    }

    .row {
      display: grid;
      grid-template-columns: repeat(7, var(--_cell));
    }

    .numbered .row {
      grid-template-columns: repeat(8, var(--_cell));
    }

    .week {
      margin-block-start: var(--spacing-2);
    }

    .weekday,
    .week-number {
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--muted-foreground);
      font-size: 0.8rem;
      font-weight: var(--font-normal);
      line-height: 1.25rem;
      -webkit-user-select: none;
      user-select: none;
    }

    .cell {
      position: relative;
      width: var(--_cell);
      height: var(--_cell);
      border-radius: var(--_radius);
    }

    .cell.today:not(.selected) {
      background: var(--muted);
    }

    /* The ends reach under the middle of the range. */
    .cell.range-start {
      background: var(--muted);
      border-start-end-radius: 0;
      border-end-end-radius: 0;
    }

    .cell.range-end {
      background: var(--muted);
      border-start-start-radius: 0;
      border-end-start-radius: 0;
    }

    .day {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1);
      box-sizing: border-box;
      width: var(--_cell);
      height: var(--_cell);
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--calendar-cell-radius, var(--radius-lg));
      background: transparent;
      color: var(--foreground);
      font: inherit;
      font-size: var(--font-size-sm);
      line-height: 1;
      cursor: pointer;
      -webkit-user-select: none;
      user-select: none;
    }

    @media (hover: hover) {
      .day:not([aria-disabled='true']):hover {
        background: light-dark(var(--muted), color-mix(in oklab, var(--muted) 50%, transparent));
      }
    }

    .day.outside {
      color: var(--muted-foreground);
    }

    .day.selected,
    .day.selected:not([aria-disabled='true']):hover {
      background: var(--primary);
      color: var(--primary-foreground);
      border-radius: var(--_radius);
      ${printedStyle}
    }

    .day.range-middle,
    .day.range-middle:not([aria-disabled='true']):hover {
      background: var(--muted);
      color: var(--foreground);
      border-radius: 0;
    }

    /* A range that runs on to another row is rounded where it breaks. */
    .cell:first-child .day.range-middle,
    .week-number + .cell .day.range-middle {
      border-start-start-radius: var(--_radius);
      border-end-start-radius: var(--_radius);
    }

    .cell:last-child .day.range-middle {
      border-start-end-radius: var(--_radius);
      border-end-end-radius: var(--_radius);
    }

    .day[aria-disabled='true'] {
      opacity: 0.5;
      cursor: default;
    }

    .day[aria-disabled='true']:not(.selected) {
      color: var(--muted-foreground);
    }

    .day:focus-visible {
      z-index: 1;
      outline: 2px solid transparent;
      box-shadow:
        0 0 0 1px var(--ring),
        0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .content {
      font-size: var(--font-size-xs);
      opacity: 0.7;
    }

    .footer {
      padding-block-start: var(--spacing-2);
    }

    .footer[hidden] {
      display: none;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    /* Forced colours drop backgrounds, which say what is chosen. */
    @media (forced-colors: active) {
      .day.selected {
        forced-color-adjust: none;
        background: Highlight;
        color: HighlightText;
      }
    }
  `;

  private _value = '';
  private _month = '';
  /** The day the keyboard or a press was last on. */
  @state() private _focused = '';
  @state() private _hasFooter = false;

  @query('.status') private _status!: HTMLElement | null;

  /** How many days can be chosen: one, any number, or a first and a last. */
  @property({ type: String, reflect: true }) mode: CalendarMode = 'single';

  /** What is chosen; see the element's description for the form each mode takes. */
  @property({ type: String, reflect: true })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    this._value = value ?? '';
  }

  /**
   * The first month shown, `YYYY-MM`. Until the user moves, or a script sets it,
   * it follows the value, else today.
   */
  @property({ type: String, reflect: true })
  get month(): string {
    return this._month || this._defaultMonth();
  }

  set month(month: string) {
    this._month = isMonth(month) ? month : '';
  }

  /** The day marked as today, `YYYY-MM-DD`. Default: the user's own date. */
  @property({ type: String }) today = '';

  /** Earliest day that can be chosen or moved to, `YYYY-MM-DD`. */
  @property({ type: String }) min = '';

  /** Latest day that can be chosen or moved to, `YYYY-MM-DD`. */
  @property({ type: String }) max = '';

  /** Days that cannot be chosen. As an attribute, separated by spaces or commas. */
  @property({ attribute: 'disabled-dates', converter: datesConverter }) disabledDates: string[] = [];

  /** Weekdays that cannot be chosen, 0 for Sunday to 6. As an attribute, `"0 6"`. */
  @property({ attribute: 'disabled-days-of-week', converter: weekdaysConverter }) disabledWeekdays: Weekday[] = [];

  /** Says whether a day cannot be chosen. */
  @property({ attribute: false }) isDateDisabled?: (date: string) => boolean;

  /** Content shown under a day's number, such as a price. It also describes the day. */
  @property({ attribute: false }) dayContent?: (day: CalendarDayInfo) => unknown;

  /** Sets of days to style: each adds the part `day-<name>` to its days. */
  @property({ attribute: false }) modifiers: Record<string, CalendarModifier> = {};

  /** Language of the names and numerals, and of the first day of the week. Default: the browser's. */
  @property({ type: String }) locale = '';

  /** First day of the week, 0 for Sunday to 6. Default: as the locale has it. */
  @property({ attribute: 'week-starts-on', converter: optionalNumber }) weekStartsOn?: Weekday;

  /** Whether the month and year above a month are text or dropdowns. */
  @property({ type: String, attribute: 'caption-layout' }) captionLayout: CalendarCaptionLayout = 'label';

  /** How many months are shown side by side. */
  @property({ type: Number, attribute: 'number-of-months' }) numberOfMonths = 1;

  /** Whether the days of the months around are shown. Turn off with `="false"`. */
  @property({ attribute: 'show-outside-days', converter: onByDefault }) showOutsideDays = true;

  /** Whether every month takes six rows. */
  @property({ type: Boolean, attribute: 'fixed-weeks' }) fixedWeeks = false;

  /** Whether each week is numbered. */
  @property({ type: Boolean, attribute: 'show-week-number' }) showWeekNumber = false;

  /** Look of the previous and next buttons. */
  @property({ type: String, attribute: 'button-variant' }) buttonVariant: ButtonVariant = 'ghost';

  /** Prevents choosing and moving. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Whether pressing the chosen day keeps it, so that something stays chosen. */
  @property({ type: Boolean, reflect: true }) required = false;

  /** Fewest days a range can have, both ends counted. */
  @property({ attribute: 'min-days', converter: optionalNumber }) minDays?: number;

  /** Most days a range can have, both ends counted. */
  @property({ attribute: 'max-days', converter: optionalNumber }) maxDays?: number;

  /** Whether a range may not run over a day that cannot be chosen. */
  @property({ type: Boolean, attribute: 'exclude-disabled' }) excludeDisabled = false;

  /** Name of the button for the month before. */
  @property({ type: String, attribute: 'previous-label' }) previousLabel = 'Previous month';

  /** Name of the button for the month after. */
  @property({ type: String, attribute: 'next-label' }) nextLabel = 'Next month';

  /** Name of the month dropdown. */
  @property({ type: String, attribute: 'month-select-label' }) monthSelectLabel = 'Month';

  /** Name of the year dropdown. */
  @property({ type: String, attribute: 'year-select-label' }) yearSelectLabel = 'Year';

  /** What a week number is called. */
  @property({ type: String, attribute: 'week-number-label' }) weekNumberLabel = 'Week';

  /** Added to the name of today's day. Default: the locale's word for today. */
  @property({ type: String, attribute: 'today-label' }) todayLabel = '';

  /** Added to the name of a chosen day. */
  @property({ type: String, attribute: 'selected-label' }) selectedLabel = 'selected';

  /**
   * Marks the day in the Tab order with `autofocus`, for a popover or dialog that
   * holds the calendar and moves focus in as it opens.
   */
  @property({ attribute: false }) initialFocus = false;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.calendar'),
      labelledBy: () => [this._status],
    });
  }

  /** The chosen days, in order. In range mode, the first and the last. */
  get dates(): string[] {
    if (this.mode !== 'range') return parseDates(this.value);
    const range = parseRange(this.value);
    return range ? [range.from, ...(range.to ? [range.to] : [])] : [];
  }

  set dates(dates: string[]) {
    this.value =
      this.mode === 'range'
        ? formatRangeValue(dates.length ? { from: dates[0], to: dates[1] } : null)
        : parseDates(dates.join(' ')).join(' ');
  }

  /** The range of `mode="range"`. */
  get range(): DateRange | null {
    return parseRange(this.value);
  }

  set range(range: DateRange | null) {
    this.value = formatRangeValue(range);
  }

  /** Shows `month`, or the month of the value, and forgets which day had focus. */
  resetView(month = ''): void {
    this._focused = '';
    this.month = month;
    this.requestUpdate();
  }

  /** Focuses the day in the Tab order. */
  override focus(options?: FocusOptions): void {
    const stop = () => this.renderRoot.querySelector<HTMLElement>('.day[tabindex="0"]');
    if (this.hasUpdated && !this.isUpdatePending) stop()?.focus(options);
    else void this.updateComplete.then(() => stop()?.focus(options));
  }

  private get _count(): number {
    return Math.max(1, Math.floor(this.numberOfMonths) || 1);
  }

  private get _todayDate(): string {
    return isDate(this.today) ? this.today : today();
  }

  private get _locale(): string {
    return resolveLocale(this.locale);
  }

  private get _weekStartsOn(): Weekday {
    const asked = this.weekStartsOn;
    return asked !== undefined && asked >= 0 && asked <= 6 ? Math.floor(asked) : firstDayOfWeek(this._locale);
  }

  private _defaultMonth(): string {
    const [chosen] = this.dates;
    if (chosen) return monthOf(chosen);
    return this._clampMonth(monthOf(this._todayDate));
  }

  /** The first month shown that keeps the others inside `min` and `max`. */
  private _clampMonth(month: string): string {
    if (isDate(this.max)) {
      const latest = addToMonth(monthOf(this.max), 1 - this._count);
      if (month > latest) month = latest;
    }
    if (isDate(this.min) && month < monthOf(this.min)) month = monthOf(this.min);
    return month;
  }

  private _months(): string[] {
    const first = this.month;
    return Array.from({ length: this._count }, (_, index) => addToMonth(first, index));
  }

  private _isUnavailable(date: string): boolean {
    return (
      this.disabled ||
      (isDate(this.min) && date < this.min) ||
      (isDate(this.max) && date > this.max) ||
      isBlocked(date, this)
    );
  }

  private _isSelected(date: string, chosen: string[]): boolean {
    if (this.mode !== 'range') return chosen.includes(date);
    const [from, to = from] = chosen;
    const [first, last] = from <= to ? [from, to] : [to, from];
    return chosen.length > 0 && date >= first && date <= last;
  }

  /** The one day in the Tab order. */
  private _tabStop(months: string[]): string | undefined {
    if (this.disabled) return undefined;
    const shown = (date: string) => months.includes(monthOf(date));
    const usable = (date: string) => shown(date) && !this._isUnavailable(date);
    const found = [this._focused, ...this.dates, this._todayDate].find((date) => date && usable(date));
    if (found) return found;
    for (const month of months) {
      for (let date = `${month}-01`; monthOf(date) === month; date = addDays(date, 1)) {
        if (!this._isUnavailable(date)) return date;
      }
    }
    return `${months[0]}-01`;
  }

  private _dayButton(date: string): HTMLElement | null {
    const all = `.day[data-date="${date}"]`;
    return (
      this.renderRoot.querySelector<HTMLElement>(`${all}:not([data-outside])`) ??
      this.renderRoot.querySelector<HTMLElement>(all)
    );
  }

  /** Moves to another month for the user. Returns whether it happened. */
  private _showMonth(month: string): boolean {
    const old = this.month;
    if (month === old) return true;
    const event = new CustomEvent<CalendarMonthChangeDetail>('calendar-month-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { month, date: toLocalDate(`${month}-01`) },
    });
    if (!this.dispatchEvent(event)) return false;
    this.month = month;
    return true;
  }

  /** Brings `date`'s month into view with as small a move as possible. */
  private _reveal(date: string): boolean {
    const first = this.month;
    const month = monthOf(date);
    if (month < first) return this._showMonth(month);
    if (month > addToMonth(first, this._count - 1)) return this._showMonth(addToMonth(month, 1 - this._count));
    return true;
  }

  /** The value after a press on `date`. */
  private _valueAfter(date: string): string {
    if (this.mode === 'multiple') {
      const dates = parseDates(this.value);
      if (!dates.includes(date)) return parseDates([...dates, date].join(' ')).join(' ');
      if (this.required && dates.length === 1) return this.value;
      return dates.filter((each) => each !== date).join(' ');
    }
    if (this.mode === 'range') return this._rangeAfter(date);
    if (this.value !== date) return date;
    return this.required ? this.value : '';
  }

  private _rangeAfter(date: string): string {
    const range = parseRange(this.value);
    // A finished range is not stretched: the press starts the next one.
    if (!range || range.to) return date;
    const [from, to] = range.from <= date ? [range.from, date] : [date, range.from];
    const length = daysBetween(from, to) + 1;
    const fits = length >= (this.minDays ?? 1) && length <= (this.maxDays ?? Infinity);
    if (from === to) return fits ? `${from}/${to}` : this.required ? this.value : '';
    if (!fits) return date;
    if (this.excludeDisabled) {
      for (let each = from; each < to; each = addDays(each, 1)) {
        if (this._isUnavailable(each)) return date;
      }
    }
    return `${from}/${to}`;
  }

  private _press(date: string): void {
    // Safari leaves focus where it was on a click.
    this._dayButton(date)?.focus({ preventScroll: true });
    if (this._isUnavailable(date)) return;
    // Choosing must not move the months, which may have been following the value.
    this._month = this.month;
    const value = this._valueAfter(date);
    if (value !== this.value) {
      const event = new CustomEvent<CalendarValueChangeDetail>('calendar-value-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { value, date },
      });
      if (!this.dispatchEvent(event)) return;
      this.value = value;
    }
    this._focused = date;
    const month = this.month;
    if (this._reveal(date) && this.month !== month) {
      void this.updateComplete.then(() => this._dayButton(date)?.focus());
    }
    this.dispatchEvent(
      new CustomEvent<CalendarChangeDetail>('calendar-change', {
        bubbles: true,
        composed: true,
        detail: { value: this.value, date: toLocalDate(date) },
      }),
    );
  }

  /** The first day that can be chosen at `date` or `step` days further on. */
  private _available(date: string, step: number): string | undefined {
    for (let tries = 0; tries < 732; tries += 1) {
      if (!this._isUnavailable(date)) return date;
      const next = addDays(date, step);
      if (next === date || (step > 0 ? isDate(this.max) && next > this.max : isDate(this.min) && next < this.min)) break;
      date = next;
    }
    return undefined;
  }

  private _within(date: string): string {
    if (isDate(this.min) && date < this.min) return this.min;
    if (isDate(this.max) && date > this.max) return this.max;
    return date;
  }

  /** The day `months` away, or the nearest to it that can be chosen. */
  private _monthAway(date: string, months: number): string | undefined {
    const step = Math.sign(months);
    for (let tries = 0, moved = months; tries < 24; tries += 1, moved += step) {
      const target = this._within(addMonths(date, moved));
      for (let offset = 0; offset < 31; offset += 1) {
        const near = [addDays(target, offset), addDays(target, -offset)].find(
          (each) => monthOf(each) === monthOf(target) && !this._isUnavailable(each),
        );
        if (near) return near;
      }
    }
    return undefined;
  }

  /** Where a key takes the focus from `date`: `undefined` for nowhere, `null` for a key that is not one. */
  private _destination(event: KeyboardEvent, date: string): string | undefined | null {
    if (event.altKey || event.ctrlKey || event.metaKey) return null;
    const ahead = isRtl(this) ? -1 : 1;
    const byDays = (days: number) => this._available(this._within(addDays(date, days)), days);
    const years = event.shiftKey ? 12 : 1;
    switch (event.key) {
      case 'ArrowLeft':
        return byDays(-ahead);
      case 'ArrowRight':
        return byDays(ahead);
      case 'ArrowUp':
        return byDays(-7);
      case 'ArrowDown':
        return byDays(7);
      case 'Home':
        return this._available(this._within(startOfWeek(date, this._weekStartsOn)), 1);
      case 'End':
        return this._available(this._within(endOfWeek(date, this._weekStartsOn)), -1);
      case 'PageUp':
        return this._monthAway(date, -years);
      case 'PageDown':
        return this._monthAway(date, years);
      default:
        return null;
    }
  }

  private _onKeyDown(event: KeyboardEvent, date: string): void {
    const target = this._destination(event, date);
    if (target === null) return;
    event.preventDefault();
    if (!target || target === date) return;
    this._month = this.month;
    if (!this._reveal(target)) return;
    this._focused = target;
    void this.updateComplete.then(() => this._dayButton(target)?.focus());
  }

  private _step(months: number): void {
    const next = this._clampStep(months);
    if (next) this._showMonth(next);
  }

  /** The first month after a step, or nothing at `min` or `max`. */
  private _clampStep(months: number): string | undefined {
    const first = this.month;
    if (this.disabled) return undefined;
    if (months < 0 && isDate(this.min) && first <= monthOf(this.min)) return undefined;
    if (months > 0 && isDate(this.max) && addToMonth(first, this._count - 1) >= monthOf(this.max)) return undefined;
    return addToMonth(first, months);
  }

  private _onDropdown(event: Event, index: number, month: string, part: 'month' | 'year'): void {
    // The dropdown's own events are not about the calendar's value.
    event.stopPropagation();
    const select = event.target as HTMLSelectElement;
    const { year, month: number } = parseDate(`${month}-01`)!;
    const chosen = Number(select.value);
    const wanted = formatParts({
      year: part === 'year' ? chosen : year,
      month: part === 'month' ? chosen : number,
      day: 1,
    });
    this._showMonth(this._clampMonth(addToMonth(monthOf(wanted), -index)));
    // The months may not have moved as far as asked, or at all.
    const shown = parseDate(`${addToMonth(this.month, index)}-01`)!;
    select.value = String(shown[part]);
  }

  private _renderDropdown(
    label: string,
    text: string,
    options: { value: number; text: string; selected: boolean; disabled?: boolean }[],
    change: (event: Event) => void,
  ) {
    return html`<span class="dropdown">
      <span class="dropdown-label" aria-hidden="true">${text}${chevron('m6 9 6 6 6-6')}</span>
      <select
        aria-label=${label}
        ?disabled=${this.disabled}
        @input=${(event: Event) => event.stopPropagation()}
        @change=${change}
      >
        ${options.map(
          (option) =>
            html`<option value=${option.value} ?disabled=${option.disabled} .selected=${option.selected}>
              ${option.text}
            </option>`,
        )}
      </select>
    </span>`;
  }

  private _renderCaption(month: string, index: number, locale: string) {
    if (this.captionLayout === 'label') {
      return html`<div part="caption" class="caption">${monthName(locale, month)}</div>`;
    }
    const { year, month: number } = parseDate(`${month}-01`)!;
    const monthText = formatDate(locale, `${month}-01`, { month: 'short' });
    const yearText = (each: number) =>
      formatDate(locale, formatParts({ year: each, month: 1, day: 1 }), { year: 'numeric' });
    const outOfBounds = (other: number) => {
      const each = monthOf(formatParts({ year, month: other, day: 1 }));
      return (isDate(this.min) && each < monthOf(this.min)) || (isDate(this.max) && each > monthOf(this.max));
    };

    const months =
      this.captionLayout === 'dropdown-years'
        ? html`<span>${monthText}</span>`
        : this._renderDropdown(
            this.monthSelectLabel,
            monthText,
            Array.from({ length: 12 }, (_, each) => ({
              value: each + 1,
              text: formatDate(locale, formatParts({ year, month: each + 1, day: 1 }), { month: 'short' }),
              selected: each + 1 === number,
              disabled: outOfBounds(each + 1),
            })),
            (event) => this._onDropdown(event, index, month, 'month'),
          );

    const thisYear = parseDate(this._todayDate)!.year;
    const firstYear = Math.min(year, parseDate(this.min)?.year ?? thisYear - 100);
    const lastYear = Math.max(year, parseDate(this.max)?.year ?? thisYear + 10);
    const years =
      this.captionLayout === 'dropdown-months'
        ? html`<span>${yearText(year)}</span>`
        : this._renderDropdown(
            this.yearSelectLabel,
            yearText(year),
            Array.from({ length: lastYear - firstYear + 1 }, (_, each) => ({
              value: firstYear + each,
              text: yearText(firstYear + each),
              selected: firstYear + each === year,
            })),
            (event) => this._onDropdown(event, index, month, 'year'),
          );

    return html`<div part="caption" class="caption">
      ${yearComesFirst(locale) ? [years, months] : [months, years]}
    </div>`;
  }

  private _renderDay(
    date: string,
    month: string,
    index: number,
    context: { locale: string; chosen: string[]; todayDate: string; tabStop?: string },
  ) {
    const { locale, chosen, todayDate, tabStop } = context;
    const outside = monthOf(date) !== month;
    const selected = this._isSelected(date, chosen);
    if (outside && !this.showOutsideDays) return html`<div class="cell" role="gridcell"></div>`;

    const disabled = this._isUnavailable(date);
    const [from, to] = this.mode === 'range' && chosen.length === 2 && chosen[0] !== chosen[1] ? chosen : [];
    const info: CalendarDayInfo = {
      date,
      day: parseDate(date)!.day,
      outside,
      today: date === todayDate,
      selected,
      disabled,
      rangeStart: date === from,
      rangeMiddle: selected && from !== undefined && date > from && date < to!,
      rangeEnd: date === to,
    };
    const states = [
      info.today && 'today',
      outside && 'outside',
      selected && 'selected',
      info.rangeStart && 'range-start',
      info.rangeMiddle && 'range-middle',
      info.rangeEnd && 'range-end',
    ].filter(Boolean) as string[];
    const modifiers = Object.entries(this.modifiers)
      .filter(([, days]) => (typeof days === 'function' ? days(date) : days.includes(date)))
      .map(([name]) => name);
    const parts = ['day', ...[...states, ...(disabled ? ['disabled'] : []), ...modifiers].map((each) => `day-${each}`)];

    const content = this.dayContent?.(info) ?? '';
    const hasContent = content !== '' && content !== nothing && content !== false;
    const contentId = `content-${index}-${date}`;
    const name = [
      info.today ? this.todayLabel || todayName(locale) : '',
      formatDate(locale, date, { dateStyle: 'full' }),
      selected ? this.selectedLabel : '',
    ]
      .filter(Boolean)
      .join(', ');
    const inTabOrder = date === tabStop && !outside;

    return html`<div class="cell ${states.join(' ')}" role="gridcell" aria-selected=${selected ? 'true' : 'false'}>
      <button
        type="button"
        part=${parts.join(' ')}
        class="day ${states.join(' ')}"
        data-date=${date}
        ?data-outside=${outside}
        ?autofocus=${inTabOrder && this.initialFocus}
        tabindex=${inTabOrder ? 0 : -1}
        aria-label=${name}
        aria-disabled=${disabled ? 'true' : nothing}
        aria-describedby=${hasContent ? contentId : nothing}
        @click=${() => this._press(date)}
        @keydown=${(event: KeyboardEvent) => this._onKeyDown(event, date)}
      >
        <span>${formatNumber(locale, info.day)}</span>
        ${hasContent ? html`<span part="day-content" class="content" id=${contentId}>${content}</span>` : nothing}
      </button>
    </div>`;
  }

  private _renderMonth(
    month: string,
    index: number,
    context: { locale: string; chosen: string[]; todayDate: string; tabStop?: string },
  ) {
    const { locale } = context;
    const weekStartsOn = this._weekStartsOn;
    const weeks = weeksOf(month, weekStartsOn, this.fixedWeeks);
    return html`<div part="month" class="month">
      ${this._renderCaption(month, index, locale)}
      <div
        class=${this.showWeekNumber ? 'numbered' : ''}
        role="grid"
        aria-label=${monthName(locale, month)}
        aria-multiselectable=${this.mode === 'single' ? nothing : 'true'}
      >
        <div class="row" role="row">
          ${this.showWeekNumber
            ? html`<div class="weekday" role="columnheader">
                <span class="sr-only">${this.weekNumberLabel}</span>
              </div>`
            : nothing}
          ${weeks[0].map(
            (date) =>
              html`<div
                part="weekday"
                class="weekday"
                role="columnheader"
                aria-label=${formatDate(locale, date, { weekday: 'long' })}
              >
                ${weekdayName(locale, date)}
              </div>`,
          )}
        </div>
        ${weeks.map((week) => {
          // The middle of a row is in the same numbered week however weeks start.
          const number = weekNumber(week[0], weekStartsOn);
          return html`<div part="week" class="row week" role="row">
            ${this.showWeekNumber
              ? html`<div
                  part="week-number"
                  class="week-number"
                  role="rowheader"
                  aria-label="${this.weekNumberLabel} ${formatNumber(locale, number)}"
                >
                  ${formatNumber(locale, number)}
                </div>`
              : nothing}
            ${week.map((date) => this._renderDay(date, month, index, context))}
          </div>`;
        })}
      </div>
    </div>`;
  }

  private _renderNavButton(part: 'previous' | 'next', label: string, months: number) {
    return html`<shadcn-button
      part=${part}
      size="icon"
      variant=${this.buttonVariant}
      aria-label=${label}
      aria-disabled=${!this.disabled && !this._clampStep(months) ? 'true' : nothing}
      ?disabled=${this.disabled}
      @click=${() => this._step(months)}
      >${chevron(part === 'previous' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6')}</shadcn-button
    >`;
  }

  override render() {
    const locale = this._locale;
    const months = this._months();
    const context = { locale, chosen: this.dates, todayDate: this._todayDate, tabStop: this._tabStop(months) };
    return html`<div part="calendar" class="calendar" role="group" lang=${this.locale ? locale : nothing}>
      <div part="months" class="months">
        <div class="nav">
          ${this._renderNavButton('previous', this.previousLabel, -1)}
          ${this._renderNavButton('next', this.nextLabel, 1)}
        </div>
        ${months.map((month, index) => this._renderMonth(month, index, context))}
      </div>
      <div part="footer" class="footer" ?hidden=${!this._hasFooter}>
        <slot name="footer" @slotchange=${this._findFooter}></slot>
      </div>
      <div class="sr-only status" role="status">${months.map((month) => monthName(locale, month)).join(', ')}</div>
    </div>`;
  }

  private _findFooter(event: Event): void {
    this._hasFooter = (event.currentTarget as HTMLSlotElement).assignedNodes({ flatten: true }).length > 0;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-calendar': Calendar;
  }
}
