import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';

export type EmptyMediaVariant = 'default' | 'icon';

/** What the title, description and media look like, as parts and as the element's own. */
const looks = {
  media: css`
    box-sizing: border-box;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    margin-block-end: var(--spacing-2);
  `,
  icon: css`
    width: var(--spacing-8);
    height: var(--spacing-8);
    color: var(--foreground);
    background-color: var(--muted);
    border-radius: var(--radius-lg);
  `,
  title: css`
    margin: 0;
    font-family: var(--font-heading, var(--font-sans));
    font-size: var(--font-size-sm);
    font-weight: var(--font-medium);
    line-height: 1.25rem;
    letter-spacing: var(--tracking-tight);
  `,
  description: css`
    margin: 0;
    font-size: var(--font-size-sm);
    line-height: var(--leading-relaxed);
    color: var(--muted-foreground);
  `,
  header: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-2);
  `,
  content: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--spacing-2-5);
    min-width: 0;
    font-size: var(--font-size-sm);
    line-height: 1.25rem;
  `,
};

const namedSlots = ':scope > :is([slot="icon"], [slot="title"], [slot="description"], [slot="action"])';

/**
 * What to show where there is nothing to show. Put a `shadcn-empty-header` and a
 * `shadcn-empty-content` inside.
 *
 * With the `heading` or `description` attribute, one of the named slots, or
 * nothing inside, it draws an icon and a heading of its own instead.
 *
 * It has a dashed border of no width: give `::part(empty)` a `border-width` to
 * show it.
 *
 * @element shadcn-empty
 *
 * @slot - `shadcn-empty-header` and `shadcn-empty-content`.
 * @slot icon - An icon in place of the default one.
 * @slot title - The heading, instead of `heading`.
 * @slot description - The text under the heading, instead of `description`.
 * @slot action - Buttons under the text.
 *
 * @csspart empty - The box.
 * @csspart header - The element's own media, heading and text.
 * @csspart media - The box of the element's own icon.
 * @csspart title - The element's own heading.
 * @csspart description - The element's own text.
 * @csspart content - The box around the `action` slot.
 */
@customElement('shadcn-empty')
export class Empty extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .empty {
      box-sizing: border-box;
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-4);
      min-width: 0;
      padding: var(--spacing-6);
      overflow-wrap: anywhere;
      text-align: center;
      text-wrap: balance;
      font-family: var(--font-sans);
      border: 0 dashed var(--border);
      border-radius: var(--radius-xl);
    }

    .header {
      ${looks.header}
      max-width: 24rem;
    }

    .media {
      ${looks.media}
      ${looks.icon}
    }

    .media svg,
    ::slotted(svg[slot='icon']) {
      width: 1rem;
      height: 1rem;
    }

    h3 {
      ${looks.title}
    }

    p {
      ${looks.description}
    }

    .content {
      ${looks.content}
      width: 100%;
      max-width: 24rem;
    }
  `;

  /** Heading of the element's own, instead of a `shadcn-empty-title` */
  @property({ type: String }) heading?: string;

  /** Text under that heading */
  @property({ type: String }) description?: string;

  private _children?: MutationObserver;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'empty';
    this._children = new MutationObserver(() => this.requestUpdate());
    this._children.observe(this, {
      childList: true,
      characterData: true,
      subtree: true,
      attributeFilter: ['slot'],
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._children?.disconnect();
    super.disconnectedCallback();
  }

  /** Whether the element draws an icon and a heading, as it did before it had parts. */
  private get _drawsOwn(): boolean {
    if (this.heading || this.description || this.querySelector(namedSlots)) return true;
    return ![...this.childNodes].some(
      (node) => node instanceof Element || (node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== ''),
    );
  }

  private _renderOwn() {
    const has = (name: string) => this.querySelector(`:scope > [slot="${name}"]`);
    return html`
      <div part="header" class="header">
        <div part="media" class="media">
          <slot name="icon">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M16 16s-1.5-2-4-2-4 2-4 2" />
              <path d="M9 9h.01M15 9h.01" />
            </svg>
          </slot>
        </div>
        <h3 part="title"><slot name="title">${this.heading || 'No results found'}</slot></h3>
        ${this.description || has('description')
          ? html`<p part="description"><slot name="description">${this.description}</slot></p>`
          : nothing}
      </div>
      ${has('action') ? html`<div part="content" class="content"><slot name="action"></slot></div>` : nothing}
    `;
  }

  override render() {
    return html`<div part="empty" class="empty">${this._drawsOwn ? this._renderOwn() : nothing}<slot></slot></div>`;
  }
}

/**
 * The media, title and description of an empty state.
 *
 * @element shadcn-empty-header
 *
 * @slot - `shadcn-empty-media`, `shadcn-empty-title` and `shadcn-empty-description`.
 *
 * @csspart header - The box. Style this, not the element.
 */
@customElement('shadcn-empty-header')
export class EmptyHeader extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
      max-width: 24rem;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      ${looks.header}
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'empty-header';
  }

  override render() {
    return html`<div part="header" class="header"><slot></slot></div>`;
  }
}

/**
 * The picture of an empty state: an icon, an avatar or an image.
 *
 * The element has `data-variant`.
 *
 * @element shadcn-empty-media
 *
 * @slot - An `svg`, a `shadcn-avatar`, a `shadcn-avatar-group` or an image.
 *
 * @csspart media - The box. Style this, not the element.
 */
@customElement('shadcn-empty-media')
export class EmptyMedia extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      justify-content: center;
      max-width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .media {
      ${looks.media}
    }

    .icon {
      ${looks.icon}
    }

    ::slotted(svg) {
      flex-shrink: 0;
      pointer-events: none;
    }

    .icon ::slotted(svg) {
      width: 1rem;
      height: 1rem;
    }
  `;

  /** `icon` puts an icon on a muted square. */
  @property({ type: String, reflect: true }) variant: EmptyMediaVariant = 'default';

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'empty-icon';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.variant = this.variant;
  }

  override render() {
    return html`<div part="media" class="media ${this.variant}"><slot></slot></div>`;
  }
}

/**
 * The heading of an empty state. It is not a heading element: add
 * `role="heading"` and `aria-level` if it should be one.
 *
 * @element shadcn-empty-title
 *
 * @slot - The text.
 */
@customElement('shadcn-empty-title')
export class EmptyTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      ${looks.title}
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'empty-title';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The text under the heading of an empty state.
 *
 * @element shadcn-empty-description
 *
 * @slot - Text, with links.
 */
@customElement('shadcn-empty-description')
export class EmptyDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-size: var(--font-size-sm);
      line-height: var(--leading-relaxed);
      color: var(--muted-foreground);
    }

    :host([hidden]) {
      display: none;
    }

    ::slotted(a) {
      color: inherit;
      /* Important: a page reset's a { text-decoration: none } would unmark the link. */
      text-decoration-line: underline !important;
      text-underline-offset: 4px;
    }

    ::slotted(a:hover) {
      color: var(--primary);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'empty-description';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * What can be done about it: buttons, a search field, a link.
 *
 * @element shadcn-empty-content
 *
 * @slot - Controls.
 *
 * @csspart content - The box. It is a column: set `flex-direction` here to make a row.
 */
@customElement('shadcn-empty-content')
export class EmptyContent extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
      max-width: 24rem;
    }

    :host([hidden]) {
      display: none;
    }

    .content {
      ${looks.content}
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'empty-content';
  }

  override render() {
    return html`<div part="content" class="content"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-empty': Empty;
    'shadcn-empty-header': EmptyHeader;
    'shadcn-empty-media': EmptyMedia;
    'shadcn-empty-title': EmptyTitle;
    'shadcn-empty-description': EmptyDescription;
    'shadcn-empty-content': EmptyContent;
  }
}
