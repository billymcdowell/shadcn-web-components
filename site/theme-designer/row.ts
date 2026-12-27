import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { icon } from './icons.js';
import type { RowId } from './shuffle.js';
import type { DesignerState } from './state.js';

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
    padding-inline-end: var(--spacing-6);
  }
  .swatch {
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
    inset-inline-end: var(--spacing-2);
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
  }
  @media (prefers-reduced-motion: reduce) {
    .trigger,
    .lock {
      transition: none;
    }
  }
  @media (max-width: 48rem) {
    :host {
      flex: 0 0 auto;
    }
    .trigger {
      inline-size: auto;
      min-inline-size: 8.5rem;
      background: var(--card);
    }
    .end {
      padding-inline-end: var(--spacing-5);
    }
    .lock {
      inset-block-start: var(--spacing-1);
      inset-inline-end: var(--spacing-1);
      margin: 0;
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
      <shadcn-popover-content side=${this.phone ? 'top' : 'right'} align=${this.phone ? 'start' : 'start'} side-offset="10" collision-padding="8">${this.content()}</shadcn-popover-content>
    </shadcn-popover>`;
  }

  override render() {
    return html`${this.shell()}${this.lock()}`;
  }
}
