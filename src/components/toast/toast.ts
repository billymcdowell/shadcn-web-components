import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import '../button/index.js';
import type { ButtonSize, ButtonVariant } from '../button/index.js';
import { customElement, defineElements } from '../_internal/define.js';
import { closestOfType } from '../_internal/focus.js';
import { circleCheckIcon, infoIcon, loaderCircleIcon, octagonXIcon, triangleAlertIcon, xIcon } from '../_internal/icons.js';
import type { ToastId, ToastPriority, ToastType } from './toast-store.js';

export type ToastCloseReason = 'close-press' | 'action-press' | 'escape-key' | 'swipe';

export interface ToastOpenChangeDetail {
  open: false;
  reason: ToastCloseReason;
  /** The id `toast()` returned, for a toast made by it. */
  id?: ToastId;
}

/**
 * One toast: a card that is a named dialog and can take focus. A
 * `shadcn-toaster` makes these from `toast()`. On its own it is a card in the
 * page, built from the parts.
 *
 * @element shadcn-toast
 *
 * @slot - A `shadcn-toast-content`.
 *
 * @fires {CustomEvent<ToastOpenChangeDetail>} toast-open-change - Before a user
 * closes it: by the close button, an action, Escape or a swipe. Cancelable.
 * Detail `{ open, reason, id }`.
 *
 * @cssprop --toast-bg - Background color
 * @cssprop --toast-color - Text color
 * @cssprop --toast-border - Border color
 */
@customElement('shadcn-toast')
export class Toast extends LitElement {
  static override styles = css`
    :host {
      display: block;
      position: relative;
      box-sizing: border-box;
      border-radius: var(--radius-2xl);
      background: var(--toast-bg, var(--popover));
      color: var(--toast-color, var(--popover-foreground));
      /* The border is a shadow: a page's reset takes borders from every element. */
      --_edge: var(--toast-border, var(--border));
      box-shadow:
        inset 0 0 0 1px var(--_edge),
        var(--shadow-lg);
      font-family: var(--font-sans);
      text-align: start;
      outline: 2px solid transparent;
      outline-offset: 2px;
    }

    :host([hidden]) {
      display: none;
    }

    :host(:focus-visible) {
      --_edge: var(--ring);
      box-shadow:
        inset 0 0 0 1px var(--_edge),
        0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent),
        var(--shadow-lg);
    }

    :host([data-rich][type='success']) {
      color: var(--toast-color, light-dark(oklch(0.48 0.13 150), oklch(0.75 0.18 145)));
      --_edge: var(--toast-border, color-mix(in oklab, currentColor 35%, var(--border)));
    }

    :host([data-rich][type='info']) {
      color: var(--toast-color, light-dark(oklch(0.49 0.15 250), oklch(0.75 0.14 245)));
      --_edge: var(--toast-border, color-mix(in oklab, currentColor 35%, var(--border)));
    }

    :host([data-rich][type='warning']) {
      color: var(--toast-color, light-dark(oklch(0.49 0.11 70), oklch(0.82 0.15 85)));
      --_edge: var(--toast-border, color-mix(in oklab, currentColor 35%, var(--border)));
    }

    :host([data-rich][type='error']) {
      color: var(--toast-color, color-mix(in oklab, var(--destructive) 85%, var(--foreground)));
      --_edge: var(--toast-border, color-mix(in oklab, currentColor 45%, var(--border)));
    }

    /* In a toaster: the toasts lie on one another at its edge. */
    :host([data-side]) {
      --_gap: var(--toast-gap, var(--sonner-gap, 0.75rem));
      --_peek: 0.75rem;
      --_height: var(--toast-frontmost-height, var(--toast-height, 0px));
      --_scale: max(0, 1 - var(--toast-index, 0) * 0.1);
      position: absolute;
      left: 0;
      right: 0;
      z-index: calc(1000 - var(--toast-index, 0));
      height: var(--toast-frontmost-height, var(--toast-height, auto));
      pointer-events: auto;
      -webkit-user-select: none;
      user-select: none;
      touch-action: none;
      will-change: transform;
      transform: translateX(var(--toast-swipe-x, 0px))
        translateY(
          calc(
            var(--toast-swipe-y, 0px) + var(--_direction) *
              (var(--toast-index, 0) * var(--_peek) + (1 - var(--_scale)) * var(--_height))
          )
        )
        scale(var(--_scale));
      transition:
        transform 500ms cubic-bezier(0.22, 1, 0.36, 1),
        opacity 500ms,
        height 150ms;
    }

    :host([data-side='bottom']) {
      --_direction: -1;
      bottom: 0;
      transform-origin: bottom;
    }

    :host([data-side='top']) {
      --_direction: 1;
      top: 0;
      transform-origin: top;
    }

    /* Fills the gap to the next one, so that the pointer does not fall through it. */
    :host([data-side])::after {
      content: '';
      position: absolute;
      left: 0;
      width: 100%;
      height: calc(var(--_gap) + 1px);
    }

    :host([data-side='bottom'])::after {
      top: 100%;
    }

    :host([data-side='top'])::after {
      bottom: 100%;
    }

    :host([data-side][data-expanded]) {
      height: var(--toast-height, auto);
      transform: translateX(var(--toast-swipe-x, 0px))
        translateY(
          calc(
            var(--_direction) * (var(--toast-offset-y, 0px) + var(--toast-index, 0) * var(--_gap)) +
              var(--toast-swipe-y, 0px)
          )
        );
    }

    :host([data-side][data-limited]) {
      opacity: 0;
      pointer-events: none;
    }

    :host([data-side][data-starting]),
    :host([data-side][data-ending]:not([data-limited]):not([data-swipe])) {
      transform: translateY(calc(var(--_direction) * -150%));
    }

    :host([data-side][data-ending]) {
      pointer-events: none;
    }

    :host([data-side][data-ending][data-swipe]) {
      opacity: 0;
    }

    :host([data-side][data-ending][data-swipe='left']) {
      transform: translateX(calc(var(--toast-swipe-x, 0px) - 150%))
        translateY(calc(var(--_direction) * var(--toast-offset-y, 0px)));
    }

    :host([data-side][data-ending][data-swipe='right']) {
      transform: translateX(calc(var(--toast-swipe-x, 0px) + 150%))
        translateY(calc(var(--_direction) * var(--toast-offset-y, 0px)));
    }

    :host([data-side][data-ending][data-swipe='up']) {
      transform: translateY(calc(var(--toast-swipe-y, 0px) - 150%));
    }

    :host([data-side][data-ending][data-swipe='down']) {
      transform: translateY(calc(var(--toast-swipe-y, 0px) + 150%));
    }

    @media (prefers-reduced-motion: reduce) {
      :host([data-side]) {
        transition: none;
      }
    }

    /* Shadows are not painted, so the edge is an outline. */
    @media (forced-colors: active) {
      :host {
        outline: 1px solid CanvasText;
        outline-offset: -1px;
      }

      :host(:focus-visible) {
        outline: 2px solid Highlight;
        outline-offset: 2px;
      }
    }
  `;

  /** Draws the status icon and, with rich colors, the color. */
  @property({ type: String, reflect: true }) type: ToastType = 'default';

  /** `high` makes it an alert dialog. */
  @property({ type: String }) priority: ToastPriority = 'low';

  /** @internal The id it has in `toast()`. */
  toastId?: ToastId;

  /** @internal What the toaster does when the user closes it. */
  closer?: () => void;

  private observer?: MutationObserver;
  private named = false;

  constructor() {
    super();
    this.addEventListener('keydown', this.onKeyDown);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new MutationObserver(() => this.describe());
    this.observer.observe(this, { childList: true, characterData: true, subtree: true });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
  }

  /** @internal Something a user did to close it. Returns whether it closed. */
  requestClose(reason: ToastCloseReason): boolean {
    const allowed = this.dispatchEvent(
      new CustomEvent<ToastOpenChangeDetail>('toast-open-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { open: false, reason, id: this.toastId },
      }),
    );
    if (!allowed) return false;
    if (this.closer) this.closer();
    else this.hidden = true;
    return true;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.setAttribute('role', this.priority === 'high' ? 'alertdialog' : 'dialog');
    this.setAttribute('aria-modal', 'false');
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    this.describe();
    for (const content of this.querySelectorAll('shadcn-toast-content')) content.requestUpdate();
  }

  /** Names the dialog by its title, or by what text it has. */
  private describe(): void {
    // A name the page gave stays.
    if (!this.named && (this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby'))) return;
    const own = (selector: string) => this.querySelector(selector)?.textContent?.trim() ?? '';
    const title = own('shadcn-toast-title');
    const description = own('shadcn-toast-description');
    const slotted = this.querySelector('slot')
      ?.assignedNodes({ flatten: true })
      .map((node) => node.textContent)
      .join(' ')
      .trim();
    const name = title || description || slotted || '';
    if (!name) return;
    this.named = true;
    this.setAttribute('aria-label', name);
    if (title && description) this.setAttribute('aria-description', description);
    else this.removeAttribute('aria-description');
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented || !this.closer) return;
    // The toast takes this press, so a dialog under it stays open.
    event.preventDefault();
    this.requestClose('escape-key');
  }

  override render() {
    return html`<slot></slot><slot name="action"></slot><slot name="close"></slot>`;
  }
}

const icons: Partial<Record<ToastType, () => unknown>> = {
  success: () => circleCheckIcon(),
  info: () => infoIcon(),
  warning: () => triangleAlertIcon(),
  error: () => octagonXIcon(),
  loading: () => loaderCircleIcon(),
};

/**
 * The inside of a toast: the status icon, the text, and the action and close
 * button after it.
 *
 * @element shadcn-toast-content
 *
 * @slot - A `shadcn-toast-title`, a `shadcn-toast-description` and anything
 * else, stacked. A `shadcn-toast-action` and a `shadcn-toast-close` place
 * themselves after it.
 *
 * @csspart box - The row, with the padding.
 * @csspart icon - The status icon.
 */
@customElement('shadcn-toast-content')
export class ToastContent extends LitElement {
  static override styles = css`
    :host {
      display: block;
      height: 100%;
      /* Not hidden: a scroll container would take a finger's swipe for itself. */
      overflow: clip;
      border-radius: inherit;
      transition: opacity 250ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    :host([hidden]) {
      display: none;
    }

    :host([data-behind]) {
      opacity: 0;
    }

    :host([data-expanded]) {
      opacity: 1;
    }

    .box {
      display: flex;
      align-items: center;
      gap: var(--spacing-3);
      box-sizing: border-box;
      margin: 0;
      /* And the card's 1px edge. */
      padding: calc(var(--spacing-4) + 1px);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }

    .icon {
      display: flex;
      flex-shrink: 0;
    }

    .icon.error {
      color: var(--destructive);
    }

    .icon.loading svg {
      animation: spin 1s linear infinite;
    }

    .text {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--spacing-1);
      min-width: 0;
      overflow-wrap: anywhere;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      :host {
        transition: none;
      }

      .icon.loading svg {
        animation: none;
      }
    }
  `;

  /** The status, when it is not the toast's own. */
  @property({ type: String }) type?: ToastType;

  override render() {
    const type = this.type ?? closestOfType(this, Toast)?.type ?? 'default';
    const icon = icons[type];
    return html`<div part="box" class="box">
      ${icon ? html`<span part="icon" class="icon ${type}">${icon()}</span>` : nothing}
      <div class="text"><slot></slot></div>
      <slot name="action"></slot>
      <slot name="close"></slot>
    </div>`;
  }
}

/**
 * The title of a toast. It names the toast.
 *
 * @element shadcn-toast-title
 *
 * @slot - The text.
 */
@customElement('shadcn-toast-title')
export class ToastTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-weight: var(--font-medium);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The text under the title of a toast.
 *
 * @element shadcn-toast-description
 *
 * @slot - The text.
 */
@customElement('shadcn-toast-description')
export class ToastDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      color: var(--muted-foreground);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

const buttonPartStyles = css`
  :host {
    display: inline-flex;
    flex-shrink: 0;
  }

  :host([hidden]) {
    display: none;
  }
`;

/** A part of a toast that goes after its text. */
class ToastButtonPart extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label'];
  }

  protected readonly place: string = 'action';

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name === 'aria-label') this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.parentElement instanceof ToastContent && !this.hasAttribute('slot')) this.slot = this.place;
  }
}

/**
 * A button in a toast. Listen for its `click`. It does not close the toast.
 *
 * @element shadcn-toast-action
 *
 * @slot - The label.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-toast-action')
export class ToastActionElement extends ToastButtonPart {
  static override styles = buttonPartStyles;

  /** The look, as on `shadcn-button`. */
  @property({ type: String }) variant: ButtonVariant = 'outline';

  /** The size, as on `shadcn-button`. */
  @property({ type: String }) size: ButtonSize = 'sm';

  override render() {
    return html`<shadcn-button
      exportparts="button"
      variant=${this.variant}
      size=${this.size}
      aria-label=${this.getAttribute('aria-label') ?? nothing}
      ><slot></slot
    ></shadcn-button>`;
  }
}

/**
 * The close button of a toast.
 *
 * @element shadcn-toast-close
 *
 * @slot - Another icon.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-toast-close')
export class ToastClose extends ToastButtonPart {
  static override styles = [
    buttonPartStyles,
    css`
      shadcn-button {
        --button-color: var(--muted-foreground);
      }

      :host(:hover) shadcn-button {
        --button-color: var(--foreground);
      }

      /* A hit area larger than the button. */
      shadcn-button::part(button) {
        position: relative;
      }

      shadcn-button::part(button)::after {
        content: '';
        position: absolute;
        inset: calc(-1 * var(--spacing-2));
      }
    `,
  ];

  protected override readonly place = 'close';

  /** The name of the button. `aria-label` on the element wins. */
  @property({ type: String }) label = 'Close toast';

  constructor() {
    super();
    this.addEventListener('click', () => closestOfType(this, Toast)?.requestClose('close-press'));
  }

  override render() {
    return html`<shadcn-button
      exportparts="button"
      variant="ghost"
      size="icon-sm"
      aria-label=${this.getAttribute('aria-label') ?? this.label}
      ><slot>${xIcon()}</slot></shadcn-button
    >`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-toast': Toast;
    'shadcn-toast-content': ToastContent;
    'shadcn-toast-title': ToastTitle;
    'shadcn-toast-description': ToastDescription;
    'shadcn-toast-action': ToastActionElement;
    'shadcn-toast-close': ToastClose;
  }
}
