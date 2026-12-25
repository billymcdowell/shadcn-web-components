import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import '../../components/button/button.js';
import '../../components/hover-card/hover-card.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import type { OpenChangeDetail } from '../../components/_internal/overlay-root.js';
import { safeUrl } from '../../components/_internal/safe-url.js';
import { pressToOpen } from './press-to-open.js';

export type AiInlineCitationOpenChangeDetail = OpenChangeDetail;

/** The name of the site, as a person would say it. */
function hostname(url: string): string {
  try {
    return new URL(url, document.baseURI).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * A source in the sentence it supports: a small button with the name of the
 * site, and a card with the title, a description and the link. The card opens
 * when the pointer rests on the button, on keyboard focus, and on a press or
 * tap.
 *
 * `url` may come from a model: only `http`, `https`, `mailto` and `tel` become a
 * link. Anything else is shown as text.
 *
 * @element shadcn-ai-inline-citation
 *
 * @slot - More for the card, such as a quotation.
 *
 * @fires {CustomEvent<AiInlineCitationOpenChangeDetail>} ai-inline-citation-open-change -
 * Before a user action opens or closes the card. Cancelable. Detail
 * `{ open, reason }`.
 *
 * @csspart trigger - The button in the sentence.
 * @csspart content - The card.
 */
@customElement('shadcn-ai-inline-citation')
export class AiInlineCitation extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = css`
    :host {
      display: inline;
    }

    :host([hidden]) {
      display: none;
    }

    .card {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-1);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      overflow-wrap: anywhere;
      text-align: start;
    }

    .heading {
      font-weight: var(--font-medium);
    }

    .description {
      margin: 0;
      color: var(--muted-foreground);
    }

    .link {
      align-self: flex-start;
      border-radius: var(--radius-sm);
      color: var(--muted-foreground);
      font-size: var(--font-size-xs);
      line-height: 1rem;
      text-decoration: none;
      text-underline-offset: 4px;
      outline: none;
    }

    a.link:hover {
      text-decoration-line: underline;
    }

    a.link:focus-visible {
      outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  /** Where the source is. */
  @property({ type: String }) url?: string;

  /** The title of the source. */
  @property({ type: String }) heading?: string;

  /** What the source says, in short. */
  @property({ type: String }) description?: string;

  /** The text of the button, instead of the name of the site. */
  @property({ type: String }) label?: string;

  /** Read after the link, which opens in a new tab. */
  @property({ type: String, attribute: 'new-tab-label' }) newTabLabel = '(opens in a new tab)';

  /** Whether the card is shown. */
  @property({ type: Boolean, reflect: true }) open = false;

  private readonly presses = pressToOpen(() => this.renderRoot.querySelector('shadcn-hover-card'));

  private handleOpenChange(event: CustomEvent<OpenChangeDetail>): void {
    event.stopPropagation();
    const change = new CustomEvent<AiInlineCitationOpenChangeDetail>('ai-inline-citation-open-change', {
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

  override render() {
    const link = safeUrl(this.url);
    const site = link ? hostname(link) : '';
    const text = this.label || site || this.heading || this.url;
    if (!text) return nothing;
    return html`<shadcn-hover-card
      open-delay="10"
      close-delay="100"
      @hover-card-open-change=${this.handleOpenChange}
    >
      <shadcn-hover-card-trigger>
        <shadcn-button
          variant="secondary"
          size="xs"
          exportparts="button: trigger"
          aria-expanded=${String(this.open)}
          @pointerdown=${this.presses.pointerdown}
          @click=${this.presses.click}
          ><span dir=${text === site ? 'ltr' : 'auto'}>${text}</span></shadcn-button
        >
      </shadcn-hover-card-trigger>
      <shadcn-hover-card-content exportparts="content">
        <div class="card">
          ${this.heading ? html`<div class="heading" dir="auto">${this.heading}</div>` : nothing}
          ${this.description ? html`<p class="description" dir="auto">${this.description}</p>` : nothing}
          <slot></slot>
          ${link
            ? html`<a class="link" href=${link} target="_blank" rel="noreferrer noopener"
                ><bdi dir="ltr">${site || link}</bdi><span class="sr-only"> ${this.newTabLabel}</span></a
              >`
            : this.url
              ? html`<bdi class="link" dir="ltr">${this.url}</bdi>`
              : nothing}
        </div>
      </shadcn-hover-card-content>
    </shadcn-hover-card>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-inline-citation': AiInlineCitation;
  }
}
