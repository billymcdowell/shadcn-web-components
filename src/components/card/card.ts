import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';

export type CardSize = 'default' | 'sm';

/** The nodes of a slot that show something. */
const content = (event: Event): Node[] =>
  (event.currentTarget as HTMLSlotElement)
    .assignedNodes({ flatten: true })
    .filter((node) => node instanceof Element || (node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== ''));

const isPart = (node: Node): boolean => node instanceof HTMLElement && Boolean(node.dataset.slot?.startsWith('card-'));
const isFooter = (node: Node): boolean => node instanceof HTMLElement && node.dataset.slot === 'card-footer';
const isMedia = (node: Node | undefined): boolean => node instanceof Element && node.matches('img, picture, video');

/** The band along the bottom of a card. */
const band = css`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  padding: var(--_card-spacing, var(--spacing-4));
  background-color: color-mix(in oklab, var(--muted) 50%, transparent);
  border-block-start: 1px solid var(--border);
`;

/**
 * A box for related content. It is made of `shadcn-card-header`,
 * `shadcn-card-content` and `shadcn-card-footer`. An image that comes first or
 * last meets the edge of the card.
 *
 * In a grid or a flex row the card stretches with the others, and its footer
 * stays at the bottom.
 *
 * The element has `data-size`.
 *
 * @element shadcn-card
 *
 * @slot - The parts of the card, images, or other content.
 * @slot header - Content that goes first.
 * @slot footer - Content that goes last, in the footer band.
 *
 * @csspart card - The box.
 *
 * @cssprop --card-bg - Background color override
 * @cssprop --card-border - Color of the ring around the card
 * @cssprop --card-spacing - Space around and between the parts
 */
@customElement('shadcn-card')
export class Card extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .card {
      --_card-spacing: var(--card-spacing, var(--spacing-4));
      --_card-title-size: var(--font-size-base);
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      gap: var(--_card-spacing);
      min-height: 0;
      overflow: hidden;
      padding-block: var(--_card-spacing);
      overflow-wrap: break-word;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--card-foreground);
      background-color: var(--card-bg, var(--card));
      border-radius: var(--radius-xl);
      box-shadow: 0 0 0 1px var(--card-border, color-mix(in oklab, var(--foreground) 10%, transparent));
      /* Forced colours drop box shadows but paint this outline. */
      outline: 1px solid transparent;
    }

    :host([size='sm']) .card {
      --_card-spacing: var(--card-spacing, var(--spacing-3));
      --_card-title-size: var(--font-size-sm);
    }

    .card.media-first {
      padding-block-start: 0;
    }

    .card.media-last,
    .card.with-footer {
      padding-block-end: 0;
    }

    .header,
    .body,
    .footer {
      display: contents;
    }

    /* Content that is not one of the parts gets the space a part would have. */
    .header.bare,
    .body.bare {
      display: block;
      padding-inline: var(--_card-spacing);
    }

    .footer.bare {
      ${band}
      margin-block-start: auto;
    }

    ::slotted(img),
    ::slotted(picture),
    ::slotted(video) {
      display: block;
      flex-shrink: 0;
      max-width: 100%;
      height: auto;
    }

    ::slotted(img:first-child),
    ::slotted(img:last-child),
    ::slotted(picture:first-child),
    ::slotted(picture:last-child),
    ::slotted(video:first-child),
    ::slotted(video:last-child) {
      width: 100%;
    }
  `;

  /** Spacing and title size */
  @property({ type: String, reflect: true }) size: CardSize = 'default';

  @state() private _header = { bare: false, filled: false };
  @state() private _body = { bare: false, footer: false, mediaFirst: false, mediaLast: false };
  @state() private _footer = { bare: false, filled: false };

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.size = this.size;
  }

  override render() {
    const hasFooter = this._footer.filled || this._body.footer;
    const classes = [
      this._body.mediaFirst && !this._header.filled ? 'media-first' : '',
      this._body.mediaLast && !hasFooter ? 'media-last' : '',
      hasFooter ? 'with-footer' : '',
    ].join(' ');
    return html`<div part="card" class="card ${classes}">
      <div class="header ${this._header.bare ? 'bare' : ''}">
        <slot name="header" @slotchange=${this._readHeader}></slot>
      </div>
      <div class="body ${this._body.bare ? 'bare' : ''}"><slot @slotchange=${this._readBody}></slot></div>
      <div class="footer ${this._footer.bare ? 'bare' : ''}">
        <slot name="footer" @slotchange=${this._readFooter}></slot>
      </div>
    </div>`;
  }

  private _readHeader(event: Event): void {
    const nodes = content(event);
    this._header = { bare: nodes.length > 0 && !nodes.some(isPart), filled: nodes.length > 0 };
  }

  private _readBody(event: Event): void {
    const nodes = content(event);
    this._body = {
      bare: !nodes.some(isPart) && !nodes.every(isMedia),
      footer: nodes.some(isFooter),
      mediaFirst: isMedia(nodes[0]),
      mediaLast: isMedia(nodes[nodes.length - 1]),
    };
  }

  private _readFooter(event: Event): void {
    const nodes = content(event);
    this._footer = { bare: nodes.length > 0 && !nodes.some(isPart), filled: nodes.length > 0 };
  }
}

/**
 * The top of a card: its title, description and action.
 *
 * @element shadcn-card-header
 *
 * @slot - `shadcn-card-title`, `shadcn-card-description` and `shadcn-card-action`.
 *
 * @csspart header - The box. Style this, not the element.
 */
@customElement('shadcn-card-header')
export class CardHeader extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      display: grid;
      grid-auto-rows: min-content;
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      gap: var(--spacing-1);
      padding-inline: var(--_card-spacing, var(--spacing-4));
    }

    .header.with-action {
      grid-template-columns: minmax(0, 1fr) auto;
    }

    .with-action ::slotted(:not([data-slot='card-action'])) {
      grid-column: 1;
    }
  `;

  @state() private _action = false;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card-header';
  }

  override render() {
    return html`<div part="header" class="header ${this._action ? 'with-action' : ''}">
      <slot @slotchange=${this._findAction}></slot>
    </div>`;
  }

  private _findAction(event: Event): void {
    this._action = (event.currentTarget as HTMLSlotElement)
      .assignedElements({ flatten: true })
      .some((element) => element.localName === 'shadcn-card-action');
  }
}

/**
 * The title of a card.
 *
 * @element shadcn-card-title
 *
 * @slot - The text.
 */
@customElement('shadcn-card-title')
export class CardTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-family: var(--font-heading, var(--font-sans));
      font-size: var(--_card-title-size, var(--font-size-base));
      font-weight: var(--font-medium);
      line-height: 1.375;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card-title';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A line or two under the title of a card.
 *
 * @element shadcn-card-description
 *
 * @slot - The text.
 */
@customElement('shadcn-card-description')
export class CardDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-size: var(--font-size-sm);
      color: var(--muted-foreground);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card-description';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A control in the top corner at the end of a card header.
 *
 * @element shadcn-card-action
 *
 * @slot - The control.
 */
@customElement('shadcn-card-action')
export class CardAction extends LitElement {
  static override styles = css`
    :host {
      display: block;
      grid-column: 2;
      grid-row: 1 / span 2;
      align-self: start;
      justify-self: end;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card-action';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The main content of a card.
 *
 * @element shadcn-card-content
 *
 * @slot - Anything.
 *
 * @csspart content - The box. Style this, not the element.
 */
@customElement('shadcn-card-content')
export class CardContent extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .content {
      padding-inline: var(--_card-spacing, var(--spacing-4));
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card-content';
  }

  override render() {
    return html`<div part="content" class="content"><slot></slot></div>`;
  }
}

/**
 * The band along the bottom of a card, usually with its buttons.
 *
 * @element shadcn-card-footer
 *
 * @slot - Buttons or text.
 *
 * @csspart footer - The band. It is a flex row: set `flex-direction` here to stack its content.
 */
@customElement('shadcn-card-footer')
export class CardFooter extends LitElement {
  static override styles = css`
    /* Takes the space a stretched card has left, and stays at the bottom of it. */
    :host {
      display: flex;
      flex: 1 0 auto;
      flex-direction: column;
      justify-content: flex-end;
    }

    :host([hidden]) {
      display: none;
    }

    .footer {
      ${band}
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'card-footer';
  }

  override render() {
    return html`<div part="footer" class="footer"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-card': Card;
    'shadcn-card-header': CardHeader;
    'shadcn-card-title': CardTitle;
    'shadcn-card-description': CardDescription;
    'shadcn-card-action': CardAction;
    'shadcn-card-content': CardContent;
    'shadcn-card-footer': CardFooter;
  }
}
