import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { isComposing } from '../_internal/composing.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormControl, type FormValue, type Validity } from '../_internal/form-control.js';
import { submitImplicitly } from '../_internal/implicit-submission.js';

export type InputOTPMode = 'numeric' | 'text';

/** What one slot shows. */
export interface InputOTPSlotState {
  character: string;
  active: boolean;
  caret: boolean;
  invalid: boolean;
}

const emptySlot: InputOTPSlotState = { character: '', active: false, caret: false, invalid: false };

/** The page's `pattern`, matched against the whole of what has been typed. One the browser cannot read is ignored. */
function compile(pattern: string): RegExp | null {
  for (const flag of ['v', 'u']) {
    try {
      return new RegExp(`^(?:${pattern})$`, flag);
    } catch {
      // Older patterns are valid under `u` only.
    }
  }
  return null;
}

const slotStyles = css`
  :host {
    display: block;
  }

  :host([hidden]) {
    display: none;
  }

  .slot {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--input-otp-slot-size, 2rem);
    height: var(--input-otp-slot-size, 2rem);
    font-family: var(--font-sans);
    font-size: var(--font-size-sm);
    color: var(--foreground);
    background-color: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
    border-block: 1px solid var(--input);
    border-inline-end: 1px solid var(--input);
    transition:
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  :host(:first-child) .slot {
    border-inline-start: 1px solid var(--input);
    border-start-start-radius: var(--radius-lg);
    border-end-start-radius: var(--radius-lg);
  }

  :host(:last-child) .slot {
    border-start-end-radius: var(--radius-lg);
    border-end-end-radius: var(--radius-lg);
  }

  :host .slot[data-invalid] {
    border-color: var(--destructive);
  }

  :host .slot[data-active] {
    z-index: 10;
    outline: 2px solid transparent;
    border-color: var(--ring);
    box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
  }

  :host .slot[data-active][data-invalid] {
    border-color: var(--destructive);
    box-shadow: 0 0 0 3px
      light-dark(
        color-mix(in oklab, var(--destructive) 20%, transparent),
        color-mix(in oklab, var(--destructive) 40%, transparent)
      );
  }

  /* Forced colours drop the shadow that marks the slot. */
  @media (forced-colors: active) {
    :host .slot[data-active] {
      outline-color: Highlight;
    }
  }

  .caret {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .caret::after {
    content: '';
    width: 1px;
    height: 1rem;
    background-color: var(--foreground);
    animation: caret-blink var(--animation-caret-duration, 1s) var(--animation-caret-easing, ease-out) infinite;
  }

  @keyframes caret-blink {
    0%,
    70%,
    100% {
      opacity: 1;
    }
    20%,
    50% {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .caret::after {
      animation: none;
    }
  }
`;

/**
 * One character of a `shadcn-input-otp`. It shows the character, the caret and
 * the selection of the code input around it.
 *
 * @element shadcn-input-otp-slot
 *
 * @csspart slot - The box.
 * @csspart caret - The blinking caret.
 *
 * @cssprop --input-otp-slot-size - Width and height of the slot
 */
@customElement('shadcn-input-otp-slot')
export class InputOTPSlot extends LitElement {
  static styles = slotStyles;

  /** Which character it shows, from 0. Left out, slots count in the order of the page. */
  @property({ type: Number }) index?: number;

  /** @internal Set by the code input. */
  @property({ attribute: false }) cell: InputOTPSlotState = emptySlot;

  render() {
    const { character, active, caret, invalid } = this.cell;
    return html`<div part="slot" class="slot" ?data-active=${active} ?data-invalid=${invalid}>
      ${character}${caret ? html`<span part="caret" class="caret"></span>` : nothing}
    </div>`;
  }
}

/**
 * Slots that are joined into one box.
 *
 * @element shadcn-input-otp-group
 *
 * @slot - `shadcn-input-otp-slot` elements.
 *
 * @csspart group - The box around the slots.
 */
@customElement('shadcn-input-otp-group')
export class InputOTPGroup extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      display: flex;
      align-items: center;
      border-radius: var(--radius-lg);
    }

    :host([data-invalid]) .group {
      box-shadow: 0 0 0 3px
        light-dark(
          color-mix(in oklab, var(--destructive) 20%, transparent),
          color-mix(in oklab, var(--destructive) 40%, transparent)
        );
    }
  `;

  render() {
    return html`<div part="group" class="group"><slot></slot></div>`;
  }
}

/**
 * A dash between groups of slots.
 *
 * @element shadcn-input-otp-separator
 *
 * @slot - Another mark than the dash.
 *
 * @csspart separator - The box around the mark.
 */
@customElement('shadcn-input-otp-separator')
export class InputOTPSeparator extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .separator {
      display: flex;
      align-items: center;
      color: var(--foreground);
    }

    svg,
    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
    }
  `;

  render() {
    return html`<div part="separator" class="separator" role="separator">
      <slot>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M5 12h14" />
        </svg>
      </slot>
    </div>`;
  }
}

/**
 * A form control for a one-time code. One real text input receives the typing,
 * so paste, SMS autofill, input methods, mobile keyboards and screen readers
 * work. The slots show its characters, the caret and the selection. A code reads
 * left to right in either text direction.
 *
 * Without children it draws `length` slots. To group them, give it
 * `shadcn-input-otp-group`, `shadcn-input-otp-slot` and
 * `shadcn-input-otp-separator` elements.
 *
 * The value is submitted under `name`. `required` means complete, and a reset
 * goes back to the `value` attribute. Name it with a `<label>`, a
 * `shadcn-label`, a `shadcn-field`, `aria-label` or `aria-labelledby`; unnamed it
 * is called "One-time password".
 *
 * @element shadcn-input-otp
 *
 * @fires input - The native event, as the user edits.
 * @fires change - The native event, when the user commits a value.
 * @fires {CustomEvent<{ value: string }>} input-otp-complete - When the user
 * completes the code, or changes a complete one. Detail `{ value }`.
 * @fires input-otp-change - Deprecated: use `input`. Detail `{ value }`.
 *
 * @slot - Groups, slots and separators, when the default slots will not do.
 *
 * @csspart root - The box around the slots and the input.
 * @csspart input - The native input, over the slots and see-through.
 * @csspart group - The default group.
 * @csspart slot - A default slot's box. On your own slots use `shadcn-input-otp-slot::part(slot)`.
 *
 * @cssprop --input-otp-slot-size - Width and height of each slot
 */
@customElement('shadcn-input-otp')
export class InputOTP extends FormControl {
  static styles = css`
    :host {
      display: inline-block;
      max-width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .root {
      position: relative;
      display: inline-flex;
    }

    .root[data-disabled] {
      opacity: 0.5;
    }

    .visual {
      display: flex;
      align-items: center;
    }

    /* On top of the slots, and see-through: the browser's paste menu and autofill stay. */
    input {
      position: absolute;
      inset: 0;
      z-index: 20;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      font-family: var(--font-sans);
      /* At least 16px, or iOS zooms in on focus. */
      font-size: var(--input-otp-slot-size, 2rem);
      color: transparent;
      caret-color: transparent;
      /* The slots show the text. Forced colours would show it here as well. */
      forced-color-adjust: none;
      background: transparent;
      border: 0;
      outline: none;
      cursor: text;
    }

    input::selection {
      color: transparent;
      background: transparent;
    }

    input:autofill {
      -webkit-text-fill-color: transparent;
      transition: background-color 600000s;
    }

    input:disabled {
      cursor: not-allowed;
    }
  `;

  static override forwardedAttributes: readonly string[] = [
    ...FormControl.forwardedAttributes,
    'enterkeyhint',
    'inputmode',
  ];

  /** The native input. */
  @query('input') readonly inputElement!: HTMLInputElement;

  private _value = '';
  private _length?: number;
  private _mode?: InputOTPMode;
  private _composing = false;
  private _pasted = '';
  /** The complete code last reported, so that it is reported once. */
  private _completed: string | null = null;
  private _observer?: MutationObserver;

  @state() private _selection: [number, number] | null = null;

  /** The current value. The `value` attribute is the value a form reset goes back to. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    this._value = String(value ?? '');
    this.syncForm();
    this._completed = this._value.length === this.length ? this._value : null;
  }

  /** How many characters the code has. Left out, the number of slots you wrote, or 6. */
  @property({ type: Number })
  get length(): number {
    const written = this.querySelectorAll('shadcn-input-otp-slot').length;
    return Math.max(1, Math.floor(this._length || written || 6));
  }

  set length(length: number) {
    this._length = length;
  }

  /** Which characters and which keyboard, when there is no `pattern`. `numeric` by default. */
  @property({ type: String, reflect: true })
  get mode(): InputOTPMode {
    return this._mode ?? 'numeric';
  }

  set mode(mode: InputOTPMode) {
    this._mode = mode;
  }

  /**
   * A regular expression that what has been typed has to match as a whole, so it
   * must allow a partial code. It replaces what `mode` allows.
   */
  @property({ type: String }) pattern?: string;

  /** Whether the value cannot be edited. A read-only control is not validated. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /** Shows the code as invalid and blocks the form */
  @property({ type: Boolean, reflect: true }) invalid = false;

  /** Autofill hint */
  @property({ type: String }) autocomplete = 'one-time-code';

  /** Validation message for an incomplete required code. `{length}` is the length. */
  @property({ attribute: 'incomplete-message' }) incompleteMessage = 'Enter all {length} characters.';

  /** Validation message while `invalid` is set */
  @property({ attribute: 'invalid-message' }) invalidMessage = 'The code is invalid.';

  /** A code is a text field: it keeps Enter from submitting a form with others. */
  readonly blocksImplicitSubmission = true;

  /** Selects the whole code. */
  select(): void {
    this.inputElement?.focus();
    this.inputElement?.select();
    this._readSelection();
  }

  protected get control(): HTMLInputElement | null {
    return this.inputElement;
  }

  protected formValue(): FormValue {
    return this.value;
  }

  protected override get forcedInvalid(): boolean {
    return this.invalid;
  }

  protected override validate(): Validity {
    const validity = super.validate();
    if (validity.flags.customError) return validity;
    if (this.invalid) return { flags: { customError: true }, message: this.invalidMessage };
    if (this.required && this._value.length < this.length) {
      return {
        flags: this._value ? { tooShort: true } : { valueMissing: true },
        message: this.incompleteMessage.replace('{length}', String(this.length)),
      };
    }
    return validity;
  }

  protected writeControl(): void {
    // Rewriting the input would end the composition.
    if (this._composing) return;
    this._value = this._filter(this._value);
    if (this.inputElement.value !== this._value) this.inputElement.value = this._value;
  }

  protected readControl(): void {
    const input = this.inputElement;
    const old = this._value;
    const pasted = this._pasted;
    this._pasted = '';
    // A whole code pasted over part of one replaces it.
    const next = pasted.length === this.length ? pasted : this._filter(input.value);
    if (!this._composing && input.value !== next) {
      const caret = this._filter(input.value.slice(0, input.selectionStart ?? 0)).length;
      input.value = next;
      input.setSelectionRange(caret, caret);
    }
    this._value = next;
    this.requestUpdate('value', old);
  }

  protected resetValue(): void {
    this.value = this.getAttribute('value') ?? '';
  }

  protected restoreValue(restored: FormValue): void {
    if (typeof restored === 'string') this.value = restored;
  }

  protected override userInput(): void {
    this._readSelection();
    this._announce('input-otp-change');
    if (!this._composing) this._checkComplete();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._observer = new MutationObserver(() => this.requestUpdate());
    this._observer.observe(this, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['index', 'data-invalid'],
    });
    document.addEventListener('selectionchange', this._readSelection);
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._observer?.disconnect();
    document.removeEventListener('selectionchange', this._readSelection);
    this._selection = null;
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this._fillSlots();
  }

  render() {
    const written = this.querySelector('shadcn-input-otp-slot, shadcn-input-otp-group') !== null;
    // A pattern that takes letters needs a keyboard that has them.
    const letters = !this._mode && this.pattern && (this._accepts('a') || this._accepts('A'));
    const keyboard = letters ? 'text' : this.mode;
    return html`
      <div part="root" class="root" dir="ltr" ?data-disabled=${this.isDisabled}>
        <div class="visual" aria-hidden="true">
          ${written
            ? html`<slot></slot>`
            : html`<shadcn-input-otp-group exportparts="group">
                ${Array.from({ length: this.length }, () => html`<shadcn-input-otp-slot exportparts="slot, caret"></shadcn-input-otp-slot>`)}
              </shadcn-input-otp-group>`}
        </div>
        <input
          part="input"
          type="text"
          aria-label="One-time password"
          inputmode=${keyboard === 'numeric' ? 'numeric' : 'text'}
          autocomplete=${this.autocomplete || nothing}
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          ?disabled=${this.isDisabled}
          ?readonly=${this.readonly}
          ?required=${this.required}
          @beforeinput=${this._refuse}
          @paste=${this._notePaste}
          @keydown=${this._handleKeydown}
          @pointerup=${this._selectPressed}
          @compositionstart=${this._startComposing}
          @compositionend=${this._endComposing}
          @selectionchange=${this._readSelection}
          @focus=${this._handleFocus}
          @blur=${this._handleBlur}
        />
      </div>
    `;
  }

  private _accepts(character: string, before = ''): boolean {
    const pattern = this.pattern ? compile(this.pattern) : null;
    if (pattern) return pattern.test(before + character);
    return this.mode === 'numeric' ? /^[0-9]$/.test(character) : true;
  }

  /** What of `text` can be part of the code. Full-width digits count as digits. */
  private _filter(text: string): string {
    let kept = '';
    for (const character of text.normalize('NFKC')) {
      if (kept.length >= this.length) break;
      if (this._accepts(character, kept)) kept += character;
    }
    return kept;
  }

  // Typing a character that is not allowed must not first delete the selected one.
  private _refuse(event: InputEvent): void {
    if (event.inputType !== 'insertText' || !event.data) return;
    const { value, selectionStart, selectionEnd } = this.inputElement;
    const before = value.slice(0, selectionStart ?? value.length);
    const after = value.slice(selectionEnd ?? value.length);
    if (this._filter(before + event.data + after) === this._filter(before + after)) event.preventDefault();
  }

  private _notePaste(event: ClipboardEvent): void {
    if (this.readonly || this.isDisabled) return;
    this._pasted = this._filter(event.clipboardData?.getData('text') ?? '');
    // A paste the page cancels types nothing, and must not count for what comes next.
    setTimeout(() => (this._pasted = ''));
  }

  private _startComposing(): void {
    this._composing = true;
  }

  private _endComposing(): void {
    this._composing = false;
    this.readControl();
    this.syncForm();
    this._readSelection();
    this._checkComplete();
  }

  private _checkComplete(): void {
    const complete = this._value.length === this.length ? this._value : null;
    const news = complete !== null && complete !== this._completed;
    this._completed = complete;
    if (news) this._announce('input-otp-complete');
  }

  private _announce(name: string): void {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail: { value: this.value } }));
  }

  private _handleFocus(): void {
    // Where typing carries on, not where the browser happens to put the caret.
    this.inputElement.setSelectionRange(this._value.length, this._value.length);
    this._readSelection();
  }

  private _handleBlur(): void {
    this._selection = null;
  }

  private _readSelection = (): void => {
    const input = this.inputElement;
    if (!input || this.shadowRoot?.activeElement !== input) return;
    let start = input.selectionStart ?? 0;
    let end = input.selectionEnd ?? start;
    // A full code has no room for a caret after it, so the last character is chosen.
    if (start === end && start >= this.length && !this._composing) {
      start = this.length - 1;
      input.setSelectionRange(start, end);
    }
    if (this._selection?.[0] !== start || this._selection[1] !== end) this._selection = [start, end];
  };

  /** Chooses the character in a slot, or the place where the next one goes. */
  private _choose(index: number): void {
    const typed = this._value.length;
    const at = Math.max(0, Math.min(index, typed, this.length - 1));
    this.inputElement.setSelectionRange(at, at < typed ? at + 1 : at);
    this._readSelection();
  }

  private _handleKeydown(event: KeyboardEvent): void {
    if (isComposing(event)) return;
    if (event.key === 'Enter') {
      setTimeout(() => {
        if (!event.defaultPrevented && this.form) submitImplicitly(this.form);
      });
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { selectionStart, selectionEnd } = this.inputElement;
    const start = selectionStart ?? 0;
    const end = selectionEnd ?? start;
    const target = {
      ArrowLeft: start - 1,
      ArrowRight: start === end ? start + 1 : end,
      Home: 0,
      End: this._value.length,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    this._choose(target);
  }

  // The text in the input is not where the slots are, so the press is matched to a slot.
  private _selectPressed(event: PointerEvent): void {
    if (event.button !== 0 || this.isDisabled) return;
    const distances = this._slots().map((slot) => {
      const box = slot.getBoundingClientRect();
      return Math.max(box.left - event.clientX, event.clientX - box.right, 0);
    });
    if (distances.length) this._choose(distances.indexOf(Math.min(...distances)));
  }

  private _slots(): InputOTPSlot[] {
    const written = [...this.querySelectorAll('shadcn-input-otp-slot')];
    return written.length ? written : [...this.renderRoot.querySelectorAll('shadcn-input-otp-slot')];
  }

  private _fillSlots(): void {
    const [start, end] = this._selection ?? [-1, -1];
    const focused = this._selection !== null && !this.isDisabled;
    const invalid = this.hasAttribute('data-invalid');
    this._slots().forEach((slot, position) => {
      const index = slot.index ?? position;
      const caret = focused && start === end && index === start;
      const cell = {
        character: this._value[index] ?? '',
        active: caret || (focused && index >= start && index < end),
        caret: caret && !this.readonly,
        invalid,
      };
      slot.cell = cell;
    });
    for (const group of [...this.querySelectorAll('shadcn-input-otp-group'), ...this.renderRoot.querySelectorAll('shadcn-input-otp-group')]) {
      group.toggleAttribute('data-invalid', invalid);
    }
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-input-otp': InputOTP;
    'shadcn-input-otp-group': InputOTPGroup;
    'shadcn-input-otp-slot': InputOTPSlot;
    'shadcn-input-otp-separator': InputOTPSeparator;
  }
}
