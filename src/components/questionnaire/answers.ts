/**
 * The answers of a question: the fixed choices and the free text field. The
 * question owns what is selected; an answer draws it and reports what the user
 * does.
 */
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { checkIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';
import { focusStyle, invalidStyle, printedStyle } from '../_internal/state-styles.js';

export type QuestionnaireInputType =
  | 'date'
  | 'datetime-local'
  | 'email'
  | 'month'
  | 'number'
  | 'password'
  | 'search'
  | 'tel'
  | 'text'
  | 'time'
  | 'url'
  | 'week';

/** What an answer asks of the question it is in. */
export interface AnswerOwner {
  /** The user is about to answer. `false` refuses it. */
  ask(answer: QuestionnaireAnswer, next: boolean | string): boolean;
  /** The user's answer has reached the element. */
  take(answer: QuestionnaireAnswer): void;
  /** A script changed an answer. */
  set(answer: QuestionnaireAnswer): void;
}

export interface AnswerState {
  invalid: boolean;
  disabled: boolean;
}

export interface ChoiceState extends AnswerState {
  multiple: boolean;
  /** For a radio, whether Tab reaches it; `null` leaves a checkbox alone. */
  tabStop: boolean | null;
  shortcut: string | null;
  position: number;
  total: number;
}

export type QuestionnaireAnswer = QuestionnaireChoice | QuestionnaireInput;

const shadowOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

/**
 * One fixed answer: a radio button, or a checkbox when its question takes
 * several. The whole card is the control, and its content is the label.
 *
 * @element shadcn-questionnaire-choice
 *
 * @slot - The label, and a `shadcn-questionnaire-choice-description`. Text only:
 * the control lies over it, so a link in it cannot be clicked.
 *
 * @csspart choice - The card.
 * @csspart choice-input - The native radio button or checkbox, invisible over the card.
 * @csspart choice-indicator - The circle or box that shows the state.
 * @csspart choice-label - What holds the slotted content.
 * @csspart choice-shortcut - The key that chooses it.
 */
@customElement('shadcn-questionnaire-choice')
export class QuestionnaireChoice extends LitElement {
  static override shadowRootOptions = shadowOptions;

  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .choice {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: var(--spacing-2-5);
      box-sizing: border-box;
      min-height: 2.75rem;
      padding: var(--spacing-2-5) var(--spacing-3);
      border: 1px solid var(--input);
      border-radius: var(--radius-lg);
      background-color: light-dark(transparent, color-mix(in oklab, var(--input) 20%, transparent));
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-align: start;
      cursor: pointer;
      -webkit-user-select: none;
      user-select: none;
      transition:
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    @media (hover: hover) {
      .choice:hover {
        background-color: color-mix(in oklab, var(--muted) 50%, transparent);
      }
    }

    :host([data-checked]) .choice {
      border-color: color-mix(in oklab, var(--primary) 40%, transparent);
      background-color: var(--muted);
    }

    .choice:has(input:focus-visible) {
      ${focusStyle}
    }

    :host([data-invalid]) .choice {
      border-color: var(--destructive);
    }

    :host([data-invalid]) .choice:has(input:focus-visible) {
      ${invalidStyle}
    }

    .choice:has(input:disabled) {
      cursor: not-allowed;
      opacity: 0.5;
    }

    input {
      position: absolute;
      z-index: 1;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: inherit;
    }

    .indicator {
      display: grid;
      flex: none;
      place-content: center;
      box-sizing: border-box;
      width: 1rem;
      height: 1rem;
      translate: 0 calc(var(--spacing-1) * 0.45);
      border: 1px solid var(--input);
      border-radius: min(4px, var(--radius-sm));
      background-color: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
      color: var(--primary-foreground);
      ${printedStyle}
    }

    :host([data-described]) .indicator {
      translate: 0 calc(var(--spacing-1) * 0.5);
    }

    .indicator.radio {
      border-radius: var(--radius-full);
    }

    .indicator > * {
      visibility: hidden;
    }

    :host([data-checked]) .indicator {
      border-color: var(--primary);
      background-color: var(--primary);
    }

    :host([data-checked]) .indicator > * {
      visibility: visible;
    }

    .dot {
      width: 0.5rem;
      height: 0.5rem;
      border-radius: var(--radius-full);
      background-color: currentColor;
    }

    .indicator svg {
      display: block;
      width: 0.875rem;
      height: 0.875rem;
    }

    .label {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--spacing-0-5);
      min-width: 0;
      line-height: 1.375;
    }

    .shortcut {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      width: 1.25rem;
      height: 1.25rem;
      margin-inline-start: auto;
      border: 1px solid var(--input);
      border-radius: var(--radius-md);
      background-color: var(--background);
      color: var(--muted-foreground);
      font-family: var(--font-mono);
      font-size: 0.625rem;
      font-weight: var(--font-medium);
    }

    .shortcut[hidden] {
      display: none;
    }

    @media (forced-colors: active) {
      :host([data-checked]) .indicator {
        forced-color-adjust: none;
        border-color: Highlight;
        background-color: Highlight;
        color: HighlightText;
      }
    }
  `;

  private _checked = false;
  private _changed = false;
  private _state: ChoiceState = {
    multiple: false,
    tabStop: null,
    shortcut: null,
    position: 0,
    total: 0,
    invalid: false,
    disabled: false,
  };

  /** @internal The question it is in. */
  owner?: AnswerOwner;

  /** What is submitted when it is chosen. */
  @property({ type: String }) value = '';

  /** Whether it cannot be chosen. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Whether it is chosen. The `checked` attribute is what a form reset goes back to. */
  @property({ type: Boolean })
  get checked(): boolean {
    return this._checked;
  }

  set checked(checked: boolean) {
    this._changed = true;
    this.show(Boolean(checked));
    this.owner?.set(this);
  }

  /** Whether it takes no input, from its own attribute or its question. */
  get inactive(): boolean {
    return this.disabled || this._state.disabled;
  }

  /** The key that chooses it, when the questionnaire shows shortcuts. */
  get shortcut(): string | null {
    return this._state.shortcut;
  }

  private get input(): HTMLInputElement | null {
    return this.renderRoot?.querySelector('input') ?? null;
  }

  constructor() {
    super();
    new NamingController(this, { target: () => this.input });
  }

  /** @internal Called by the question to draw the selection. */
  show(checked: boolean): void {
    const old = this._checked;
    this._checked = checked;
    if (this.input) this.input.checked = checked;
    this.toggleAttribute('data-checked', checked);
    this.requestUpdate('checked', old);
  }

  /** @internal Called by the question. */
  showState(state: ChoiceState): void {
    this._state = state;
    this.toggleAttribute('data-invalid', state.invalid);
    this.requestUpdate();
  }

  /** @internal Goes back to what the page says. */
  reset(): void {
    this._changed = false;
    this.show(this.hasAttribute('checked'));
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    // The attribute is the default, as on a native control.
    if (name === 'checked') {
      if (this._changed) return;
      this.show(value !== null);
      this.owner?.set(this);
      return;
    }
    super.attributeChangedCallback(name, old, value);
  }

  override focus(options?: FocusOptions): void {
    this.input?.focus(options);
  }

  override click(): void {
    this.input?.click();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.input!.checked = this._checked;
  }

  override render() {
    const { multiple, tabStop, shortcut, position, total, invalid } = this._state;
    return html`<label part="choice" class="choice">
      <input
        part="choice-input"
        type=${multiple ? 'checkbox' : 'radio'}
        tabindex=${tabStop === null ? nothing : tabStop ? '0' : '-1'}
        ?disabled=${this.inactive}
        aria-invalid=${invalid ? 'true' : nothing}
        aria-keyshortcuts=${shortcut && !this.inactive ? shortcut : nothing}
        aria-posinset=${multiple || !position ? nothing : position}
        aria-setsize=${multiple || !total ? nothing : total}
        @click=${this.handleClick}
        @input=${this.stop}
        @change=${this.handleChange}
      />
      <span part="choice-indicator" class="indicator ${multiple ? 'checkbox' : 'radio'}" aria-hidden="true"
        >${multiple ? checkIcon() : html`<span class="dot"></span>`}</span
      >
      <span part="choice-label" class="label"><slot></slot></span>
      <span part="choice-shortcut" class="shortcut" aria-hidden="true" ?hidden=${!shortcut}>${shortcut}</span>
    </label>`;
  }

  private handleClick(event: MouseEvent): void {
    const input = event.currentTarget as HTMLInputElement;
    // Preventing the click is what puts a native control back.
    if (input.checked !== this._checked && this.owner?.ask(this, input.checked) === false) event.preventDefault();
  }

  // The question speaks for its answers, so the native events end here.
  private stop(event: Event): void {
    event.stopPropagation();
  }

  private handleChange(event: Event): void {
    event.stopPropagation();
    this._changed = true;
    this.show((event.currentTarget as HTMLInputElement).checked);
    this.owner?.take(this);
  }
}

/**
 * A second line under the label of a choice.
 *
 * @element shadcn-questionnaire-choice-description
 *
 * @slot - The text.
 */
@customElement('shadcn-questionnaire-choice-description')
export class QuestionnaireChoiceDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      color: var(--muted-foreground);
      font-weight: var(--font-normal);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.closest('shadcn-questionnaire-choice')?.toggleAttribute('data-described', true);
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A free text answer. Typing in it chooses it, and in a question that takes one
 * answer that clears the fixed choices. Picking a choice again keeps the text
 * but does not submit it.
 *
 * Give it an accessible name with `aria-label`, `aria-labelledby` or a label: a
 * placeholder is not one.
 *
 * @element shadcn-questionnaire-input
 *
 * @csspart input - The native input.
 */
@customElement('shadcn-questionnaire-input')
export class QuestionnaireInput extends LitElement {
  static override shadowRootOptions = shadowOptions;

  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    input {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      height: var(--spacing-8);
      min-height: 2.75rem;
      margin: 0;
      padding: var(--spacing-1) var(--spacing-2-5);
      border: 1px solid var(--input);
      border-radius: var(--radius-lg);
      background-color: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: var(--font-size-base);
      outline: none;
      transition:
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    input::placeholder {
      color: var(--muted-foreground);
    }

    input:focus-visible {
      ${focusStyle}
    }

    input[aria-invalid='true'] {
      ${invalidStyle}
    }

    input:disabled {
      cursor: not-allowed;
      opacity: 0.5;
    }

    @media (min-width: 40rem) {
      input {
        min-height: 0;
      }
    }

    @media (min-width: 48rem) {
      input {
        font-size: var(--font-size-sm);
      }
    }
  `;

  private _value = '';
  private _changed = false;
  private _state: AnswerState = { invalid: false, disabled: false };

  /** @internal The question it is in. */
  owner?: AnswerOwner;

  /** @internal Whether what is in it is part of the answer. The question decides. */
  selected = false;

  /** The kind of text, as on a native input. */
  @property({ type: String }) type: QuestionnaireInputType = 'text';

  /** What it shows while empty. */
  @property({ type: String }) placeholder = '';

  /** What the browser may fill in, as on a native input. */
  @property({ type: String }) autocomplete = '';

  /** Whether it takes no input. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The text. The `value` attribute is what a form reset goes back to. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    this._changed = true;
    this.write(value ?? '');
    this.selected = this.filled;
    this.owner?.set(this);
  }

  /** Whether there is something in it. */
  get filled(): boolean {
    return this._value.trim() !== '';
  }

  /** Whether it takes no input, from its own attribute or its question. */
  get inactive(): boolean {
    return this.disabled || this._state.disabled;
  }

  private get input(): HTMLInputElement | null {
    return this.renderRoot?.querySelector('input') ?? null;
  }

  constructor() {
    super();
    new NamingController(this, { target: () => this.input });
  }

  private write(value: string): void {
    const old = this._value;
    this._value = value;
    if (this.input && this.input.value !== value) this.input.value = value;
    this.requestUpdate('value', old);
  }

  /** @internal Called by the question. */
  showState(state: AnswerState): void {
    this._state = state;
    this.toggleAttribute('data-invalid', state.invalid);
    this.requestUpdate();
  }

  /** @internal Puts back text and selection, as a restored form does. */
  restore(value: string, selected: boolean): void {
    this._changed = true;
    this.write(value);
    this.selected = selected;
  }

  /** @internal Goes back to what the page says. */
  reset(): void {
    this._changed = false;
    this.write(this.getAttribute('value') ?? '');
    this.selected = this.filled;
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    if (name === 'value') {
      if (this._changed) return;
      this.write(value ?? '');
      this.selected = this.filled;
      this.owner?.set(this);
      return;
    }
    super.attributeChangedCallback(name, old, value);
  }

  override focus(options?: FocusOptions): void {
    this.input?.focus(options);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.input!.value !== this._value) this.input!.value = this._value;
  }

  override render() {
    return html`<input
      part="input"
      type=${this.type}
      placeholder=${this.placeholder || nothing}
      autocomplete=${this.autocomplete || nothing}
      ?disabled=${this.inactive}
      aria-invalid=${this._state.invalid ? 'true' : nothing}
      data-filled=${this.filled ? '' : nothing}
      @input=${this.handleInput}
      @change=${this.stop}
    />`;
  }

  private stop(event: Event): void {
    event.stopPropagation();
  }

  private handleInput(event: Event): void {
    event.stopPropagation();
    const input = event.currentTarget as HTMLInputElement;
    if (this.owner?.ask(this, input.value) === false) {
      input.value = this._value;
      return;
    }
    this._changed = true;
    this.write(input.value);
    this.selected = this.filled;
    this.owner?.take(this);
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-questionnaire-choice': QuestionnaireChoice;
    'shadcn-questionnaire-choice-description': QuestionnaireChoiceDescription;
    'shadcn-questionnaire-input': QuestionnaireInput;
  }
}
