/**
 * A question: a form control that holds the answer, and the parts around its
 * answers.
 */
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { closestOfType, flatDescendants } from '../_internal/focus.js';
import { FormControl, type FormValue, type Validity } from '../_internal/form-control.js';
import { asList, missingMessage } from '../_internal/list-values.js';
import { textOf } from '../_internal/naming.js';
import { QuestionnaireChoice, QuestionnaireInput, type AnswerOwner, type QuestionnaireAnswer } from './answers.js';

export type QuestionnaireItemStatus = 'unanswered' | 'answered' | 'skipped';
export type QuestionnaireShortcutMode = 'letters' | 'numbers';

export interface QuestionnaireValueChangeDetail {
  name: string;
  /** One value, or a list in a question that takes several. */
  value: string | string[];
}

export interface QuestionnaireStatusChangeDetail {
  name: string;
  status: QuestionnaireItemStatus;
}

/** What a question tells the questionnaire it is in. */
export interface ItemOwner {
  /** Something about the question changed. */
  refresh(): void;
  /** A form reset reached the question. */
  reset(): void;
}

interface SavedState {
  checked: string[];
  inputs: [string, boolean][];
  skipped: boolean;
}

const keys: Record<QuestionnaireShortcutMode, string> = {
  letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '123456789',
};

/**
 * One question of a `shadcn-questionnaire`. It is a form control: its answer is
 * submitted with the form around it under `name`, once per value when it takes
 * several. It is valid once answered, or skipped if it is not `required`.
 *
 * To style it, it has `data-active` while shown, `data-status` (`unanswered`,
 * `answered` or `skipped`), `data-multiple` and `data-invalid`. The buttons of
 * the questionnaire have `data-status` for the question shown.
 *
 * @element shadcn-questionnaire-item
 *
 * @attr {boolean} data-invalid - There while the error shows. To show it yourself, set `invalid`.
 *
 * @slot - A `shadcn-questionnaire-title`, a description, the choices and an
 * error. They can sit inside your own layout, such as the parts of a card.
 *
 * @fires input - The native event, when the user answers.
 * @fires change - The native event, after `input`.
 * @fires {CustomEvent<QuestionnaireValueChangeDetail>} questionnaire-value-change -
 * Before the user's answer changes. Cancelable. Detail `{ name, value }`.
 * @fires {CustomEvent<QuestionnaireStatusChangeDetail>} questionnaire-status-change -
 * After the user answers, clears or skips it. Detail `{ name, status }`.
 *
 * @csspart item - The group that lays out the question.
 */
@customElement('shadcn-questionnaire-item')
export class QuestionnaireItem extends FormControl implements AnswerOwner {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]),
    :host([data-inactive]) {
      display: none;
    }

    .item {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-4);
      min-width: 0;
      outline: none;
    }
  `;

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'data-invalid'];
  }

  private _skipped = false;
  private _attempted = false;
  private _pending: string[] | null = null;
  private _status: QuestionnaireItemStatus = 'unanswered';
  private _observer?: MutationObserver;

  /** @internal The questionnaire it is in. */
  owner?: ItemOwner;

  private _shortcuts: QuestionnaireShortcutMode | null = null;

  /** Whether it takes several answers. */
  @property({ type: Boolean, reflect: true }) multiple = false;

  /** Marks the answer wrong, from your own validation. */
  @property({ type: Boolean, reflect: true }) invalid = false;

  constructor() {
    super();
    this.addEventListener('invalid', () => this.showAnswers());
  }

  /**
   * The answer: a string, empty without one, or a list when `multiple`. Setting
   * it fires nothing.
   */
  @property({ attribute: false })
  get value(): string | string[] {
    const chosen = this._pending ?? this.chosen;
    return this.multiple ? chosen : (chosen[0] ?? '');
  }

  set value(value: string | string[]) {
    const wanted = Array.isArray(value) ? asList(value) : value ? [String(value)] : [];
    this._skipped = false;
    // The answers may not be there yet: a script or a framework can be early.
    if (!this.answers.length) this._pending = wanted;
    else this.write(wanted);
    this.settle();
  }

  /** Whether it is answered, skipped or neither. */
  get status(): QuestionnaireItemStatus {
    if (this._skipped) return 'skipped';
    return this.chosen.length ? 'answered' : 'unanswered';
  }

  /** @internal The keys the choices are numbered with. */
  set shortcuts(shortcuts: QuestionnaireShortcutMode | null) {
    if (shortcuts === this._shortcuts) return;
    this._shortcuts = shortcuts;
    this.showAnswers();
  }

  /** @internal The choices and fields of this question, in order. */
  get answers(): QuestionnaireAnswer[] {
    return flatDescendants(this).filter(
      (element): element is QuestionnaireAnswer =>
        (element instanceof QuestionnaireChoice || element instanceof QuestionnaireInput) &&
        closestOfType(element, QuestionnaireItem) === this,
    );
  }

  private get chosen(): string[] {
    return this.answers
      .filter((answer) => !answer.disabled && this.isSelected(answer))
      .map((answer) => answer.value);
  }

  private isSelected(answer: QuestionnaireAnswer): boolean {
    return answer instanceof QuestionnaireChoice ? answer.checked : answer.selected && answer.filled;
  }

  private write(wanted: string[]): void {
    this._pending = null;
    const answers = this.answers;
    const list = this.multiple ? wanted : wanted.slice(0, 1);
    const rest = new Set(list);
    for (const answer of answers) {
      if (!(answer instanceof QuestionnaireChoice)) continue;
      answer.show(list.includes(answer.value));
      rest.delete(answer.value);
    }
    // What is no choice is free text.
    const [text] = rest;
    let written = false;
    for (const answer of answers) {
      if (!(answer instanceof QuestionnaireInput)) continue;
      const take: boolean = text !== undefined && !written;
      answer.restore(take ? text! : answer.value, take);
      written ||= take;
    }
  }

  /** In a question with one answer, choosing one lets go of the others. */
  private exclude(answer: QuestionnaireAnswer): void {
    if (this.multiple || !this.isSelected(answer)) return;
    for (const other of this.answers) {
      if (other === answer) continue;
      if (other instanceof QuestionnaireChoice) other.show(false);
      else other.selected = false;
    }
  }

  ask(answer: QuestionnaireAnswer, next: boolean | string): boolean {
    if (this.isDisabled) return false;
    const filled = typeof next === 'string' ? next.trim() !== '' : next;
    const value = typeof next === 'string' ? next : answer.value;
    const answers = this.answers;
    const values = this.multiple
      ? answers.flatMap((each) => {
          if (each === answer) return filled ? [value] : [];
          return !each.disabled && this.isSelected(each) ? [each.value] : [];
        })
      : filled
        ? [value]
        : answers.filter((each) => each !== answer && this.isSelected(each)).map((each) => each.value);
    return this.announce(values);
  }

  /** Fires the cancelable event for the user's new answer. */
  private announce(values: string[]): boolean {
    const detail: QuestionnaireValueChangeDetail = {
      name: this.name,
      value: this.multiple ? values : (values[0] ?? ''),
    };
    return this.dispatchEvent(
      new CustomEvent('questionnaire-value-change', { bubbles: true, composed: true, cancelable: true, detail }),
    );
  }

  take(answer: QuestionnaireAnswer): void {
    this._pending = null;
    this._skipped = false;
    this.exclude(answer);
    this.commitUserChange();
  }

  set(answer: QuestionnaireAnswer): void {
    this._skipped = false;
    this.exclude(answer);
    this.settle();
  }

  /** @internal The user skips it. `false` if the change was refused. */
  skip(): boolean {
    if (this.required || this.isDisabled) return false;
    const had = this.chosen.length > 0;
    if (had && !this.announce([])) return false;
    this._skipped = true;
    for (const answer of this.answers) {
      if (answer instanceof QuestionnaireChoice) answer.show(false);
      else answer.selected = false;
    }
    if (had) this.commitUserChange();
    else {
      this.syncForm();
      this.userChange();
    }
    return true;
  }

  /** @internal Tries to leave it forwards. Shows the error if it is not done. */
  check(): boolean {
    this._attempted = true;
    this.syncForm();
    this.showAnswers();
    return !this.willValidate || this.validity.valid;
  }

  /** @internal Focuses the answer to correct. */
  focusInvalid(): void {
    const answers = this.answers.filter((answer) => !answer.inactive);
    const filled = answers.find((answer) => answer instanceof QuestionnaireInput && this.isSelected(answer));
    const target = filled ?? answers.find((answer) => this.isTabStop(answer)) ?? answers[0];
    (target ?? this).focus();
  }

  /** The radio Tab reaches: the chosen one, or else the first. */
  private isTabStop(answer: QuestionnaireAnswer): boolean {
    if (!(answer instanceof QuestionnaireChoice)) return false;
    const radios = this.answers.filter(
      (each): each is QuestionnaireChoice => each instanceof QuestionnaireChoice && !each.inactive,
    );
    return answer === (radios.find((radio) => radio.checked) ?? radios[0]);
  }

  private get errorText(): string {
    const error = flatDescendants(this).find((element) => element instanceof QuestionnaireError);
    const own = error ? textOf(error, this).trim() : '';
    if (own) return own;
    return this.required ? 'Choose an answer to continue.' : 'Choose an answer or skip this question.';
  }

  private get showsError(): boolean {
    return this.hasAttribute('data-invalid');
  }

  protected get control(): HTMLElement | null {
    return this.renderRoot?.querySelector('.item') ?? null;
  }

  protected override get forcedInvalid(): boolean {
    if (this.isDisabled || (this._skipped && !this.required)) return false;
    return this.invalid || (this._attempted && !this.elementInternals.validity.valid);
  }

  protected override fallbackLabels(): Element[] {
    const title = flatDescendants(this).find((element) => element instanceof QuestionnaireTitle);
    return title ? [title] : [];
  }

  protected formValue(): FormValue {
    const chosen = this.chosen;
    if (this._skipped || !chosen.length || !this.name) return null;
    if (!this.multiple) return chosen[0]!;
    const data = new FormData();
    for (const value of chosen) data.append(this.name, value);
    return data;
  }

  protected override formState(): FormValue {
    const state: SavedState = { checked: [], inputs: [], skipped: this._skipped };
    for (const answer of this.answers) {
      if (answer instanceof QuestionnaireInput) state.inputs.push([answer.value, answer.selected]);
      else if (answer.checked) state.checked.push(answer.value);
    }
    return JSON.stringify(state);
  }

  protected override validate(): Validity {
    if (this._skipped && !this.required) return { flags: {}, message: '' };
    if (this.invalid) return { flags: { customError: true }, message: this.errorText };
    if (this.chosen.length) return { flags: {}, message: '' };
    return { flags: { valueMissing: true }, message: missingMessage() };
  }

  protected writeControl(): void {}

  protected readControl(): void {}

  protected resetValue(): void {
    this._skipped = false;
    this._attempted = false;
    this._pending = null;
    for (const answer of this.answers) answer.reset();
    this.applyDefaults();
    this._status = this.status;
    this.showAnswers();
    this.owner?.reset();
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state !== 'string') return;
    const saved = JSON.parse(state) as SavedState;
    const inputs = [...saved.inputs];
    for (const answer of this.answers) {
      if (answer instanceof QuestionnaireChoice) answer.show(saved.checked.includes(answer.value));
      else {
        const [value, selected] = inputs.shift() ?? ['', false];
        answer.restore(value, selected);
      }
    }
    this._skipped = saved.skipped;
    this._status = this.status;
    this.showAnswers();
  }

  /** As with native radios, the last one marked `checked` wins, and over free text. */
  private applyDefaults(): void {
    if (this.multiple) return;
    const checked = this.answers.filter((answer) => answer instanceof QuestionnaireChoice && answer.checked).pop();
    if (checked) this.exclude(checked);
  }

  protected override userInput(): void {
    this.showAnswers();
  }

  protected override userChange(): void {
    this.showAnswers();
    this.owner?.refresh();
    const status = this.status;
    if (status === this._status) return;
    this._status = status;
    const detail: QuestionnaireStatusChangeDetail = { name: this.name, status };
    this.dispatchEvent(new CustomEvent('questionnaire-status-change', { bubbles: true, composed: true, detail }));
  }

  /** After a change that is not the user's: no events. */
  private settle(): void {
    this._status = this.status;
    this.syncForm();
    this.showAnswers();
    this.owner?.refresh();
  }

  /** Takes up answers that have arrived, and tells each how to look. */
  private adopt(): void {
    const answers = this.answers;
    for (const answer of answers) answer.owner = this;
    if (this._pending && answers.length) this.write(this._pending);
    else this.applyDefaults();
    this.settle();
  }

  private showAnswers(): void {
    const answers = this.answers;
    const invalid = this.showsError;
    const disabled = this.isDisabled;
    const choices = answers.filter((answer) => answer instanceof QuestionnaireChoice);
    const enabled = choices.filter((choice) => !choice.disabled && !disabled);
    const letters = this._shortcuts ? keys[this._shortcuts] : '';
    const tabStop = enabled.find((choice) => choice.checked) ?? enabled[0];
    for (const answer of answers) {
      if (answer instanceof QuestionnaireInput) {
        answer.showState({ invalid, disabled });
        continue;
      }
      answer.showState({
        invalid,
        disabled,
        multiple: this.multiple,
        tabStop: this.multiple ? null : answer === tabStop,
        shortcut: letters[enabled.indexOf(answer)] ?? null,
        position: choices.indexOf(answer) + 1,
        total: choices.length,
      });
    }
    for (const element of flatDescendants(this)) {
      if (closestOfType(element, QuestionnaireItem) !== this) continue;
      if (element instanceof QuestionnaireChoices) element.showState(this.multiple, choices.length > 0);
      else if (element instanceof QuestionnaireError) element.showState(invalid, this.required);
      else if (element instanceof QuestionnaireTitle) {
        const described = element.nextElementSibling instanceof QuestionnaireDescription;
        element.toggleAttribute('data-described', described && element.parentElement === this);
      }
    }
    this.requestUpdate();
  }

  override formDisabledCallback(disabled: boolean): void {
    super.formDisabledCallback(disabled);
    if (this.hasUpdated) this.showAnswers();
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name === 'data-invalid' && this.hasUpdated && old !== value) this.showAnswers();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._observer = new MutationObserver((records) => {
      // Text and state attributes of the parts change what is described, not the answers.
      if (records.some((record) => record.type === 'childList')) this.adopt();
      else this.settle();
    });
    this._observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['disabled', 'value'],
    });
    if (this.hasUpdated) this.adopt();
  }

  override disconnectedCallback(): void {
    this._observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override firstUpdated(): void {
    // Answers further down upgrade first, but render after this one.
    void Promise.all(this.answers.map((answer) => answer.updateComplete)).then(() => this.adopt());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-multiple', this.multiple);
    this.dataset.status = this.status;
    if (changed.has('multiple') || changed.has('invalid') || changed.has('required') || changed.has('disabled')) {
      this.settle();
    }
  }

  override render() {
    const description = flatDescendants(this)
      .filter(
        (element) =>
          element instanceof QuestionnaireDescription && closestOfType(element, QuestionnaireItem) === this,
      )
      .map((element) => textOf(element, this));
    if (this.showsError) description.push(this.errorText);
    const text = description.join(' ').replace(/\s+/g, ' ').trim();
    return html`<div
      part="item"
      class="item"
      role="group"
      tabindex="-1"
      aria-describedby=${text ? 'description' : nothing}
    >
      <slot @slotchange=${() => this.adopt()}></slot><span id="description" hidden>${text}</span>
    </div>`;
  }
}

/**
 * The question itself. It names its item.
 *
 * @element shadcn-questionnaire-title
 *
 * @slot - The text.
 *
 * @csspart title - The box around it.
 */
@customElement('shadcn-questionnaire-title')
export class QuestionnaireTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-family: var(--font-heading, var(--font-sans));
      font-size: var(--font-size-base);
      font-weight: var(--font-medium);
      line-height: 1.375;
      text-wrap: pretty;
    }

    :host([hidden]) {
      display: none;
    }

    /* A description belongs to the title, so it takes back the gap between them. */
    :host([data-described]) .title {
      margin-block-end: calc(-1 * var(--spacing-4));
    }
  `;

  override render() {
    return html`<div part="title" class="title"><slot></slot></div>`;
  }
}

/**
 * More about the question. It describes its item.
 *
 * @element shadcn-questionnaire-description
 *
 * @slot - The text.
 */
@customElement('shadcn-questionnaire-description')
export class QuestionnaireDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      color: var(--muted-foreground);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-wrap: pretty;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * Holds the choices and the free text field of a question. With fixed choices of
 * which one is taken, it is a radio group.
 *
 * @element shadcn-questionnaire-choices
 *
 * @slot - `shadcn-questionnaire-choice` and `shadcn-questionnaire-input` elements.
 *
 * @csspart choices - The grid they are laid out in.
 */
@customElement('shadcn-questionnaire-choices')
export class QuestionnaireChoices extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .choices {
      display: grid;
      gap: var(--spacing-2);
      min-width: 0;
    }
  `;

  private _role: 'radiogroup' | 'group' | null = null;

  /** @internal Called by the question. */
  showState(multiple: boolean, hasChoices: boolean): void {
    this._role = hasChoices ? (multiple ? 'group' : 'radiogroup') : null;
    this.requestUpdate();
  }

  override render() {
    return html`<div part="choices" class="choices" role=${this._role ?? nothing}><slot></slot></div>`;
  }
}

/**
 * What is wrong with the answer, shown and announced when the question is not
 * done. Without content it says to choose an answer.
 *
 * @element shadcn-questionnaire-error
 *
 * @slot - Your own message.
 *
 * @csspart error - The alert.
 */
@customElement('shadcn-questionnaire-error')
export class QuestionnaireError extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]),
    :host([data-hidden]) {
      display: none;
    }

    .error {
      margin: 0;
      padding-block-start: var(--spacing-2);
      color: light-dark(color-mix(in oklab, var(--destructive) 85%, var(--foreground)), var(--destructive));
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }
  `;

  private _required = false;

  /** @internal Called by the question. */
  showState(invalid: boolean, required: boolean): void {
    this._required = required;
    this.toggleAttribute('data-hidden', !invalid);
    this.requestUpdate();
  }

  override render() {
    return html`<p part="error" class="error" role="alert">
      <slot>${this._required ? 'Choose an answer to continue.' : 'Choose an answer or skip this question.'}</slot>
    </p>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-questionnaire-item': QuestionnaireItem;
    'shadcn-questionnaire-title': QuestionnaireTitle;
    'shadcn-questionnaire-description': QuestionnaireDescription;
    'shadcn-questionnaire-choices': QuestionnaireChoices;
    'shadcn-questionnaire-error': QuestionnaireError;
  }
}
