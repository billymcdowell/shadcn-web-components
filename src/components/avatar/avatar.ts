import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { customElement, defineElements } from '../_internal/define.js';
import { NamingController } from '../_internal/naming.js';

export type AvatarSize = 'default' | 'sm' | 'lg';
export type AvatarImageStatus = 'loading' | 'loaded' | 'error';

const avatarContext = createContext<{ imageChanged: () => void }>('shadcn-avatar');

/**
 * A round picture of a person or a thing, with a fallback for while there is no
 * picture. The fallback shows while the image loads and if it cannot be loaded.
 *
 * The element has `data-size`.
 *
 * @element shadcn-avatar
 *
 * @slot - `shadcn-avatar-image`, `shadcn-avatar-fallback` and `shadcn-avatar-badge`.
 *
 * @csspart avatar - The circle.
 *
 * @cssprop --avatar-size - Width and height, instead of `size`.
 */
@customElement('shadcn-avatar')
export class Avatar extends LitElement {
  /*
   * In a group the element is narrower than its circle, which then lies over the
   * next one. Margins would do the same, but a page reset removes them.
   */
  static override styles = css`
    :host {
      --_size: 2rem;
      --_avatar-font-size: var(--font-size-sm);
      --_avatar-badge-size: 0.625rem;
      --_avatar-badge-icon: block;
      display: inline-block;
      flex-shrink: 0;
      width: calc(var(--avatar-size, var(--_size)) - var(--_avatar-overlap, 0px));
      height: var(--avatar-size, var(--_size));
      vertical-align: middle;
      -webkit-user-select: none;
      user-select: none;
    }

    :host([hidden]) {
      display: none;
    }

    :host([size='sm']) {
      --_size: 1.5rem;
      --_avatar-font-size: var(--font-size-xs);
      --_avatar-badge-size: 0.5rem;
      --_avatar-badge-icon: none;
    }

    :host([size='lg']) {
      --_size: 2.5rem;
      --_avatar-badge-size: 0.75rem;
    }

    .avatar {
      position: relative;
      display: flex;
      width: calc(100% + var(--_avatar-overlap, 0px));
      height: 100%;
      border-radius: var(--radius-full);
      box-shadow: 0 0 0 var(--_avatar-ring, 0px) var(--background);
    }

    /* An edge that keeps a picture apart from a background of its own color. */
    .avatar::after {
      content: '';
      position: absolute;
      inset: 0;
      border: 1px solid color-mix(in oklab, var(--foreground) 10%, transparent);
      border-radius: inherit;
      pointer-events: none;
    }

    ::slotted([data-slot='avatar-image']),
    ::slotted([data-slot='avatar-fallback']),
    ::slotted(img) {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border-radius: var(--radius-full);
      object-fit: cover;
    }

    :host([data-image-loaded]) ::slotted([data-slot='avatar-fallback']) {
      display: none;
    }
  `;

  /** Size */
  @property({ type: String, reflect: true }) size: AvatarSize = 'default';

  constructor() {
    super();
    new ContextProvider(this, { context: avatarContext, initialValue: { imageChanged: () => this._findImage() } });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'avatar';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.size = this.size;
  }

  override render() {
    return html`<span part="avatar" class="avatar"><slot @slotchange=${this._findImage}></slot></span>`;
  }

  private _findImage(): void {
    const loaded = [...this.querySelectorAll('shadcn-avatar-image')].some(
      (image) => image.parentElement === this && image.loadingStatus === 'loaded',
    );
    this.toggleAttribute('data-image-loaded', loaded);
  }
}

/**
 * The picture of an avatar. It is not shown until it has loaded.
 *
 * The element has `data-status`: `loading`, `loaded` or `error`.
 *
 * @element shadcn-avatar-image
 *
 * @fires avatar-image-load - The image has loaded.
 * @fires avatar-image-error - The image could not be loaded.
 *
 * @csspart image - The `img` element.
 */
@customElement('shadcn-avatar-image')
export class AvatarImage extends LitElement {
  static override styles = css`
    :host {
      display: block;
      overflow: hidden;
      border-radius: var(--radius-full);
    }

    :host(:not([data-status='loaded'])),
    :host([hidden]) {
      display: none;
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
      aspect-ratio: 1;
      object-fit: cover;
    }
  `;

  /** Address of the picture */
  @property({ type: String }) src = '';

  /** Text of the picture, usually the name of who is in it */
  @property({ type: String }) alt = '';

  private _status: AvatarImageStatus = 'loading';

  private _avatar = new ContextConsumer(this, {
    context: avatarContext,
    subscribe: true,
    callback: (avatar) => avatar?.imageChanged(),
  });

  /** Whether the picture has loaded */
  get loadingStatus(): AvatarImageStatus {
    return this._status;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'avatar-image';
  }

  private _setStatus(status: AvatarImageStatus): void {
    this._status = status;
    this.dataset.status = status;
    this._avatar.value?.imageChanged();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('src')) this._setStatus(this.src ? 'loading' : 'error');
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!changed.has('src')) return;
    // An image the browser already has is complete at once. Waiting for its
    // load event would show the fallback for a moment.
    const image = this.renderRoot.querySelector('img');
    if (image?.complete && image.naturalWidth > 0) this._setStatus('loaded');
  }

  override render() {
    // A new element for each address: an old one reports the picture before it.
    return this.src
      ? keyed(
          this.src,
          html`<img part="image" alt=${this.alt} @load=${this._loaded} @error=${this._failed} src=${this.src} />`,
        )
      : nothing;
  }

  private _loaded(): void {
    this._setStatus('loaded');
    this._emit('avatar-image-load');
  }

  private _failed(): void {
    this._setStatus('error');
    this._emit('avatar-image-error');
  }

  private _emit(type: string): void {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true }));
  }
}

/**
 * Shown in place of the picture: initials, or an icon.
 *
 * @element shadcn-avatar-fallback
 *
 * @slot - Initials or an icon.
 */
@customElement('shadcn-avatar-fallback')
export class AvatarFallback extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      white-space: nowrap;
      font-family: var(--font-sans);
      font-size: var(--_avatar-font-size, var(--font-size-sm));
      line-height: 1;
      /* Muted text on the muted background is under 4.5:1 as upstream has it. */
      color: color-mix(in oklab, var(--muted-foreground) 85%, var(--foreground));
      background-color: var(--muted);
      border-radius: var(--radius-full);
    }

    :host([hidden]) {
      display: none;
    }

    ::slotted(svg) {
      width: 50%;
      height: 50%;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'avatar-fallback';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A dot or a small icon on the corner of an avatar, such as whether somebody is
 * online. Give it an `aria-label` if it says something the page does not.
 *
 * @element shadcn-avatar-badge
 *
 * @slot - An icon. It is hidden on a small avatar.
 *
 * @csspart badge - The dot. With a label it has the `img` role.
 *
 * @cssprop --avatar-badge-bg - Background color
 */
@customElement('shadcn-avatar-badge')
export class AvatarBadge extends LitElement {
  static override styles = css`
    :host {
      position: absolute;
      bottom: 0;
      inset-inline-end: 0;
      z-index: 10;
      display: flex;
    }

    :host([hidden]) {
      display: none;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--_avatar-badge-size, 0.625rem);
      height: var(--_avatar-badge-size, 0.625rem);
      overflow: hidden;
      color: var(--primary-foreground);
      background-color: var(--avatar-badge-bg, var(--primary));
      border-radius: var(--radius-full);
      box-shadow: 0 0 0 2px var(--background);
    }

    ::slotted(svg) {
      display: var(--_avatar-badge-icon, block);
      width: 0.5rem;
      height: 0.5rem;
    }

    @media (forced-colors: active) {
      .badge {
        forced-color-adjust: none;
        color: Canvas;
        background-color: CanvasText;
        box-shadow: 0 0 0 2px Canvas;
      }
    }
  `;

  // Observed, because a name is what makes the dot an image.
  @property({ attribute: 'aria-label' }) private _label: string | null = null;
  @property({ attribute: 'aria-labelledby' }) private _labelledBy: string | null = null;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="img"]') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'avatar-badge';
  }

  override render() {
    return html`<span part="badge" class="badge" role=${this._label || this._labelledBy ? 'img' : nothing}
      ><slot></slot
    ></span>`;
  }
}

/**
 * Avatars that overlap, for a number of people.
 *
 * @element shadcn-avatar-group
 *
 * @slot - `shadcn-avatar` elements and a `shadcn-avatar-group-count`.
 *
 * @csspart group - The row. With a label it has the `group` role.
 */
@customElement('shadcn-avatar-group')
export class AvatarGroup extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      --_avatar-overlap: var(--spacing-2);
      --_avatar-ring: 2px;
      --_avatar-group-size: 2rem;
      --_avatar-group-icon: 1rem;
      display: flex;
    }

    :host([data-size='sm']) .group {
      --_avatar-group-size: 1.5rem;
      --_avatar-group-icon: 0.75rem;
    }

    :host([data-size='lg']) .group {
      --_avatar-group-size: 2.5rem;
      --_avatar-group-icon: 1.25rem;
    }

    /* The last one has nothing to lie over. */
    ::slotted(:last-child) {
      --_avatar-overlap: 0px;
    }
  `;

  @property({ attribute: 'aria-label' }) private _label: string | null = null;
  @property({ attribute: 'aria-labelledby' }) private _labelledBy: string | null = null;

  private _sizes?: MutationObserver;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="group"]') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'avatar-group';
    // The count is as large as the avatars beside it.
    this._sizes = new MutationObserver(() => this._readSize());
    this._sizes.observe(this, { subtree: true, attributes: true, attributeFilter: ['size'] });
  }

  override disconnectedCallback(): void {
    this._sizes?.disconnect();
    super.disconnectedCallback();
  }

  private _readSize(): void {
    const sizes = [...this.querySelectorAll('shadcn-avatar')].map((avatar) => avatar.getAttribute('size'));
    this.dataset.size = sizes.includes('lg') ? 'lg' : sizes.includes('sm') ? 'sm' : 'default';
  }

  override render() {
    return html`<div part="group" class="group" role=${this._label || this._labelledBy ? 'group' : nothing}>
      <slot @slotchange=${this._readSize}></slot>
    </div>`;
  }
}

/**
 * How many more there are than a group shows.
 *
 * @element shadcn-avatar-group-count
 *
 * @slot - Text such as `+3`, or an icon.
 *
 * @csspart count - The circle.
 */
@customElement('shadcn-avatar-group-count')
export class AvatarGroupCount extends LitElement {
  static override styles = css`
    :host {
      display: inline-block;
      flex-shrink: 0;
      width: calc(var(--avatar-size, var(--_avatar-group-size, 2rem)) - var(--_avatar-overlap, 0px));
      height: var(--avatar-size, var(--_avatar-group-size, 2rem));
    }

    :host([hidden]) {
      display: none;
    }

    .count {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: calc(100% + var(--_avatar-overlap, 0px));
      height: 100%;
      overflow: hidden;
      white-space: nowrap;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1;
      color: color-mix(in oklab, var(--muted-foreground) 85%, var(--foreground));
      background-color: var(--muted);
      border-radius: var(--radius-full);
      box-shadow: 0 0 0 2px var(--background);
      /* Forced colours drop box shadows but paint this outline. */
      outline: 1px solid transparent;
      outline-offset: -1px;
    }

    ::slotted(svg) {
      width: var(--_avatar-group-icon, 1rem);
      height: var(--_avatar-group-icon, 1rem);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'avatar-group-count';
  }

  override render() {
    return html`<div part="count" class="count"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-avatar': Avatar;
    'shadcn-avatar-image': AvatarImage;
    'shadcn-avatar-fallback': AvatarFallback;
    'shadcn-avatar-badge': AvatarBadge;
    'shadcn-avatar-group': AvatarGroup;
    'shadcn-avatar-group-count': AvatarGroupCount;
  }
}
