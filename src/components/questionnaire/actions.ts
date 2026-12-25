/**
 * The progress and the buttons of a questionnaire. The questionnaire tells them
 * where it is and does what they ask.
 */
import { css, html, LitElement, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import '../button/button.js';
import type { ButtonSize, ButtonVariant } from '../button/button.js';
import { customElement, defineElements } from '../_internal/define.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import type { QuestionnaireItemStatus } from './item.js';

export interface QuestionnaireState {
  /** The place of the question shown, from 1. 0 without one. */
  current: number;
  /** How many questions are not disabled. */
  total: number;
  required: boolean;
  status: QuestionnaireItemStatus | null;
}

/** What a button asks of its questionnaire. */
export interface ActionOwner {
  previous(): void;
  skip(): void;
  next(): void;
  submit(): void;
}

/**
 * How far along the questionnaire is, as a progress bar with the text
 * "Question 1 of 3". For an indicator of your own, slot it and update it on
 * `questionnaire-progress-change`.
 *
 * @element shadcn-questionnaire-progress
 *
 * @slot - Shown instead of the text.
 *
 * @csspart progress - The progress bar.
 */
@customElement('shadcn-questionnaire-progress')
export class QuestionnaireProgress extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: fit-content;
      min-width: 14ch;
      color: var(--muted-foreground);
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-variant-numeric: tabular-nums;
      font-weight: var(--font-medium);
      line-height: 1rem;
    }

    :host([hidden]) {
      display: none;
    }

    .progress {
      min-height: 1lh;
    }
  `;

  private _current = 0;
  private _total = 0;

  /** The text, with `{current}` and `{total}` filled in. */
  @property({ type: String }) format = 'Question {current} of {total}';

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.progress') });
  }

  /** @internal Called by the questionnaire. */
  showState({ current, total }: QuestionnaireState): void {
    if (current === this._current && total === this._total) return;
    this._current = current;
    this._total = total;
    this.requestUpdate();
  }

  override render() {
    const known = this._total > 0;
    const text = known
      ? this.format.replace('{current}', String(this._current)).replace('{total}', String(this._total))
      : '';
    return html`<div
      part="progress"
      class="progress"
      role="progressbar"
      aria-label="Questionnaire progress"
      aria-live="polite"
      aria-valuemin=${known ? 1 : nothing}
      aria-valuemax=${known ? this._total : nothing}
      aria-valuenow=${known ? this._current : nothing}
      aria-valuetext=${known ? text : nothing}
    >
      <slot>${text}</slot>
    </div>`;
  }
}

/**
 * Lays out the buttons: previous at the start, skip and next or submit at the
 * end.
 *
 * @element shadcn-questionnaire-actions
 *
 * @slot - The questionnaire's buttons.
 */
@customElement('shadcn-questionnaire-actions')
export class QuestionnaireActions extends LitElement {
  static override styles = css`
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      align-items: center;
      gap: var(--spacing-2);
      width: 100%;
      min-height: 2.75rem;
    }

    :host([hidden]) {
      display: none;
    }

    @media (min-width: 40rem) {
      :host {
        min-height: var(--spacing-8);
      }
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

const buttonStyles = css`
  :host {
    display: inline-flex;
    grid-row: 1;
    justify-self: end;
  }

  :host([hidden]),
  :host([data-hidden]) {
    display: none;
  }

  shadcn-button::part(button) {
    min-height: 2.75rem;
  }

  @media (min-width: 40rem) {
    shadcn-button::part(button) {
      min-height: 0;
    }
  }
`;

/** What the four buttons share. */
export abstract class QuestionnaireButton extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  /** @internal The questionnaire it is in. */
  owner?: ActionOwner;

  private _visible = true;

  /** The button's look. */
  @property({ type: String }) variant: ButtonVariant = 'default';

  /** The button's size. */
  @property({ type: String }) size: ButtonSize = 'default';

  /** Whether it cannot be pressed. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected abstract readonly label: string;
  protected abstract readonly action: keyof ActionOwner;
  /** Whether Enter on an answer does what this button does. */
  protected readonly enter: boolean = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
    this.addEventListener('click', () => {
      if (!this.disabled) this.owner?.[this.action]();
    });
  }

  /** Whether it has something to do where the questionnaire is. */
  protected shows(_state: QuestionnaireState): boolean {
    return true;
  }

  /** @internal Called by the questionnaire. */
  showState(state: QuestionnaireState): void {
    this._visible = this.shows(state);
    this.toggleAttribute('data-hidden', !this._visible);
    mirrorAttribute(this, 'data-status', state.status);
    this.requestUpdate();
  }

  override click(): void {
    this.renderRoot.querySelector('shadcn-button')?.click();
  }

  override render() {
    return html`<shadcn-button
      part=${this.action}
      exportparts="button"
      variant=${this.variant}
      size=${this.size}
      aria-keyshortcuts=${this.enter && this._visible && !this.disabled ? 'Enter' : nothing}
      ?disabled=${this.disabled}
      ><slot>${this.label}</slot></shadcn-button
    >`;
  }
}

/**
 * Goes back a question. It is hidden on the first one.
 *
 * @element shadcn-questionnaire-previous
 *
 * @slot - The label, "Previous" without one.
 *
 * @csspart previous - The `shadcn-button`.
 * @csspart button - The native button.
 */
@customElement('shadcn-questionnaire-previous')
export class QuestionnairePrevious extends QuestionnaireButton {
  static override styles = [
    buttonStyles,
    css`
      :host {
        grid-column: 1;
        justify-self: start;
      }
    `,
  ];

  protected readonly label = 'Previous';
  protected readonly action = 'previous';

  constructor() {
    super();
    this.variant = 'outline';
  }

  protected override shows({ current }: QuestionnaireState): boolean {
    return current > 1;
  }
}

/**
 * Leaves an optional question unanswered on purpose. It is hidden on a required
 * one.
 *
 * @element shadcn-questionnaire-skip
 *
 * @slot - The label, "Skip" without one.
 *
 * @csspart skip - The `shadcn-button`.
 * @csspart button - The native button.
 */
@customElement('shadcn-questionnaire-skip')
export class QuestionnaireSkip extends QuestionnaireButton {
  static override styles = [
    buttonStyles,
    css`
      :host {
        grid-column: 2;
      }
    `,
  ];

  protected readonly label = 'Skip';
  protected readonly action = 'skip';

  constructor() {
    super();
    this.variant = 'outline';
  }

  protected override shows({ current, required }: QuestionnaireState): boolean {
    return current > 0 && !required;
  }
}

/**
 * Goes on to the next question, if this one is done. It is hidden on the last
 * one.
 *
 * @element shadcn-questionnaire-next
 *
 * @slot - The label, "Next" without one.
 *
 * @csspart next - The `shadcn-button`.
 * @csspart button - The native button.
 */
@customElement('shadcn-questionnaire-next')
export class QuestionnaireNext extends QuestionnaireButton {
  static override styles = [
    buttonStyles,
    css`
      :host {
        grid-column: 3;
      }
    `,
  ];

  protected readonly label = 'Next';
  protected readonly action = 'next';
  protected override readonly enter = true;

  protected override shows({ current, total }: QuestionnaireState): boolean {
    return current < total;
  }
}

/**
 * Submits the answers, on the last question. A question that is not done is
 * shown instead.
 *
 * @element shadcn-questionnaire-submit
 *
 * @slot - The label, "Submit" without one.
 *
 * @csspart submit - The `shadcn-button`.
 * @csspart button - The native button.
 */
@customElement('shadcn-questionnaire-submit')
export class QuestionnaireSubmit extends QuestionnaireButton {
  static override styles = [
    buttonStyles,
    css`
      :host {
        grid-column: 3;
      }
    `,
  ];

  protected readonly label = 'Submit';
  protected readonly action = 'submit';
  protected override readonly enter = true;

  protected override shows({ current, total }: QuestionnaireState): boolean {
    return total > 0 && current === total;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-questionnaire-progress': QuestionnaireProgress;
    'shadcn-questionnaire-actions': QuestionnaireActions;
    'shadcn-questionnaire-previous': QuestionnairePrevious;
    'shadcn-questionnaire-skip': QuestionnaireSkip;
    'shadcn-questionnaire-next': QuestionnaireNext;
    'shadcn-questionnaire-submit': QuestionnaireSubmit;
  }
}
