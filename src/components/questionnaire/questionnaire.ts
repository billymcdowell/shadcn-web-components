import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { isComposing } from '../_internal/composing.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { closestOfType, deepActiveElement, flatContains, flatDescendants } from '../_internal/focus.js';
import { requestSubmit } from '../_internal/form-methods.js';
import { isSubmitAttempt } from '../_internal/submit-attempt.js';
import {
  QuestionnaireButton,
  QuestionnaireProgress,
  type ActionOwner,
  type QuestionnaireState,
} from './actions.js';
import { QuestionnaireChoice, QuestionnaireInput, type QuestionnaireAnswer } from './answers.js';
import { QuestionnaireItem, type ItemOwner, type QuestionnaireShortcutMode } from './item.js';

export interface QuestionnaireItemChangeDetail {
  /** The `name` of the question it is about to show. */
  item: string;
  previousItem: string;
}

export interface QuestionnaireProgressChangeDetail {
  current: number;
  total: number;
}

export interface QuestionnaireSubmitDetail {
  /** The answered questions, by `name`. */
  values: Record<string, string | string[]>;
}

const textless = new Set(['button', 'checkbox', 'radio', 'reset', 'submit']);

/** Whether keys typed there are text, or move a caret or a value. */
const takesText = (element: Element): boolean =>
  element instanceof HTMLTextAreaElement ||
  element instanceof HTMLSelectElement ||
  (element instanceof HTMLInputElement && !textless.has(element.type)) ||
  (element instanceof HTMLElement && element.isContentEditable);

/** The kinds of field where up and down do nothing while empty. */
const lineTypes = new Set(['email', 'password', 'search', 'tel', 'text', 'url']);

/**
 * Asks questions one at a time: one choice, several or free text, with progress
 * and previous, skip, next and submit. Inside a `<form>`, each question submits
 * its answer under its `name`, and the form resets, validates and restores it.
 *
 * A question must be answered, or skipped if it is not `required`, before the
 * questionnaire moves past it or submits.
 *
 * The arrow keys move between answers, left and right between questions, and
 * Enter on a chosen answer goes on, as Control or Command with Enter does from
 * anywhere. With `shortcuts`, a letter or number chooses an answer.
 *
 * The user's steps and answers are announced by events before they happen, and
 * `preventDefault()` refuses them. Setting `item` or an answer from a script
 * fires nothing. `next()`, `previous()`, `skip()` and `submit()` do what the
 * buttons do, events and validation included.
 *
 * @element shadcn-questionnaire
 *
 * @slot - `shadcn-questionnaire-item` elements, progress and actions, in any
 * layout of your own.
 *
 * @fires {CustomEvent<QuestionnaireItemChangeDetail>} questionnaire-item-change -
 * Before the user moves to another question. Cancelable. Detail
 * `{ item, previousItem }`.
 * @fires {CustomEvent<QuestionnaireProgressChangeDetail>} questionnaire-progress-change -
 * After the place or the number of questions changes. Detail `{ current, total }`.
 * @fires {CustomEvent<QuestionnaireSubmitDetail>} questionnaire-submit - When the
 * user completes it, before the form is submitted. Cancelable. Detail
 * `{ values }`.
 */
@customElement('shadcn-questionnaire')
export class Questionnaire extends LitElement implements ActionOwner, ItemOwner {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-4);
      width: 100%;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** The `name` of the question shown. */
  @property({ type: String, reflect: true }) item = '';

  /** The `name` of the question to start at, and to return to on a form reset. */
  @property({ type: String, attribute: 'default-item' }) defaultItem = '';

  /** Which keys choose an answer. None without this. */
  @property({ type: String, reflect: true }) shortcuts?: QuestionnaireShortcutMode;

  private observer?: MutationObserver;
  private shown?: QuestionnaireItem;
  private progress = '';
  private reporting = false;

  constructor() {
    super();
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('invalid', this.handleInvalid, true);
  }

  private own<T extends Element>(type: abstract new (...args: never[]) => T): T[] {
    return flatDescendants(this).filter(
      (element): element is Element & T => element instanceof type && closestOfType(element, Questionnaire) === this,
    );
  }

  /** The questions that are not disabled, in order. */
  private get items(): QuestionnaireItem[] {
    return this.own(QuestionnaireItem).filter((item) => !item.disabled);
  }

  private get active(): QuestionnaireItem | undefined {
    return this.items.find((item) => item.name === this.item);
  }

  /** The place of the question shown, from 1. */
  get current(): number {
    return this.items.findIndex((item) => item.name === this.item) + 1;
  }

  /** How many questions are not disabled. */
  get total(): number {
    return this.items.length;
  }

  /** The answered questions, by `name`. */
  get values(): Record<string, string | string[]> {
    return Object.fromEntries(
      this.items.filter((item) => item.status === 'answered').map((item) => [item.name, item.value]),
    );
  }

  /** Goes back a question. */
  previous(): void {
    const items = this.items;
    const index = this.current - 1;
    if (index > 0) this.navigate(items[index - 1]!);
  }

  /** Goes on if the question shown is done, and submits after the last one. */
  next(): void {
    const item = this.active;
    if (!item) return;
    if (!item.check()) return item.focusInvalid();
    const following = this.items[this.current];
    if (following) this.navigate(following);
    else this.submit();
  }

  /** Skips the question shown, unless it is required, and goes on. */
  skip(): void {
    const item = this.active;
    if (!item?.skip()) return;
    const following = this.items[this.current];
    if (following) this.navigate(following);
    else this.submit();
  }

  /**
   * Submits the form around it once every question is done, and shows the first
   * that is not.
   */
  submit(): void {
    const items = this.items;
    const unfinished = items.find((item) => !item.check());
    if (unfinished) {
      if (unfinished.name === this.item) unfinished.focusInvalid();
      else this.navigate(unfinished, 'invalid');
      return;
    }
    const detail: QuestionnaireSubmitDetail = { values: this.values };
    const event = new CustomEvent('questionnaire-submit', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail,
    });
    if (!this.dispatchEvent(event)) return;
    const form = items[0]?.form ?? this.closest('form');
    if (form) requestSubmit(form);
  }

  /** A step the user takes. */
  private navigate(next: QuestionnaireItem, focus: 'item' | 'invalid' | 'none' = 'item'): void {
    const detail: QuestionnaireItemChangeDetail = { item: next.name, previousItem: this.item };
    const event = new CustomEvent('questionnaire-item-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail,
    });
    if (!this.dispatchEvent(event)) return;
    this.shown = next;
    this.item = next.name;
    this.sync();
    if (focus === 'item') next.focus();
    else if (focus === 'invalid') next.focusInvalid();
  }

  refresh(): void {
    this.requestUpdate();
  }

  reset(): void {
    // Every question reports; one move after them all is enough.
    queueMicrotask(() => {
      this.item = '';
      this.sync();
    });
  }

  /** Shows the question named, and tells every part where the questionnaire is. */
  private sync(): void {
    const items = this.items;
    let active = items.find((item) => item.name === this.item);
    if (!active) {
      const start = this.item ? undefined : items.find((item) => item.name === this.defaultItem);
      active = start ?? items[0];
      if (active) this.item = active.name;
    }

    // Asked before the old question is hidden, which would drop focus.
    const moved = this.shown !== undefined && active !== undefined && this.shown !== active;
    const hadFocus = moved && flatContains(this, deepActiveElement());
    this.shown = active;

    for (const item of this.own(QuestionnaireItem)) {
      item.owner = this;
      item.shortcuts = this.shortcuts ?? null;
      item.toggleAttribute('data-active', item === active);
      item.toggleAttribute('data-inactive', item !== active);
    }
    if (hadFocus) active!.focus();

    const state: QuestionnaireState = {
      current: active ? items.indexOf(active) + 1 : 0,
      total: items.length,
      required: active?.required ?? false,
      status: active?.status ?? null,
    };
    for (const progress of this.own(QuestionnaireProgress)) progress.showState(state);
    for (const button of this.own<QuestionnaireButton>(QuestionnaireButton)) {
      button.owner = this;
      button.showState(state);
    }

    const progress = `${state.current}/${state.total}`;
    if (progress === this.progress) return;
    this.progress = progress;
    const detail: QuestionnaireProgressChangeDetail = { current: state.current, total: state.total };
    this.dispatchEvent(new CustomEvent('questionnaire-progress-change', { bubbles: true, composed: true, detail }));
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new MutationObserver(() => this.requestUpdate());
    this.observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'name', 'required'],
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.sync();
  }

  override render() {
    return html`<slot @slotchange=${() => this.requestUpdate()}></slot>`;
  }

  // The browser cannot point at a question that is not shown, so it is shown.
  private handleInvalid = (event: Event): void => {
    const item = event.target;
    if (!(item instanceof QuestionnaireItem) || closestOfType(item, Questionnaire) !== this) return;
    if (!isSubmitAttempt()) return;
    event.preventDefault();
    item.check();
    // The browser reports every invalid field in turn; the first one counts.
    if (this.reporting) return;
    this.reporting = true;
    setTimeout(() => (this.reporting = false));
    // A field ahead of the questionnaire keeps the focus the browser gives it.
    const first = [...(item.form?.elements ?? [])].find(
      (element) => (element as HTMLInputElement).willValidate && !(element as HTMLInputElement).validity.valid,
    );
    const focus = first === item;
    if (item.name !== this.item) this.navigate(item, focus ? 'invalid' : 'none');
    else if (focus) item.focusInvalid();
  };

  private handleKeydown = (event: KeyboardEvent): void => {
    const item = this.active;
    if (event.defaultPrevented || isComposing(event) || !item) return;
    const { key } = event;

    if (key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      if (!event.repeat) this.next();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const path = event.composedPath();
    const origin = path[0] as Element;
    const answers = item.answers;
    const answer = answers.find((each) => path.includes(each));
    const onItem = origin === item.shadowRoot?.querySelector('.item');
    const radio = answer instanceof QuestionnaireChoice && !item.multiple;

    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (!answer && !onItem) return;
      // In a field with text in it, or a number or a date, they belong to the field.
      if (answer instanceof QuestionnaireInput && (answer.filled || !lineTypes.has(answer.type))) return;
      if (this.moveFocus(item, answer, key === 'ArrowDown' ? 1 : -1)) event.preventDefault();
      return;
    }

    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (event.shiftKey || takesText(origin)) return;
      const onward = key === (isRtl(this) ? 'ArrowLeft' : 'ArrowRight');
      // Radios move among themselves with these, as native ones do.
      if (radio) {
        if (this.moveFocus(item, answer, onward ? 1 : -1)) event.preventDefault();
        return;
      }
      const onButton = path.some((node) => node instanceof QuestionnaireButton);
      if (!answer && !onItem && !onButton) return;
      event.preventDefault();
      if (event.repeat) return;
      if (!onward) this.previous();
      else if (item.status !== 'unanswered') this.next();
      return;
    }

    if (key === 'Enter') {
      if (!answer || event.shiftKey) return;
      event.preventDefault();
      const chosen = answer instanceof QuestionnaireChoice ? answer.checked : answer.selected && answer.filled;
      if (chosen && !event.repeat) this.next();
      return;
    }

    if (!this.shortcuts || takesText(origin) || key.length !== 1) return;
    const choice = answers.find(
      (each): each is QuestionnaireChoice =>
        each instanceof QuestionnaireChoice && each.shortcut === key.toUpperCase(),
    );
    if (!choice || choice.inactive) return;
    event.preventDefault();
    if (event.repeat) return;
    choice.focus();
    choice.click();
  };

  /** Moves to the answer beside `from`, choosing it if it is a radio. */
  private moveFocus(item: QuestionnaireItem, from: QuestionnaireAnswer | undefined, step: 1 | -1): boolean {
    const answers = item.answers.filter((answer) => !answer.inactive);
    if (!answers.length) return false;
    const chosen = answers.find((answer) => answer instanceof QuestionnaireChoice && answer.checked);
    const next = from
      ? answers[(answers.indexOf(from) + step + answers.length) % answers.length]!
      : (chosen ?? answers[step > 0 ? 0 : answers.length - 1]!);
    next.focus();
    if (next instanceof QuestionnaireChoice && !item.multiple) next.click();
    return true;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-questionnaire': Questionnaire;
  }
}
