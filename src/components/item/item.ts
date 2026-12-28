import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../separator/separator.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { focusStyle } from '../_internal/state-styles.js';

export type ItemVariant = 'default' | 'outline' | 'muted';
export type ItemSize = 'default' | 'sm' | 'xs';
export type ItemMediaVariant = 'default' | 'icon' | 'image';

/* Muted text on a muted background is under 4.5:1 as upstream has it. */
const mutedText = css`color-mix(in oklab, var(--muted-foreground) 85%, var(--foreground))`;

/**
 * A row with media, a title, a description and actions. With `href` it is a link,
 * and with `type="button"` a button. Then do not put other controls inside it.
 *
 * In a `shadcn-item-group` it is a list item. `aria-label`, `aria-labelledby` and
 * `aria-describedby` set on the element reach the link or the button.
 *
 * The element has `data-variant` and `data-size`.
 *
 * @element shadcn-item
 *
 * @fires item-click - Deprecated: use `click`. Detail `{ originalEvent }`.
 *
 * @slot - `shadcn-item-media`, `-content`, `-actions`, `-header` and `-footer`, or text.
 * @slot icon - An icon before the content.
 * @slot suffix - Content after the rest.
 *
 * @csspart item - The row, or the link or button.
 *
 * @cssprop --item-bg - Background when hovered or selected
 * @cssprop --item-color - Text color override
 */
@customElement('shadcn-item')
export class Item extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .item {
      --_item-content-gap: var(--spacing-1);
      --_item-description-size: var(--font-size-sm);
      --_item-image-size: var(--spacing-10);
      --_item-media-align: center;
      --_item-media-shift: 0px;
      box-sizing: border-box;
      display: flex;
      flex: 1 1 auto;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-2-5);
      width: 100%;
      min-width: 0;
      margin: 0;
      padding: var(--spacing-2-5) var(--spacing-3);
      text-align: start;
      text-decoration: none;
      overflow-wrap: break-word;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--item-color, var(--foreground));
      background-color: transparent;
      border: 1px solid transparent;
      border-radius: var(--radius-lg);
      outline: none;
      transition:
        background-color var(--transition-faster),
        border-color var(--transition-faster),
        box-shadow var(--transition-faster);
    }

    .outline {
      border-color: var(--border);
    }

    .muted {
      background-color: color-mix(in oklab, var(--muted) 50%, transparent);
    }

    .size-sm {
      --_item-image-size: var(--spacing-8);
    }

    .size-xs {
      --_item-content-gap: 0px;
      --_item-description-size: var(--font-size-xs);
      --_item-image-size: var(--spacing-6);
      gap: var(--spacing-2);
      padding: var(--spacing-2) var(--spacing-2-5);
    }

    /* Media lines up with the title when a description makes the row tall. */
    .described {
      --_item-media-align: flex-start;
      --_item-media-shift: var(--spacing-0-5);
    }

    a.item,
    button.item {
      cursor: pointer;
    }

    .item[aria-current] {
      background-color: var(--item-bg, var(--muted));
    }

    @media (hover: hover) {
      a.item:hover,
      button.item:hover {
        background-color: var(--item-bg, var(--muted));
      }
    }

    .item:focus-visible {
      ${focusStyle}
    }

    .item:disabled,
    .item[aria-disabled='true'] {
      cursor: default;
      opacity: 0.5;
      pointer-events: none;
    }

    .icon,
    .content,
    .suffix {
      display: none;
    }

    .icon.filled {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      align-self: var(--_item-media-align);
      translate: 0 var(--_item-media-shift);
    }

    .content {
      display: contents;
    }

    /* Text that is not in a part gets the room a shadcn-item-content would. */
    .content.bare {
      display: block;
      flex: 1;
      min-width: 0;
    }

    .suffix.filled {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      gap: var(--spacing-1);
      color: ${mutedText};
    }

    ::slotted(svg[slot='icon']) {
      width: 1rem;
      height: 1rem;
    }

    @media (forced-colors: active) {
      .item[aria-current] {
        border-color: Highlight;
      }
    }
  `;

  /** Visual style */
  @property({ type: String }) variant: ItemVariant = 'default';

  /** Size */
  @property({ type: String, reflect: true }) size: ItemSize = 'default';

  /** Makes the item a link to this URL */
  @property({ type: String }) href?: string;

  /** Where a link opens */
  @property({ type: String }) target?: string;

  /** Relationship of a link to its target */
  @property({ type: String }) rel?: string;

  /** Makes a link download its target, under this file name if not empty */
  @property({ type: String }) download?: string;

  /** `button` makes the item a button. */
  @property({ type: String }) type?: 'button';

  /** Cannot be pressed or followed, and is drawn faded */
  @property({ type: Boolean }) disabled = false;

  /** Marks the current item of a set, with `aria-current` */
  @property({ type: Boolean }) selected = false;

  @state() private _icon = false;
  @state() private _suffix = false;
  @state() private _bare = false;
  @state() private _described = false;

  private _parts?: MutationObserver;
  private _ownRole = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('a, button') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item';
    this._joinList();
    this._parts = new MutationObserver(() => this._findDescription());
    this._parts.observe(this, { childList: true, subtree: true });
    this._findDescription();
  }

  override disconnectedCallback(): void {
    this._parts?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.variant = this.variant;
    this.dataset.size = this.size;
  }

  /** An item in a group is one of its list items, unless the page says what it is. */
  private _joinList(): void {
    if (this.hasAttribute('role') && !this._ownRole) return;
    this._ownRole = this.parentElement?.localName === 'shadcn-item-group';
    mirrorAttribute(this, 'role', this._ownRole ? 'listitem' : null);
  }

  private _findDescription(): void {
    const own = (element: Element) => {
      const item = element.closest('shadcn-item');
      return !item || item === this;
    };
    // A description that the page passes on through a slot is not one of our descendants.
    const passedOn = [...this.querySelectorAll('slot')].flatMap((slot) => slot.assignedElements({ flatten: true }));
    this._described = [this, ...passedOn].some(
      (element) =>
        element.localName === 'shadcn-item-description' ||
        [...element.querySelectorAll('shadcn-item-description')].some(own),
    );
  }

  override render() {
    const classes = `item ${this.variant} size-${this.size} ${this._described ? 'described' : ''}`;
    const current = this.selected ? 'true' : nothing;
    const content = html`<span class="icon ${this._icon ? 'filled' : ''}"
        ><slot name="icon" @slotchange=${this._readIcon}></slot></span
      ><span class="content ${this._bare ? 'bare' : ''}"><slot @slotchange=${this._readContent}></slot></span
      ><span class="suffix ${this._suffix ? 'filled' : ''}"
        ><slot name="suffix" @slotchange=${this._readSuffix}></slot
      ></span>`;

    // `!= null` because removing the attribute sets the property to null.
    if (this.href != null) {
      return html`<a
        part="item"
        class=${classes}
        href=${this.disabled ? nothing : this.href}
        target=${this.target ?? nothing}
        rel=${this.rel ?? nothing}
        download=${this.download ?? nothing}
        role=${this.disabled ? 'link' : nothing}
        aria-disabled=${this.disabled ? 'true' : nothing}
        aria-current=${current}
        @click=${this._handleClick}
        >${content}</a
      >`;
    }
    if (this.type === 'button') {
      return html`<button
        part="item"
        class=${classes}
        type="button"
        ?disabled=${this.disabled}
        aria-current=${current}
        @click=${this._handleClick}
      >
        ${content}
      </button>`;
    }
    return html`<div
      part="item"
      class=${classes}
      aria-disabled=${this.disabled ? 'true' : nothing}
      aria-current=${current}
      @click=${this._handleClick}
    >
      ${content}
    </div>`;
  }

  private _readIcon(event: Event): void {
    this._icon = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).length > 0;
  }

  private _readSuffix(event: Event): void {
    this._suffix = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).length > 0;
  }

  private _readContent(event: Event): void {
    this._findDescription();
    const nodes = (event.currentTarget as HTMLSlotElement)
      .assignedNodes({ flatten: true })
      .filter((node) => node instanceof Element || (node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== ''));
    this._bare = nodes.length > 0 && !nodes.some((node) => node instanceof HTMLElement && node.dataset.slot?.startsWith('item-'));
    // A content after another one is only as wide as it needs.
    for (const node of nodes) {
      if (node instanceof HTMLElement && node.localName === 'shadcn-item-content') {
        node.toggleAttribute('data-trailing', node.previousElementSibling?.localName === 'shadcn-item-content');
      }
    }
  }

  private _handleClick(originalEvent: MouseEvent): void {
    if (this.disabled) {
      originalEvent.preventDefault();
      originalEvent.stopPropagation();
      return;
    }
    this.dispatchEvent(new CustomEvent('item-click', { bubbles: true, composed: true, detail: { originalEvent } }));
  }
}

/**
 * A list of items. Their spacing follows their size.
 *
 * @element shadcn-item-group
 *
 * @slot - `shadcn-item` and `shadcn-item-separator` elements.
 *
 * @csspart group - The list.
 */
@customElement('shadcn-item-group')
export class ItemGroup extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-4);
    }

    :host([data-size='sm']) .group {
      gap: var(--spacing-2-5);
    }

    :host([data-size='xs']) .group {
      gap: var(--spacing-2);
    }
  `;

  private _sizes?: MutationObserver;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="list"]') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-group';
    this._sizes = new MutationObserver(() => this._readSize());
    this._sizes.observe(this, { subtree: true, attributes: true, attributeFilter: ['size'] });
  }

  override disconnectedCallback(): void {
    this._sizes?.disconnect();
    super.disconnectedCallback();
  }

  private _readSize(): void {
    const sizes = [...this.querySelectorAll(':scope > shadcn-item')].map((item) => item.getAttribute('size'));
    this.dataset.size = sizes.includes('xs') ? 'xs' : sizes.includes('sm') ? 'sm' : 'default';
  }

  override render() {
    return html`<div part="group" class="group" role="list"><slot @slotchange=${this._readSize}></slot></div>`;
  }
}

/**
 * A line between the items of a group. It is only for looks.
 *
 * @element shadcn-item-separator
 *
 * @csspart separator - The box around the line.
 */
@customElement('shadcn-item-separator')
export class ItemSeparator extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .separator {
      padding-block: var(--spacing-2);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-separator';
  }

  override render() {
    return html`<div part="separator" class="separator"><shadcn-separator decorative></shadcn-separator></div>`;
  }
}

/**
 * The picture at the start of an item.
 *
 * The element has `data-variant`.
 *
 * @element shadcn-item-media
 *
 * @slot - An icon, an image or an avatar.
 *
 * @csspart media - The box. Style this, not the element.
 */
@customElement('shadcn-item-media')
export class ItemMedia extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-shrink: 0;
      align-self: var(--_item-media-align, center);
      translate: 0 var(--_item-media-shift, 0px);
    }

    :host([hidden]) {
      display: none;
    }

    .media {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-2);
    }

    .image {
      width: var(--_item-image-size, var(--spacing-10));
      height: var(--_item-image-size, var(--spacing-10));
      overflow: hidden;
      border-radius: var(--radius-sm);
    }

    ::slotted(svg) {
      pointer-events: none;
    }

    .icon ::slotted(svg) {
      width: 1rem;
      height: 1rem;
    }

    .image ::slotted(img) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `;

  /** `icon` sizes an icon, `image` crops a picture to a square. */
  @property({ type: String, reflect: true }) variant: ItemMediaVariant = 'default';

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-media';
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
 * The title and description of an item. A second one is only as wide as it needs.
 *
 * @element shadcn-item-content
 *
 * @slot - `shadcn-item-title` and `shadcn-item-description`.
 */
@customElement('shadcn-item-content')
export class ItemContent extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex: 1 1 0%;
      flex-direction: column;
      gap: var(--_item-content-gap, var(--spacing-1));
      min-width: 0;
    }

    :host([data-trailing]) {
      flex: none;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-content';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The name of an item, on one line.
 *
 * @element shadcn-item-title
 *
 * @slot - Text, with an icon or a badge if need be.
 */
@customElement('shadcn-item-title')
export class ItemTitle extends LitElement {
  static override styles = css`
    :host {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 1;
      line-clamp: 1;
      width: fit-content;
      max-width: 100%;
      overflow: hidden;
      overflow-wrap: anywhere;
      font-weight: var(--font-medium);
      line-height: 1.375;
      text-underline-offset: 4px;
    }

    /* Beside an icon or a badge the text is cut off without an ellipsis, as upstream. */
    :host([data-beside]) {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-title';
  }

  private arrange(): void {
    this.toggleAttribute('data-beside', [...this.children].some((child) => child.matches('svg, img') || child.localName.includes('-')));
  }

  override render() {
    return html`<slot @slotchange=${this.arrange}></slot>`;
  }
}

/**
 * A line or two about an item.
 *
 * @element shadcn-item-description
 *
 * @slot - Text, with links.
 *
 * @csspart description - The paragraph.
 */
@customElement('shadcn-item-description')
export class ItemDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    p {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      margin: 0;
      overflow: hidden;
      font-size: var(--_item-description-size, var(--font-size-sm));
      font-weight: var(--font-normal);
      line-height: var(--leading-normal);
      color: ${mutedText};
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
    this.dataset.slot = 'item-description';
  }

  override render() {
    return html`<p part="description"><slot></slot></p>`;
  }
}

/** The boxes at the end of the row, above it and below it. */
const row = (extra = css``) => css`
  :host {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    ${extra}
  }

  :host([hidden]) {
    display: none;
  }
`;

/**
 * Buttons or an icon at the end of an item.
 *
 * @element shadcn-item-actions
 *
 * @slot - Controls or icons.
 */
@customElement('shadcn-item-actions')
export class ItemActions extends LitElement {
  static override styles = row();

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-actions';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/* A line of their own, with their ends apart. */
const fullRow = row(css`
  flex-basis: 100%;
  justify-content: space-between;
  min-width: 0;
`);

/**
 * A line above the rest of an item.
 *
 * @element shadcn-item-header
 *
 * @slot - Anything.
 */
@customElement('shadcn-item-header')
export class ItemHeader extends LitElement {
  static override styles = fullRow;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-header';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A line below the rest of an item.
 *
 * @element shadcn-item-footer
 *
 * @slot - Anything.
 */
@customElement('shadcn-item-footer')
export class ItemFooter extends LitElement {
  static override styles = fullRow;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'item-footer';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-item': Item;
    'shadcn-item-group': ItemGroup;
    'shadcn-item-separator': ItemSeparator;
    'shadcn-item-media': ItemMedia;
    'shadcn-item-content': ItemContent;
    'shadcn-item-title': ItemTitle;
    'shadcn-item-description': ItemDescription;
    'shadcn-item-actions': ItemActions;
    'shadcn-item-header': ItemHeader;
    'shadcn-item-footer': ItemFooter;
  }
}
