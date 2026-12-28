import { css, html, LitElement, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { styleMap } from 'lit/directives/style-map.js';
import { icon } from './icons.js';

export interface Choice {
  id: string;
  title: string;
  /** A quieter second line or word. */
  hint?: string;
  /** A color for the round swatch. */
  swatch?: string;
  /** A font family: the title is drawn in it. */
  family?: string;
  /** A heading above this choice and the ones after it, until the next. */
  group?: string;
  /** A line above this choice. */
  divider?: boolean;
}

/**
 * A list of choices of which one is chosen: the arrow keys move and try each one, Enter or
 * a press chooses it. `choice-try` fires when the pointer rests on one or a key moves to it,
 * `choice-clear` when it leaves, `choice-pick` when it is chosen.
 */
export class Choices extends LitElement {
  static properties = {
    options: { attribute: false },
    value: {},
    label: {},
    seen: { attribute: false },
    columns: { type: Number },
  };

  options: Choice[] = [];
  value = '';
  label = '';
  /** 1 for a list, 2 or more for a grid: then the arrow keys follow the grid. */
  columns = 1;
  /** Called once for each choice that scrolls into view. */
  seen?: (id: string) => void;

  private observer?: IntersectionObserver;
  private readonly told = new Set<string>();
  private focused = '';
  private typed = '';
  private typedAt = 0;

  static styles = css`
    :host {
      display: block;
    }
    [role='listbox'] {
      display: grid;
      grid-template-columns: repeat(var(--columns, 1), minmax(0, 1fr));
      gap: 1px;
      padding: var(--spacing-1);
      outline: none;
    }
    .group,
    .divider {
      grid-column: 1 / -1;
    }
    .group {
      padding: var(--spacing-2) var(--spacing-2) var(--spacing-1);
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
    }
    .divider {
      height: 1px;
      margin-block: var(--spacing-1);
      background: var(--border);
    }
    [role='option'] {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      min-height: 2rem;
      padding: var(--spacing-1-5) var(--spacing-2);
      border-radius: var(--radius-md);
      font-size: var(--font-size-sm);
      cursor: default;
      outline: none;
      -webkit-user-select: none;
      user-select: none;
    }
    [role='option']:hover,
    [role='option']:focus-visible {
      background: var(--accent);
      color: var(--accent-foreground);
    }
    [role='option']:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: -2px;
    }
    .swatch {
      forced-color-adjust: none;
      flex-shrink: 0;
      inline-size: 1rem;
      block-size: 1rem;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--foreground) 20%, transparent);
    }
    .title {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .family {
      font-size: var(--font-size-base);
    }
    .text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-inline-size: 0;
    }
    .hint {
      color: var(--muted-foreground);
      font-size: var(--font-size-xs);
    }
    .check {
      display: flex;
      color: var(--foreground);
    }
    @media (pointer: coarse) {
      [role='option'] {
        min-height: 2.75rem;
      }
    }
  `;

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
  }

  /** Focuses the chosen one, or the first. */
  override focus(): void {
    const target = this.renderRoot.querySelector<HTMLElement>(`[data-id="${CSS.escape(this.tabStop())}"]`);
    target?.focus({ preventScroll: false });
  }

  private tabStop(): string {
    const ids = this.options.map((option) => option.id);
    if (this.focused && ids.includes(this.focused)) return this.focused;
    return ids.includes(this.value) ? this.value : (ids[0] ?? '');
  }

  protected override firstUpdated(): void {
    if (!this.seen) return;
    this.observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        this.observer?.unobserve(entry.target);
        const id = (entry.target as HTMLElement).dataset.id ?? '';
        this.told.add(id);
        this.seen?.(id);
      }
    });
  }

  protected override updated(): void {
    if (!this.observer) return;
    for (const element of this.renderRoot.querySelectorAll<HTMLElement>('[role="option"][data-seen]')) {
      if (!this.told.has(element.dataset.id ?? '')) this.observer.observe(element);
    }
  }

  private emit(name: 'choice-try' | 'choice-pick' | 'choice-clear', id = ''): void {
    this.dispatchEvent(new CustomEvent<string>(name, { detail: id, bubbles: true, composed: true }));
  }

  private move(id: string): void {
    this.focused = id;
    this.requestUpdate();
    void this.updateComplete.then(() => {
      this.renderRoot.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.focus();
    });
    this.emit('choice-try', id);
  }

  /** Row and column of each option: a group heading or a divider starts a new row. */
  private grid(): { row: number; col: number }[] {
    let row = 0;
    let col = 0;
    let group: string | undefined;
    return this.options.map((option, index) => {
      const heading = option.group !== undefined && option.group !== group;
      group = option.group ?? group;
      if (index > 0 && (heading || option.divider) && col > 0) {
        row++;
        col = 0;
      }
      const place = { row, col };
      col++;
      if (col >= this.columns) {
        row++;
        col = 0;
      }
      return place;
    });
  }

  /** The option one row up or down in the same column, or the last of a shorter row. */
  private vertical(grid: { row: number; col: number }[], at: number, by: number): number {
    const here = grid[at];
    if (!here) return at;
    const rows = grid.filter((place) => place.row === here.row + by);
    if (rows.length === 0) return at;
    const col = Math.min(here.col, rows.length - 1);
    return grid.findIndex((place) => place.row === here.row + by && place.col === col);
  }

  private keydown(event: KeyboardEvent, id: string): void {
    const ids = this.options.map((option) => option.id);
    const at = ids.indexOf(id);
    const grid = this.grid();
    const go = (to: number) => {
      event.preventDefault();
      const target = ids[Math.max(0, Math.min(ids.length - 1, to))];
      if (target !== undefined) this.move(target);
    };
    switch (event.key) {
      case 'ArrowDown':
        return go(this.columns > 1 ? this.vertical(grid, at, 1) : at + 1);
      case 'ArrowUp':
        return go(this.columns > 1 ? this.vertical(grid, at, -1) : at - 1);
      case 'ArrowRight':
        if (this.columns > 1) return go(at + 1);
        return;
      case 'ArrowLeft':
        if (this.columns > 1) return go(at - 1);
        return;
      case 'Home':
        return go(0);
      case 'End':
        return go(ids.length - 1);
      case 'PageDown':
        return go(at + 8);
      case 'PageUp':
        return go(at - 8);
      case 'Enter':
      case ' ':
        event.preventDefault();
        return this.emit('choice-pick', id);
      default: {
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
        const now = Date.now();
        this.typed = now - this.typedAt > 700 ? event.key : this.typed + event.key;
        this.typedAt = now;
        const typed = this.typed.toLowerCase();
        const match = [...this.options.slice(at + 1), ...this.options.slice(0, at + 1)].find((option) => option.title.toLowerCase().startsWith(typed));
        if (match) {
          event.preventDefault();
          this.move(match.id);
        }
      }
    }
  }

  private mouse(event: PointerEvent, id: string): void {
    if (event.pointerType === 'touch') return;
    this.emit('choice-try', id);
  }

  override render() {
    const stop = this.tabStop();
    let group: string | undefined;
    return html`<div role="listbox" aria-label=${this.label} style=${styleMap({ '--columns': String(this.columns) })} @pointerleave=${() => this.emit('choice-clear')}>
      ${repeat(
        this.options,
        (option) => option.id,
        (option) => {
          const heading = option.group !== undefined && option.group !== group ? option.group : '';
          group = option.group ?? group;
          const selected = option.id === this.value;
          return html`${heading ? html`<div class="group" role="presentation">${heading}</div>` : nothing}${option.divider ? html`<div class="divider" role="presentation"></div>` : nothing}<div
              role="option"
              data-id=${option.id}
              data-seen=${option.family ? '' : nothing}
              aria-selected=${selected ? 'true' : 'false'}
              tabindex=${option.id === stop ? 0 : -1}
              @pointerenter=${(event: PointerEvent) => this.mouse(event, option.id)}
              @pointermove=${(event: PointerEvent) => this.mouse(event, option.id)}
              @focus=${() => (this.focused = option.id)}
              @click=${() => this.emit('choice-pick', option.id)}
              @keydown=${(event: KeyboardEvent) => this.keydown(event, option.id)}
            >
              ${option.swatch ? html`<span class="swatch" style=${styleMap({ background: option.swatch })}></span>` : nothing}
              <span class="text"
                ><span class="title ${option.family ? 'family' : ''}" style=${styleMap(option.family ? { 'font-family': option.family } : {})}>${option.title}</span>
                ${option.hint ? html`<span class="hint">${option.hint}</span>` : nothing}</span
              >
              ${selected ? html`<span class="check">${icon('check')}</span>` : nothing}
            </div>`;
        },
      )}
    </div>`;
  }
}
customElements.define('theme-designer-choices', Choices);
