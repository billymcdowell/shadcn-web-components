import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';

export type TypographyVariant =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'p'
  | 'blockquote'
  | 'list'
  | 'lead'
  | 'large'
  | 'small'
  | 'muted'
  | 'inline-code';

/**
 * Text in the styles of the shadcn/ui typography page, as the element the style
 * stands for. A heading, a paragraph, a quote or a list is spaced from what is
 * before it, unless it comes first.
 *
 * @element shadcn-typography
 *
 * @slot - The text. For `list`, the `li` elements.
 *
 * @csspart text - The heading, paragraph, list or other element.
 */
@customElement('shadcn-typography')
export class Typography extends LitElement {
  static override styles = css`
    :host {
      display: block;
      overflow-wrap: break-word;
      font-family: var(--font-sans);
      color: var(--foreground);
    }

    :host([hidden]) {
      display: none;
    }

    :host([variant='large']),
    :host([variant='small']),
    :host([variant='muted']),
    :host([variant='inline-code']) {
      display: inline;
    }

    /* For a link to the heading, so that a fixed header does not cover it. */
    :host([variant='h1']),
    :host([variant='h2']),
    :host([variant='h3']),
    :host([variant='h4']) {
      scroll-margin-top: 5rem;
    }

    .text {
      margin: 0;
    }

    .h1,
    .h2,
    .h3,
    .h4 {
      font-family: var(--font-heading, var(--font-sans));
      letter-spacing: var(--tracking-tight);
    }

    .h1 {
      font-size: var(--font-size-4xl);
      font-weight: 800;
      line-height: 2.5rem;
      text-wrap: balance;
    }

    .h2 {
      margin-top: 2.5rem;
      padding-bottom: var(--spacing-2);
      font-size: var(--font-size-3xl);
      font-weight: var(--font-semibold);
      line-height: 2.25rem;
      border-bottom: 1px solid var(--border);
    }

    .h3 {
      margin-top: var(--spacing-8);
      font-size: var(--font-size-2xl);
      font-weight: var(--font-semibold);
      line-height: 2rem;
    }

    .h4 {
      font-size: var(--font-size-xl);
      font-weight: var(--font-semibold);
      line-height: 1.75rem;
    }

    .p {
      margin-top: var(--spacing-6);
      font-size: var(--font-size-base);
      line-height: 1.75rem;
    }

    .blockquote {
      margin-top: var(--spacing-6);
      padding-inline-start: var(--spacing-6);
      font-style: italic;
      line-height: 1.75rem;
      border-inline-start: 2px solid var(--border);
    }

    /* A column with a gap, because a page reset removes margins on the items. */
    .list {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      margin-block: var(--spacing-6);
      padding-inline-start: var(--spacing-6);
      line-height: 1.75rem;
      list-style: disc;
    }

    :host(:first-child) .text {
      margin-top: 0;
    }

    .lead {
      margin-top: var(--spacing-6);
      font-size: var(--font-size-xl);
      line-height: 1.75rem;
      color: var(--muted-foreground);
    }

    .large {
      font-size: var(--font-size-lg);
      font-weight: var(--font-semibold);
      line-height: 1.75rem;
    }

    .small {
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1;
    }

    .muted {
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--muted-foreground);
    }

    .inline-code {
      position: relative;
      padding: 0.2rem 0.3rem;
      font-family: var(--font-mono);
      font-size: var(--font-size-sm);
      font-weight: var(--font-semibold);
      background-color: var(--muted);
      border-radius: 0.25rem;
    }

    ::slotted(a) {
      font-weight: var(--font-medium);
      color: var(--primary);
      /* Important: a page reset's a { text-decoration: none } would unmark the link. */
      text-decoration-line: underline !important;
      text-underline-offset: 4px;
    }
  `;

  /** The style, which also decides the element inside */
  @property({ type: String, reflect: true }) variant: TypographyVariant = 'p';

  override render() {
    switch (this.variant) {
      case 'h1':
        return html`<h1 part="text" class="text h1"><slot></slot></h1>`;
      case 'h2':
        return html`<h2 part="text" class="text h2"><slot></slot></h2>`;
      case 'h3':
        return html`<h3 part="text" class="text h3"><slot></slot></h3>`;
      case 'h4':
        return html`<h4 part="text" class="text h4"><slot></slot></h4>`;
      case 'blockquote':
        return html`<blockquote part="text" class="text blockquote"><slot></slot></blockquote>`;
      case 'list':
        return html`<ul part="text" class="text list"><slot></slot></ul>`;
      case 'inline-code':
        return html`<code part="text" class="text inline-code"><slot></slot></code>`;
      case 'lead':
        return html`<p part="text" class="text lead"><slot></slot></p>`;
      case 'large':
        return html`<div part="text" class="text large"><slot></slot></div>`;
      case 'small':
        return html`<small part="text" class="text small"><slot></slot></small>`;
      case 'muted':
        return html`<p part="text" class="text muted"><slot></slot></p>`;
      default:
        return html`<p part="text" class="text p"><slot></slot></p>`;
    }
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-typography': Typography;
  }
}
