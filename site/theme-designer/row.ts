import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { icon } from './icons.js';
import type { RowId } from './shuffle.js';
import type { DesignerState } from './state.js';

/**
 * A popover opens from the row, and the panel's edge is 9px beyond the row. This is 12px of air between
 * the panel and the popover, counted from the row.
 */
export const popoverGap = 21;

/** The look every row shares: a small label over the value, a swatch or sample on the right. */
export const rowStyles = css`
  :host {
    display: block;
    position: relative;
  }
  shadcn-popover,
  shadcn-popover-trigger,
  shadcn-dropdown-menu,
  shadcn-dropdown-menu-trigger {
    display: block;
  }
  .trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--spacing-2);
    inline-size: 100%;
    min-block-size: 3rem;
    padding: var(--spacing-1-5) var(--spacing-3);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: transparent;
    color: var(--foreground);
    font: inherit;
    text-align: start;
    cursor: pointer;
    transition: background-color 120ms ease;
  }
  .trigger:hover,
  .trigger[aria-expanded='true'] {
    background: var(--accent);
  }
  .trigger:focus-visible,
  .lock:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
    /* Room for the lock that appears on hover, so the value never runs under it. */
    padding-inline-end: 1.75rem;
  }
  .label {
    font-size: var(--font-size-xs);
    color: var(--muted-foreground);
  }
  .value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--font-size-sm);
    font-weight: var(--font-medium);
  }
  .end {
    display: flex;
    align-items: center;
    gap: var(--spacing-1-5);
    flex-shrink: 0;
  }
  .swatch {
    forced-color-adjust: none;
    inline-size: 1.25rem;
    block-size: 1.25rem;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--foreground) 20%, transparent);
  }
  .sample {
    font-size: var(--font-size-lg);
    line-height: 1;
  }
  .lock {
    position: absolute;
    inset-block-start: 50%;
    /* Left of the swatch: the swatch keeps the right edge. */
    inset-inline-end: calc(var(--spacing-3) + 1.25rem + var(--spacing-1-5));
    display: grid;
    place-items: center;
    inline-size: 1.5rem;
    block-size: 1.5rem;
    margin-block-start: -0.75rem;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--muted-foreground);
    cursor: pointer;
    opacity: 0;
    transition: opacity 120ms ease;
  }
  :host(:hover) .lock,
  .lock:focus-visible,
  .lock[aria-pressed='true'] {
    opacity: 1;
  }
  .lock[aria-pressed='true'] {
    color: var(--foreground);
  }
  .lock:hover {
    background: var(--accent);
    color: var(--foreground);
  }
  @media (hover: none) {
    .lock {
      opacity: 0.6;
    }
    .lock[aria-pressed='true'] {
      opacity: 1;
    }
  }
  shadcn-popover-content::part(content),
  shadcn-dropdown-menu-content::part(content) {
    padding: 0;
    overscroll-behavior: contain;
  }
  /* A contrast theme drops the shadow that sets a popover apart from the page. */
  @media (forced-colors: active) {
    shadcn-popover-content::part(content),
    shadcn-dropdown-menu-content::part(content) {
      border: 1px solid CanvasText;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .trigger,
    .lock {
      transition: none;
    }
  }
  @media (max-width: 48rem) {
    /* On a phone a popover takes the width of the page, as shadcn's does. */
    shadcn-popover-content[side]::part(content) {
      inline-size: calc(100dvw - 1rem);
      max-inline-size: none;
      /* About half the screen: the preview stays in view above it, and the choices scroll inside. */
      max-block-size: 50dvh;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    :host {
      flex: 0 0 auto;
    }
    .trigger {
      inline-size: auto;
      min-inline-size: 8.5rem;
      background: var(--card);
    }
    .trigger {
      padding-inline-end: var(--spacing-8);
    }
    .text {
      padding-inline-end: 0;
    }
    .lock {
      inset-block-start: 50%;
      inset-inline-end: var(--spacing-1-5);
      margin-block-start: -0.625rem;
      inline-size: 1.25rem;
      block-size: 1.25rem;
    }
  }
`;

/**
 * A row of the panel. A subclass says what the row is called, what it holds now, what sits
 * on its right and what opens beside it; this class opens it, puts the preview back when
 * it closes and holds the lock.
 */
export abstract class PickerRow extends LitElement {
  static properties = {
    state: { attribute: false },
    phone: { type: Boolean },
    opened: { state: true },
  };

  state!: DesignerState;
  phone = false;
  protected opened = false;

  protected abstract readonly row: RowId | null;
  protected abstract readonly label: string;
  protected abstract value(): string;
  protected abstract end(): TemplateResult | typeof nothing;
  protected abstract content(): TemplateResult;

  private readonly sync = () => this.requestUpdate();

  override connectedCallback(): void {
    super.connectedCallback();
    this.state.addEventListener('change', this.sync);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.state.removeEventListener('change', this.sync);
  }

  protected get button(): HTMLButtonElement | null {
    return this.renderRoot.querySelector<HTMLButtonElement>('.trigger');
  }

  /** Closes what opened beside the row and returns focus to it. */
  close(): void {
    this.state.clearTry();
    this.opened = false;
    void this.updateComplete.then(() => this.button?.focus());
  }

  protected openChange(event: CustomEvent<{ open: boolean }>): void {
    if (event.target !== event.currentTarget) return;
    this.opened = event.detail.open;
    if (!event.detail.open) this.state.clearTry();
  }

  private lock() {
    if (!this.row) return nothing;
    const locked = this.state.locks.has(this.row);
    return html`<button
      class="lock"
      type="button"
      aria-pressed=${locked ? 'true' : 'false'}
      aria-label=${`Lock ${this.label.toLowerCase()}`}
      title=${locked ? 'Locked against shuffle' : 'Lock against shuffle'}
      @click=${() => this.state.toggleLock(this.row as RowId)}
    >${icon(locked ? 'lock' : 'unlock')}</button>`;
  }

  /** The button that opens the row: the same for a popover and a menu. */
  protected trigger() {
    return html`<button class="trigger" type="button" data-row=${this.row ?? 'row'}>
      <span class="text"><span class="label">${this.label}</span><span class="value">${this.value()}</span></span>
      <span class="end">${this.end()}</span>
    </button>`;
  }

  /** Opens beside the row, or above it on a phone. */
  protected shell(): TemplateResult {
    return html`<shadcn-popover .open=${this.opened} @popover-open-change=${this.openChange}>
      <shadcn-popover-trigger>${this.trigger()}</shadcn-popover-trigger>
      <shadcn-popover-content side=${this.phone ? 'top' : 'right'} align=${this.phone ? 'start' : 'start'} side-offset=${popoverGap} collision-padding="8">${this.content()}</shadcn-popover-content>
    </shadcn-popover>`;
  }

  override render() {
    return html`${this.shell()}${this.lock()}`;
  }
}
