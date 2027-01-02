import { css, html, nothing, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { isComposing } from '../_internal/composing.js';
import { customElement, defineElements } from '../_internal/define.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { FormControl, type FormValue, type Validity } from '../_internal/form-control.js';
import { blocksImplicitSubmission, submitImplicitly } from '../_internal/implicit-submission.js';
import type { OpenChangeDetail, OpenChangeReason, TriggerElement } from '../_internal/overlay-root.js';
import { Button, type ButtonVariant } from '../button/button.js';
import '../calendar/calendar.js';
import type {
  Calendar,
  CalendarCaptionLayout,
  CalendarChangeDetail,
  CalendarDayInfo,
  CalendarModifier,
} from '../calendar/calendar.js';
import {
  addDays,
  addToMonth,
  daysBetween,
  formatRangeValue,
  isBlocked,
  isDate,
  monthOf,
  parseDates,
  parseRange,
  toLocalDate,
  type DateRange,
  type Weekday,
} from '../calendar/date.js';
import { formatDate, formatRange, resolveLocale } from '../calendar/locale.js';
import '../input-group/input-group.js';
import '../popover/popover.js';
import type { Popover } from '../popover/popover.js';
import { parseTypedDate } from './parse.js';

export type DatePickerMode = 'single' | 'range';

export interface DatePickerChangeDetail {
  value: string;
  /** The chosen day, or the first of a range, at local midnight. */
  date: Date;
}

const datesConverter = {
  fromAttribute: (value: string | null): string[] => parseDates(value),
};

const weekdaysConverter = {
  fromAttribute: (value: string | null): Weekday[] =>
    (value ?? '')
      .split(/[\s,]+/)
      .filter((each) => /^[0-6]$/.test(each))
      .map(Number),
};

const optionalNumber = {
  fromAttribute: (value: string | null): number | undefined =>
    value === null || value.trim() === '' || Number.isNaN(Number(value)) ? undefined : Number(value),
};

const calendarIcon = html`<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M8 2v4M16 2v4M3 10h18" />
  <rect width="18" height="18" x="3" y="4" rx="2" />
</svg>`;

/** What a native date field says about the same mistake, in the browser's language. */
function nativeMessage(settings: { required?: boolean; min?: string; max?: string; value?: string }, fallback: string) {
  const input = document.createElement('input');
  input.type = 'date';
  input.required = settings.required ?? false;
  input.min = settings.min ?? '';
  input.max = settings.max ?? '';
  input.value = settings.value ?? '';
  return input.validationMessage || fallback;
}

const invalid = (flag: keyof ValidityStateFlags, message: string): Validity => ({ flags: { [flag]: true }, message });

/**
 * A date field with a calendar in a popover: a button, or with `editable` a text
 * field that can be typed into. It takes part in forms as a native date field
 * does.
 *
 * `value` is a plain date, `2026-06-21`. With `mode="range"` it is an ISO 8601
 * interval, `2026-06-08/2026-06-12`, or only the first day while the last is not
 * chosen; the form receives the whole interval under `name`, and nothing while
 * it is unfinished. The `value` attribute is the value a form reset goes back to.
 *
 * Typed text is read as the locale writes dates, and `2026-06-21`. Text that is
 * not a date is kept, and the field is invalid.
 *
 * Name it with a `<label>`, a `shadcn-label`, a `shadcn-field`, `aria-label` or
 * `aria-labelledby`.
 *
 * @element shadcn-date-picker
 *
 * @slot presets - Choices beside the calendar. A press on an element with
 * `data-value` chooses that value. Give buttons `type="button"`.
 * @slot footer - Content under the calendar.
 *
 * @fires input - When the user chooses or types.
 * @fires change - When the user settles on a value.
 * @fires {CustomEvent<OpenChangeDetail>} date-picker-open-change - Before a user
 * action opens or closes it. Cancelable.
 * @fires {CustomEvent<DatePickerChangeDetail>} date-picker-change - Deprecated:
 * use `change`.
 *
 * @csspart trigger - The button.
 * @csspart value - The date or placeholder in the button.
 * @csspart input - The text field of `editable`.
 * @csspart content - The popover.
 * @csspart calendar - The calendar.
 * @csspart day - A day's button, with the state parts of `shadcn-calendar`.
 */
@customElement('shadcn-date-picker')
export class DatePicker extends FormControl {
  static styles = [
    Button.styles,
    css`
      :host {
        display: inline-block;
        min-width: 0;
        max-width: 100%;
        vertical-align: middle;
      }

      :host([hidden]) {
        display: none;
      }

      /* Asks for a width of its own and takes the one the host gets, in a field or from a style. */
      .box {
        display: flex;
        width: 17.5rem;
        min-width: 100%;
        max-width: 100%;
      }

      .box > * {
        flex: 1 1 auto;
        min-width: 0;
      }

      .trigger {
        flex-shrink: 1;
        width: 100%;
        justify-content: flex-start;
        font-weight: var(--font-normal);
      }

      .trigger[data-empty] {
        color: var(--muted-foreground);
      }

      .trigger svg {
        flex: none;
        width: 1rem;
        height: 1rem;
      }

      .value {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* A range with only its first day is not a mistake while the second is being chosen. */
      .trigger.choosing[aria-invalid] {
        border-color: var(--border);
        box-shadow: none;
      }

      input {
        text-overflow: ellipsis;
      }

      input::placeholder {
        color: var(--muted-foreground);
        opacity: 1;
      }

      shadcn-popover-content::part(content) {
        width: auto;
        padding: 0;
      }

      .panel {
        display: flex;
        align-items: stretch;
      }

      .presets {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-1);
        padding: var(--spacing-2);
        border-inline-end: 1px solid var(--border);
      }

      .presets[hidden] {
        display: none;
      }
    `,
  ];

  private _value = '';
  /** What the text field shows: the value written out, or what the user typed. */
  private _text = '';
  private _customError = '';
  /** A range with its first day chosen by the user, and no `change` yet. */
  private _pending = false;
  private _fromField = false;
  private _children?: MutationObserver;

  /** The calendar is made the first time the picker opens. */
  @state() private _mounted = false;

  @query('input') private _input!: HTMLInputElement | null;
  @query('.trigger') private _button!: HTMLButtonElement | null;
  @query('shadcn-input-group-button') private _calendarButton!: HTMLElement | null;
  @query('.box') private _box!: HTMLElement;
  @query('shadcn-popover') private _popover!: Popover;
  @query('shadcn-calendar') private _calendar!: Calendar | null;

  /** One date, or a first and a last. */
  @property({ type: String, reflect: true }) mode: DatePickerMode = 'single';

  /** The chosen date or range. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    this._value = value ?? '';
    this._text = this._written(this._value);
    this._pending = false;
    this._show(this._value);
    this.syncForm();
  }

  /** Whether the date can also be typed. Single dates only. */
  @property({ type: Boolean, reflect: true }) editable = false;

  /** Shown while nothing is chosen. */
  @property({ type: String }) placeholder = 'Pick a date';

  /** Language of the dates, names and numerals, and how typed dates are read. Default: the browser's. */
  @property({ type: String }) locale = '';

  /** Earliest date, `YYYY-MM-DD`. */
  @property({ type: String }) min = '';

  /** Latest date, `YYYY-MM-DD`. */
  @property({ type: String }) max = '';

  /** Keeps the value from changing. A read-only picker is submitted and not validated. */
  @property({ type: Boolean, attribute: 'readonly', reflect: true }) readOnly = false;

  /** Whether the popover is open. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** The month to open on while nothing is chosen, `YYYY-MM`. Default: today's. */
  @property({ type: String }) month = '';

  /** The day marked as today. Default: the user's own date. */
  @property({ type: String }) today = '';

  /** Days that cannot be chosen. As an attribute, separated by spaces or commas. */
  @property({ attribute: 'disabled-dates', converter: datesConverter }) disabledDates: string[] = [];

  /** Weekdays that cannot be chosen, 0 for Sunday to 6. */
  @property({ attribute: 'disabled-days-of-week', converter: weekdaysConverter }) disabledWeekdays: Weekday[] = [];

  /** Says whether a day cannot be chosen. */
  @property({ attribute: false }) isDateDisabled?: (date: string) => boolean;

  /** Content under a day's number, as on `shadcn-calendar`. */
  @property({ attribute: false }) dayContent?: (day: CalendarDayInfo) => unknown;

  /** Sets of days to style, as on `shadcn-calendar`. */
  @property({ attribute: false }) modifiers: Record<string, CalendarModifier> = {};

  /** Fewest days a range can have, both ends counted. */
  @property({ attribute: 'min-days', converter: optionalNumber }) minDays?: number;

  /** Most days a range can have, both ends counted. */
  @property({ attribute: 'max-days', converter: optionalNumber }) maxDays?: number;

  /** Whether a range may not run over a day that cannot be chosen. */
  @property({ type: Boolean, attribute: 'exclude-disabled' }) excludeDisabled = false;

  /** First day of the week, 0 for Sunday to 6. Default: as the locale has it. */
  @property({ attribute: 'week-starts-on', converter: optionalNumber }) weekStartsOn?: Weekday;

  /** Whether the calendar has month and year dropdowns. */
  @property({ type: String, attribute: 'caption-layout' }) captionLayout: CalendarCaptionLayout = 'label';

  /** How many months are shown. Default: one, or two for a range. */
  @property({ attribute: 'number-of-months', converter: optionalNumber }) numberOfMonths?: number;

  /** Whether the days of the months around are shown. Turn off with `="false"`. */
  @property({ attribute: 'show-outside-days', converter: onByDefault }) showOutsideDays = true;

  /** Whether every month takes six rows. */
  @property({ type: Boolean, attribute: 'fixed-weeks' }) fixedWeeks = false;

  /** Whether each week is numbered. */
  @property({ type: Boolean, attribute: 'show-week-number' }) showWeekNumber = false;

  /** Look of the calendar's previous and next buttons. */
  @property({ type: String, attribute: 'button-variant' }) buttonVariant: ButtonVariant = 'ghost';

  /** Name of the popover and of the button that opens a text field's calendar. */
  @property({ type: String, attribute: 'choose-label' }) chooseLabel = 'Choose date';

  /** Message for text that is not a date. Default: an example in the locale's form. */
  @property({ type: String, attribute: 'invalid-message' }) invalidMessage = '';

  /** Message for a range with no last day. */
  @property({ type: String, attribute: 'incomplete-message' }) incompleteMessage = 'Choose an end date.';

  /** Message for a range shorter than `min-days`, longer than `max-days`, or backwards. */
  @property({ type: String, attribute: 'range-length-message' })
  rangeLengthMessage = 'Choose a range of a different length.';

  /** Message for a date that cannot be chosen. */
  @property({ type: String, attribute: 'unavailable-message' }) unavailableMessage = 'That date is not available.';

  /** Name of the calendar's button for the month before. */
  @property({ type: String, attribute: 'previous-label' }) previousLabel = 'Previous month';

  /** Name of the calendar's button for the month after. */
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

  /** The range of `mode="range"`. */
  get range(): DateRange | null {
    return parseRange(this.value);
  }

  set range(range: DateRange | null) {
    this.value = formatRangeValue(range);
  }

  /** Whether Enter in another field leaves the form alone because of this one. */
  get blocksImplicitSubmission(): boolean {
    return this.editable && blocksImplicitSubmission('date');
  }

  protected get control(): HTMLElement | null {
    return this.editable ? this._input : this._button;
  }

  protected override fallbackLabels(): Element[] {
    const fallback = this.renderRoot.querySelector('.fallback');
    return fallback ? [fallback] : [];
  }

  private get _locale(): string {
    return resolveLocale(this.locale);
  }

  private get _isRange(): boolean {
    return this.mode === 'range';
  }

  /** The days of the value, or `null` if it is not a date or a range. */
  private _days(value = this._value): DateRange | null {
    if (this._isRange) return parseRange(value);
    return isDate(value) ? { from: value } : null;
  }

  private _written(value: string): string {
    return isDate(value) ? formatDate(this._locale, value, { dateStyle: 'long' }) : value;
  }

  protected formValue(): FormValue {
    const days = this._days();
    if (!days || (this._isRange && !days.to)) return '';
    return this._value;
  }

  protected override formState(): FormValue {
    return this.editable ? this._text : this._value;
  }

  protected writeControl(): void {
    const input = this._input;
    if (input && input.value !== this._text) input.value = this._text;
  }

  protected readControl(): void {
    const input = this._input;
    if (!input) return;
    const old = this._value;
    this._text = input.value;
    this._value = parseTypedDate(this._text, this._locale) ?? '';
    this._show(this._value);
    this.requestUpdate('value', old);
  }

  protected resetValue(): void {
    this.open = false;
    this.value = this.getAttribute('value') ?? '';
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state !== 'string') return;
    if (!this.editable || isDate(state)) {
      this.value = state;
      return;
    }
    this.value = parseTypedDate(state, this._locale) ?? '';
    this._text = state;
  }

  override setCustomValidity(message: string): void {
    this._customError = message;
    super.setCustomValidity(message);
  }

  protected override validate(): Validity {
    const valid = { flags: {}, message: '' };
    if (this.readOnly) return valid;
    if (this._customError) return invalid('customError', this._customError);

    const badInput =
      this.invalidMessage ||
      `Enter a date such as ${formatDate(this._locale, '2026-12-31', { year: 'numeric', month: 'numeric', day: 'numeric' })}.`;
    if (!this._value) {
      if (this.editable && this._text.trim()) return invalid('badInput', badInput);
      if (!this.required) return valid;
      return invalid('valueMissing', nativeMessage({ required: true }, 'Please choose a date.'));
    }
    const days = this._days();
    if (!days) return invalid('badInput', badInput);
    const { from, to = from } = days;
    if (this._isRange && !days.to) return invalid('badInput', this.incompleteMessage);

    if (isDate(this.min) && (from < this.min || to < this.min)) {
      const message = nativeMessage(
        { min: this.min, value: from < this.min ? from : to },
        `Choose ${this._written(this.min)} or later.`,
      );
      return invalid('rangeUnderflow', message);
    }
    if (isDate(this.max) && (from > this.max || to > this.max)) {
      const message = nativeMessage(
        { max: this.max, value: to > this.max ? to : from },
        `Choose ${this._written(this.max)} or earlier.`,
      );
      return invalid('rangeOverflow', message);
    }
    if (this._isRange) {
      const length = daysBetween(from, to) + 1;
      if (length < Math.max(this.minDays ?? 1, 1) || length > (this.maxDays ?? Infinity)) {
        return invalid('customError', this.rangeLengthMessage);
      }
    }
    const between = this.excludeDisabled ? daysBetween(from, to) : 0;
    const chosen = [from, to, ...Array.from({ length: between }, (_, index) => addDays(from, index))];
    if (chosen.some((date) => isBlocked(date, this))) return invalid('customError', this.unavailableMessage);
    return valid;
  }

  protected override userChange(): void {
    const days = this._days();
    if (!days || (this._isRange && !days.to)) return;
    this.dispatchEvent(
      new CustomEvent<DatePickerChangeDetail>('date-picker-change', {
        bubbles: true,
        composed: true,
        detail: { value: this.value, date: toLocalDate(days.from) },
      }),
    );
  }

  /** Brings a value set while open into view, without moving a view that already has it. */
  private _show(value: string): void {
    const days = this.open ? this._days(value) : null;
    const calendar = this._calendar;
    if (!days || !calendar) return;
    const last = addToMonth(calendar.month, calendar.numberOfMonths - 1);
    const shown = [days.from, days.to]
      .filter((date) => date !== undefined)
      .some((date) => monthOf(date) >= calendar.month && monthOf(date) <= last);
    if (!shown) calendar.month = monthOf(days.from);
  }

  private _requestOpen(open: boolean, reason: OpenChangeReason): void {
    this._popover.requestOpenChange(open, reason);
  }

  private _toggle(): void {
    if (this.isDisabled || this.readOnly) return;
    this._fromField = false;
    this.requestUpdate();
    this._popover.pressTrigger(this._box as TriggerElement, !this.open);
  }

  private _onButtonKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' || this.open) return;
    event.preventDefault();
    this._toggle();
  }

  private _onFieldKeyDown(event: KeyboardEvent): void {
    if (isComposing(event)) return;
    if (event.key === 'ArrowDown' && !this.readOnly) {
      event.preventDefault();
      this._fromField = true;
      this.requestUpdate();
      this._popover.pressTrigger(this._box as TriggerElement, true);
    }
    if (event.key === 'Enter') {
      // Once the event is over: any listener on the way out may still cancel it.
      setTimeout(() => {
        if (!event.defaultPrevented && this.form) submitImplicitly(this.form);
      });
    }
  }

  private _onOpenChange(event: CustomEvent<OpenChangeDetail>): void {
    // A popover that the page slotted in speaks for itself.
    if (event.target !== this._popover) return;
    event.stopPropagation();
    const { open, reason } = event.detail;
    const announced = new CustomEvent<OpenChangeDetail>('date-picker-open-change', {
      bubbles: true,
      composed: true,
      cancelable: event.cancelable,
      detail: { open, reason },
    });
    if (!this.dispatchEvent(announced)) {
      event.preventDefault();
      return;
    }
    this.open = open;
  }

  private _onPick(event: CustomEvent<CalendarChangeDetail>): void {
    if (this.isDisabled || this.readOnly) return;
    this._choose(event.detail.value);
  }

  /** A choice made in the popover. */
  private _choose(value: string): void {
    const changed = value !== this._value;
    if (this._isRange && value && !parseRange(value)?.to) {
      this.value = value;
      this._pending = true;
      this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      return;
    }
    if (changed) {
      this.value = value;
      this.commitUserChange();
    }
    this._requestOpen(false, 'item-press');
  }

  private _onPreset(event: Event): void {
    const preset = event
      .composedPath()
      .find((node): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute('data-value'));
    if (preset && !this.isDisabled && !this.readOnly) this._choose(preset.getAttribute('data-value')!);
  }

  /** A label around the picker would take a press in the popover for one on itself. */
  private _keepFromLabels(event: Event): void {
    const path = event.composedPath();
    // What the page slotted in does its own work: a link is followed, a button submits.
    const fromPage = path.some((node) => node !== this && node instanceof Node && this.contains(node));
    const acts = path.some(
      (node) => node instanceof Element && node.matches('a[href], button, input, select, textarea, summary, label'),
    );
    if (!fromPage || !acts) event.preventDefault();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // The `presets` and `footer` children decide what the popover draws.
    this._children = new MutationObserver(() => this.requestUpdate());
    this._children.observe(this, { childList: true });
  }

  override disconnectedCallback(): void {
    this._children?.disconnect();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.open && (this.isDisabled || this.readOnly)) this.open = false;
    if (this.open) this._mounted = true;
    // The value may have been written before the locale or the field was known.
    if ((changed.has('locale') || changed.has('editable')) && isDate(this._value)) {
      this._text = this._written(this._value);
    }
  }

  protected override firstUpdated(): void {
    // The popover is placed against this box, and returns focus to whichever part opened it.
    Object.defineProperty(this._box, 'control', {
      get: () => (this._fromField ? this._input : (this._calendarButton ?? this._button)),
    });
    this._popover.addTrigger(this._box as TriggerElement);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('open')) {
      if (this.open) {
        this._calendar?.resetView(this._days()?.from.slice(0, 7) ?? this.month);
      } else if (this._pending) {
        this._pending = false;
        this.commitUserCommit();
      }
    }
    // A script's change. The user's have reached the popover already.
    if (this._popover.open !== this.open) {
      this._fromField = false;
      this._popover.open = this.open;
    }
  }

  // The name is set at run time, from the labels of the element.
  /* eslint-disable lit-a11y/accessible-name */
  private _renderButton() {
    const days = this._days();
    let text = this.placeholder;
    if (days) {
      text = !this._isRange
        ? this._written(days.from)
        : days.to
          ? formatRange(this._locale, days.from, days.to, { dateStyle: 'medium' })
          : formatDate(this._locale, days.from, { dateStyle: 'medium' });
    }
    return html`<button
      part="trigger"
      class="button outline size-default trigger ${this.open && this._pending ? 'choosing' : ''}"
      type="button"
      role="combobox"
      aria-haspopup="dialog"
      aria-expanded=${this.open ? 'true' : 'false'}
      aria-controls=${this.open ? 'content' : nothing}
      aria-readonly=${this.readOnly ? 'true' : nothing}
      aria-required=${this.required ? 'true' : nothing}
      ?data-empty=${!days}
      ?disabled=${this.isDisabled}
      @click=${this._toggle}
      @keydown=${this._onButtonKeyDown}
    >
      ${calendarIcon}<span part="value" class="value">${text}</span>
    </button>`;
  }

  /* eslint-enable lit-a11y/accessible-name */

  private _renderField() {
    return html`<shadcn-input-group>
      <input
        part="input"
        type="text"
        autocomplete="off"
        placeholder=${this.placeholder}
        ?disabled=${this.isDisabled}
        ?readonly=${this.readOnly}
        ?required=${this.required}
        @keydown=${this._onFieldKeyDown}
      />
      <shadcn-input-group-addon align="inline-end">
        <shadcn-input-group-button
          size="icon-xs"
          aria-label=${this.chooseLabel}
          aria-haspopup="dialog"
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls=${this.open ? 'content' : nothing}
          ?disabled=${this.isDisabled}
          @click=${this._toggle}
          >${calendarIcon}</shadcn-input-group-button
        >
      </shadcn-input-group-addon>
    </shadcn-input-group>`;
  }

  private _renderCalendar() {
    const footer = this.querySelector(':scope > [slot="footer"]') !== null;
    return html`<shadcn-calendar
      exportparts="calendar, months, month, caption, previous, next, weekday, week, week-number, day, day-today, day-outside, day-selected, day-range-start, day-range-middle, day-range-end, day-disabled, day-content, footer${Object.keys(
        this.modifiers,
      ).map((name) => `, day-${name}`)}"
      .mode=${this.mode}
      .value=${this._days() ? this._value : ''}
      .today=${this.today}
      .min=${this.min}
      .max=${this.max}
      .disabledDates=${this.disabledDates}
      .disabledWeekdays=${this.disabledWeekdays}
      .isDateDisabled=${this.isDateDisabled}
      .dayContent=${this.dayContent}
      .modifiers=${this.modifiers}
      .minDays=${this.minDays}
      .maxDays=${this.maxDays}
      .excludeDisabled=${this.excludeDisabled}
      .required=${this.required}
      .locale=${this.locale}
      .weekStartsOn=${this.weekStartsOn}
      .captionLayout=${this.captionLayout}
      .numberOfMonths=${this.numberOfMonths ?? (this._isRange ? 2 : 1)}
      .showOutsideDays=${this.showOutsideDays}
      .fixedWeeks=${this.fixedWeeks}
      .showWeekNumber=${this.showWeekNumber}
      .buttonVariant=${this.buttonVariant}
      .previousLabel=${this.previousLabel}
      .nextLabel=${this.nextLabel}
      .monthSelectLabel=${this.monthSelectLabel}
      .yearSelectLabel=${this.yearSelectLabel}
      .weekNumberLabel=${this.weekNumberLabel}
      .todayLabel=${this.todayLabel}
      .selectedLabel=${this.selectedLabel}
      .initialFocus=${this.open}
      @calendar-change=${this._onPick}
    >
      ${footer ? html`<slot name="footer" slot="footer"></slot>` : nothing}
    </shadcn-calendar>`;
  }

  // The presets are buttons; their presses, from a key or a pointer, are read where they pass.
  /* eslint-disable lit-a11y/click-events-have-key-events */
  override render() {
    const presets = this.querySelector(':scope > [slot="presets"]') !== null;
    return html`
      <div class="box">${this.editable ? this._renderField() : this._renderButton()}</div>
      <span class="fallback" hidden>${this.chooseLabel}</span>
      <shadcn-popover @popover-open-change=${this._onOpenChange}>
        <shadcn-popover-content
          id="content"
          exportparts="content"
          aria-label=${this.chooseLabel}
          align=${this.editable && !this._fromField ? 'end' : 'start'}
          @click=${this._keepFromLabels}
        >
          <div class="panel">
            <div class="presets" ?hidden=${!presets} @click=${this._onPreset}><slot name="presets"></slot></div>
            ${this._mounted ? this._renderCalendar() : nothing}
          </div>
        </shadcn-popover-content>
      </shadcn-popover>
    `;
  }
  /* eslint-enable lit-a11y/click-events-have-key-events */
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-date-picker': DatePicker;
  }
}
