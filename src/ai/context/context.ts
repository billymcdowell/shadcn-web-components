import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import '../../components/button/button.js';
import '../../components/hover-card/hover-card.js';
import '../../components/progress/progress.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { knownLocale } from '../../components/_internal/known-locale.js';
import type { OpenChangeDetail } from '../../components/_internal/overlay-root.js';
import { pressToOpen } from '../inline-citation/press-to-open.js';

export type AiContextOpenChangeDetail = OpenChangeDetail;

/** Tokens, as a model reports them. */
export interface AiContextUsage {
  /** The size of the context window. Without it there is no share and no bar. */
  limit?: number;
  input?: number;
  output?: number;
  reasoning?: number;
  cached?: number;
  /** What counts against the limit. By default input, output and reasoning. */
  used?: number;
  /** In `currency`. The element does not work it out from the tokens. */
  cost?: number;
}

// The numbers may come from a server that left one out or sent nonsense.
const amount = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

/**
 * How much of the model's context window a conversation has used: a button with
 * the share, and a card with a bar, the tokens and the cost. The card opens when
 * the pointer rests on the button, on keyboard focus, and on a press or tap.
 *
 * It counts nothing itself: give it `usage`. More used than there is shows the
 * true share with a full bar.
 *
 * @element shadcn-ai-context
 *
 * @slot - More for the end of the card.
 *
 * @fires {CustomEvent<AiContextOpenChangeDetail>} ai-context-open-change - Before
 * a user action opens or closes the card. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart trigger - The button.
 * @csspart content - The card.
 * @csspart progress - The bar's box.
 */
@customElement('shadcn-ai-context')
export class AiContext extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = css`
    :host {
      display: inline-block;
    }

    :host([hidden]) {
      display: none;
    }

    .card {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-3);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-align: start;
      font-variant-numeric: tabular-nums;
    }

    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--spacing-3);
    }

    .label {
      font-weight: var(--font-medium);
    }

    .total,
    dt {
      color: var(--muted-foreground);
    }

    dl {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-1);
      margin: 0;
    }

    dd {
      margin: 0;
    }
  `;

  /** The tokens used and allowed. Nothing shows without it. */
  @property({ attribute: false }) usage?: AiContextUsage;

  /** ISO 4217 code of `usage.cost`. */
  @property({ type: String }) currency = 'USD';

  /** The locale of the numbers. By default the browser's. */
  @property({ type: String }) locale?: string;

  /** The heading of the card. */
  @property({ type: String }) label = 'Context';

  /**
   * The text of the button. `{percent}` is the share used, or the number of
   * tokens where there is no limit.
   */
  @property({ type: String, attribute: 'trigger-label' }) triggerLabel = '{percent} context';

  /** The name of the bar. */
  @property({ type: String, attribute: 'used-label' }) usedLabel = 'Context used';

  @property({ type: String, attribute: 'input-label' }) inputLabel = 'Input';
  @property({ type: String, attribute: 'output-label' }) outputLabel = 'Output';
  @property({ type: String, attribute: 'reasoning-label' }) reasoningLabel = 'Reasoning';
  @property({ type: String, attribute: 'cached-label' }) cachedLabel = 'Cached';
  @property({ type: String, attribute: 'cost-label' }) costLabel = 'Total cost';

  /** Whether the card is shown. */
  @property({ type: Boolean, reflect: true }) open = false;

  private readonly presses = pressToOpen(() => this.renderRoot.querySelector('shadcn-hover-card'));

  private handleOpenChange(event: CustomEvent<OpenChangeDetail>): void {
    event.stopPropagation();
    const change = new CustomEvent<AiContextOpenChangeDetail>('ai-context-open-change', {
      bubbles: true,
      composed: true,
      cancelable: event.cancelable,
      detail: event.detail,
    });
    if (this.dispatchEvent(change)) this.open = event.detail.open;
    else event.preventDefault();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const card = this.renderRoot.querySelector('shadcn-hover-card');
    // Writing what it already has would forget why it changed, and where focus goes.
    if (card && card.open !== this.open) card.open = this.open;
  }

  private number(options: Intl.NumberFormatOptions, value: number): string {
    return new Intl.NumberFormat(knownLocale(this.locale), options).format(value);
  }

  private tokens(value: number): string {
    return this.number({ notation: 'compact', maximumFractionDigits: 1 }, value);
  }

  private cost(value: number): string {
    // Small costs would otherwise all read as zero.
    const digits = value > 0 && value < 1 ? 4 : 2;
    try {
      return this.number({ style: 'currency', currency: this.currency, maximumFractionDigits: digits }, value);
    } catch {
      // Not a currency code.
      return `${this.number({ maximumFractionDigits: digits }, value)} ${this.currency}`;
    }
  }

  override render() {
    const { usage } = this;
    if (!usage) return nothing;
    const input = amount(usage.input);
    const output = amount(usage.output);
    const reasoning = amount(usage.reasoning);
    const cached = amount(usage.cached);
    const cost = amount(usage.cost);
    const limit = amount(usage.limit) || undefined;
    const used = amount(usage.used) ?? (input ?? 0) + (output ?? 0) + (reasoning ?? 0);
    const share = limit === undefined ? undefined : used / limit;
    const percent =
      share === undefined ? this.tokens(used) : this.number({ style: 'percent', maximumFractionDigits: 0 }, share);

    const rows: [string, string | undefined][] = [
      [this.inputLabel, input === undefined ? undefined : this.tokens(input)],
      [this.outputLabel, output === undefined ? undefined : this.tokens(output)],
      [this.reasoningLabel, reasoning === undefined ? undefined : this.tokens(reasoning)],
      [this.cachedLabel, cached === undefined ? undefined : this.tokens(cached)],
      [this.costLabel, cost === undefined ? undefined : this.cost(cost)],
    ];
    const shown = rows.filter((row): row is [string, string] => row[1] !== undefined);

    return html`<shadcn-hover-card
      open-delay="10"
      close-delay="100"
      @hover-card-open-change=${this.handleOpenChange}
    >
      <shadcn-hover-card-trigger>
        <shadcn-button
          variant="outline"
          size="sm"
          exportparts="button: trigger"
          aria-expanded=${String(this.open)}
          @pointerdown=${this.presses.pointerdown}
          @click=${this.presses.click}
          >${this.triggerLabel.replace('{percent}', () => percent)}</shadcn-button
        >
      </shadcn-hover-card-trigger>
      <shadcn-hover-card-content exportparts="content">
        <div class="card">
          <div class="row">
            <span class="label">${this.label}</span>
            <span class="total"
              ><bdi>${this.tokens(used)}</bdi>${limit === undefined
                ? nothing
                : html` / <bdi>${this.tokens(limit)}</bdi>`}</span
            >
          </div>
          ${share === undefined
            ? nothing
            : html`<shadcn-progress
                exportparts="progress"
                aria-label=${this.usedLabel}
                .value=${Math.min(share, 1) * 100}
                .locale=${knownLocale(this.locale)}
              ></shadcn-progress>`}
          ${shown.length
            ? html`<dl>
                ${shown.map(
                  ([label, value]) =>
                    html`<div class="row">
                      <dt>${label}</dt>
                      <dd><bdi>${value}</bdi></dd>
                    </div>`,
                )}
              </dl>`
            : nothing}
          <slot></slot>
        </div>
      </shadcn-hover-card-content>
    </shadcn-hover-card>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-context': AiContext;
  }
}
