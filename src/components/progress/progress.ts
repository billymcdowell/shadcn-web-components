import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { knownLocale } from '../_internal/known-locale.js';
import { NamingController, observeRoot, ownPart } from '../_internal/naming.js';
import { printedStyle } from '../_internal/state-styles.js';

interface ProgressContextValue {
  /** The formatted value, or nothing while the progress is indeterminate. */
  text: string;
}

const progressContext = createContext<ProgressContextValue>('shadcn-progress');

const finite = (value: number | null | undefined, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/**
 * How far a task has come. The bar fills from `min` to `max`. Set
 * `indeterminate`, or the `value` property to `null`, when that is not known.
 *
 * It is a `progressbar`, named by its `shadcn-progress-label`, or by
 * `aria-label` or `aria-labelledby` on the element, and otherwise "Progress".
 *
 * The element has `data-progressing`, `data-complete` or `data-indeterminate`.
 *
 * @element shadcn-progress
 *
 * @slot - `shadcn-progress-label` and `shadcn-progress-value`, shown above the bar.
 *
 * @csspart progress - The box around the content and the bar.
 * @csspart track - The bar, which has the `progressbar` role.
 * @csspart indicator - The filled part.
 *
 * @cssprop --progress-height - Height of the bar
 * @cssprop --progress-track - Color of the bar
 * @cssprop --progress-indicator - Color of the filled part
 */
@customElement('shadcn-progress')
export class Progress extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .progress {
      display: flex;
      flex-wrap: wrap;
      gap: var(--spacing-3);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }

    .track {
      position: relative;
      width: 100%;
      height: var(--progress-height, 0.25rem);
      overflow: hidden;
      background: var(--progress-track, var(--muted));
      border-radius: var(--radius-full);
      ${printedStyle}
    }

    .track:dir(rtl) {
      transform: scaleX(-1);
    }

    .indicator {
      width: 100%;
      height: 100%;
      background: var(--progress-indicator, var(--primary));
      transition: transform var(--transition-fast);
    }

    .indeterminate .indicator {
      width: 40%;
      animation: shadcn-progress-slide 1.5s ease-in-out infinite;
    }

    @keyframes shadcn-progress-slide {
      from {
        transform: translateX(-100%);
      }
      to {
        transform: translateX(250%);
      }
    }

    @keyframes shadcn-progress-pulse {
      50% {
        opacity: 0.25;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .indeterminate .indicator {
        width: 100%;
        animation: shadcn-progress-pulse 2s ease-in-out infinite;
      }
    }

    /* The two colors are all that tells how far it is, so they must stay apart. */
    @media (forced-colors: active) {
      .track {
        outline: 1px solid CanvasText;
      }

      .indicator {
        forced-color-adjust: none;
        background: Highlight;
      }
    }
  `;

  /** How far the task has come. `null` means not known. */
  @property({ type: Number }) value: number | null = 0;

  /** The value at the start */
  @property({ type: Number }) min = 0;

  /** The value when done */
  @property({ type: Number }) max = 100;

  /** How far it has come is not known. */
  @property({ type: Boolean }) indeterminate = false;

  /** How to format the value. Without it the value is shown as a percentage of the range. */
  @property({ attribute: false }) format?: Intl.NumberFormatOptions;

  /** Locale of the formatted value. The browser's by default. */
  @property({ type: String }) locale?: string;

  /** Shown and announced instead of the formatted value */
  @property({ type: String, attribute: 'value-text' }) valueText?: string;

  /**
   * Name of the progressbar when nothing else names it.
   *
   * @deprecated Use `aria-label`, or a `shadcn-progress-label`.
   */
  @property({ type: String, attribute: 'aria-label' }) label = 'Progress';

  private _context = new ContextProvider(this, { context: progressContext, initialValue: { text: '' } });

  private _stopObserving?: () => void;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('[role="progressbar"]'),
      labelledBy: () => [ownPart(this, 'shadcn-progress-label')],
      fallbackLabelledBy: () => [this.renderRoot.querySelector('.fallback-label')],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'progress';
    // A label added later renames the bar.
    this._stopObserving = observeRoot(this, ({ touched }) => {
      if (touched.has(this)) this.requestUpdate();
    });
  }

  override disconnectedCallback(): void {
    this._stopObserving?.();
    super.disconnectedCallback();
  }

  private get _state() {
    const min = finite(this.min, 0);
    const max = finite(this.max, 100) > min ? finite(this.max, 100) : min + 100;
    const indeterminate = this.indeterminate || this.value === null;
    const value = Math.min(Math.max(finite(this.value, min), min), max);
    return { min, max, value, indeterminate, ratio: (value - min) / (max - min) };
  }

  private _format(value: number, ratio: number): string {
    const options = this.format;
    const locale = knownLocale(this.locale);
    return options
      ? new Intl.NumberFormat(locale, options).format(value)
      : new Intl.NumberFormat(locale, { style: 'percent' }).format(ratio);
  }

  protected override willUpdate(): void {
    const { value, ratio, indeterminate } = this._state;
    const text = indeterminate ? '' : (this.valueText ?? this._format(value, ratio));
    if (text !== this._context.value.text) this._context.setValue({ text });
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const { indeterminate, ratio } = this._state;
    this.toggleAttribute('data-indeterminate', indeterminate);
    this.toggleAttribute('data-complete', !indeterminate && ratio === 1);
    this.toggleAttribute('data-progressing', !indeterminate && ratio < 1);
  }

  /* The progressbar is named by NamingController, which the rule cannot see. */
  /* eslint-disable lit-a11y/accessible-name */
  override render() {
    const { min, max, value, ratio, indeterminate } = this._state;
    return html`<div part="progress" class="progress">
      <slot></slot>
      <div
        part="track"
        class="track ${indeterminate ? 'indeterminate' : ''}"
        role="progressbar"
        aria-valuemin=${min}
        aria-valuemax=${max}
        aria-valuenow=${indeterminate ? nothing : value}
        aria-valuetext=${indeterminate ? nothing : this._context.value.text}
      >
        <div
          part="indicator"
          class="indicator"
          style=${inlineStyle({ transform: indeterminate ? undefined : `translateX(-${(1 - ratio) * 100}%)` })}
        ></div>
      </div>
      <span class="fallback-label" hidden>${this.label}</span>
    </div>`;
  }
  /* eslint-enable lit-a11y/accessible-name */
}

/**
 * The visible name of a progress bar.
 *
 * @element shadcn-progress-label
 *
 * @slot - The name.
 */
@customElement('shadcn-progress-label')
export class ProgressLabel extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
      overflow-wrap: break-word;
      font-weight: var(--font-medium);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'progress-label';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The value of a progress bar as text, at the far end of the line. It is empty
 * while the progress is indeterminate, unless it has content of its own.
 *
 * @element shadcn-progress-value
 *
 * @slot - Text to show instead of the formatted value.
 *
 * @csspart value - The text.
 */
@customElement('shadcn-progress-value')
export class ProgressValue extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: 1 1 auto;
      text-align: end;
      color: var(--muted-foreground);
      font-variant-numeric: tabular-nums;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  private _progress = new ContextConsumer(this, { context: progressContext, subscribe: true });

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'progress-value';
  }

  // The bar says its value itself, so this text is not read a second time.
  override render() {
    return html`<span part="value" aria-hidden="true"><slot>${this._progress.value?.text ?? ''}</slot></span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-progress': Progress;
    'shadcn-progress-label': ProgressLabel;
    'shadcn-progress-value': ProgressValue;
  }
}
