/*
 * The parts are elements with ARIA table roles, laid out with the CSS table
 * boxes, rather than a native `<table>` styled from inside the element.
 *
 * The HTML parser takes anything but rows and cells out of a `<table>`, so there
 * can be no custom element between `table` and `td`. And a shadow root can style
 * the `<table>` slotted into it but nothing inside that, so a native table would
 * need the library to put a stylesheet into the page. The roles give the same
 * accessibility tree, and keep the markup 0.2.1 had.
 *
 * CSS table boxes cannot span columns, so a table with a `colspan` anywhere is
 * laid out as a grid instead, with the rows as subgrids of it.
 */
import { css, html, LitElement, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { mirrorAttribute, NamingController, ownPart } from '../_internal/naming.js';

/** How many columns a cell may span. */
const widest = 12;

/** A rule for each span, so that no cell has to write a style of its own. */
const spanRules = Array.from({ length: widest - 1 }, (_, index) => index + 2).map(
  (columns) => css`
    :host([colspan='${columns}']) {
      grid-column: span ${columns};
    }
  `,
);

/**
 * A table. It is made of `shadcn-table-header`, `-body` and `-footer`, which hold
 * `shadcn-table-row` elements of `shadcn-table-head` and `shadcn-table-cell`.
 *
 * A table that is wider than its place scrolls sideways. It then takes focus, so
 * that the keyboard can scroll it, and is a region named by the caption, by
 * `aria-label` on the element, or by `scroll-label`.
 *
 * @element shadcn-table
 *
 * @slot - A `shadcn-table-caption` and the sections.
 *
 * @csspart container - The box that scrolls.
 * @csspart table - The element with the `table` role.
 *
 * @cssprop --table-border - Color of the lines between rows.
 */
@customElement('shadcn-table')
export class Table extends LitElement {
  static override styles = css`
    :host {
      display: block;
      position: relative;
      width: 100%;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--foreground);
    }

    :host([hidden]) {
      display: none;
    }

    .container {
      position: relative;
      width: 100%;
      overflow-x: auto;
    }

    .container:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: -2px;
    }

    /* Set here, so that a table inside a cell starts again. */
    .table {
      --_header-display: table-header-group;
      --_body-display: table-row-group;
      --_footer-display: table-footer-group;
      --_row-display: table-row;
      --_cell-display: table-cell;
      --_caption-display: table-caption;
      display: table;
      width: 100%;
      border-collapse: collapse;
    }

    .table.spanned {
      --_header-display: grid;
      --_body-display: grid;
      --_footer-display: grid;
      --_row-display: grid;
      --_cell-display: grid;
      --_caption-display: block;
      display: grid;
    }
  `;

  /** Name of the scrolling region when there is no caption and no `aria-label`. */
  @property({ type: String, attribute: 'scroll-label' }) scrollLabel = 'Table';

  @state() private _scrolls = false;
  @state() private _columns = 0;

  private _content?: MutationObserver;
  private _size?: ResizeObserver;

  constructor() {
    super();
    const caption = () => [ownPart(this, 'shadcn-table-caption')];
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.table'),
      labelledBy: caption,
    });
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('[role="region"]'),
      labelledBy: caption,
      fallbackLabelledBy: () => [this.renderRoot.querySelector('.scroll-label')],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'table';
    this._content = new MutationObserver(() => this._countColumns());
    this._content.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['colspan'] });
    this._countColumns();
    void this.updateComplete.then(() => this._watchSize());
  }

  override disconnectedCallback(): void {
    this._content?.disconnect();
    this._size?.disconnect();
    super.disconnectedCallback();
  }

  /** The number of columns, or 0 while no cell spans more than one. */
  private _countColumns(): void {
    let columns = 0;
    let spanned = false;
    for (const row of this.querySelectorAll('shadcn-table-row')) {
      if (row.closest('shadcn-table') !== this) continue;
      let width = 0;
      for (const cell of row.children) {
        const span = Math.min(Math.max(Math.trunc(Number(cell.getAttribute('colspan'))) || 1, 1), widest);
        spanned ||= span > 1;
        width += span;
      }
      columns = Math.max(columns, width);
    }
    this._columns = spanned ? columns : 0;
  }

  private _watchSize(): void {
    const container = this.renderRoot.querySelector('.container');
    const table = this.renderRoot.querySelector('.table');
    if (!this.isConnected || !container || !table) return;
    this._size?.disconnect();
    this._size = new ResizeObserver(() => {
      // In the next frame, because this can change the size that was observed.
      requestAnimationFrame(() => {
        this._scrolls =
          container.scrollWidth > container.clientWidth + 1 || container.scrollHeight > container.clientHeight + 1;
      });
    });
    this._size.observe(container);
    this._size.observe(table);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!changed.has('_scrolls') || this._scrolls) return;
    // A box with no role must not keep a name.
    const container = this.renderRoot.querySelector('.container')!;
    for (const name of ['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-description', 'title']) {
      container.removeAttribute(name);
    }
  }

  override render() {
    return html`<div
        part="container"
        class="container"
        role=${this._scrolls ? 'region' : nothing}
        tabindex=${this._scrolls ? '0' : nothing}
      >
        <div
          part="table"
          class="table ${this._columns ? 'spanned' : ''}"
          role="table"
          style=${inlineStyle({ 'grid-template-columns': this._columns ? `repeat(${this._columns}, auto)` : undefined })}
        >
          <slot></slot>
        </div>
      </div>
      <span class="scroll-label" hidden>${this.scrollLabel}</span>`;
  }
}

/**
 * A line of the table. Rows and sections are the table's own boxes, so the line
 * has to be on the element. Important: a page reset's * { border: 0 } would
 * remove it.
 */
const line = (side: 'top' | 'bottom', width = css`1px`) =>
  css`border-${unsafeCSS(side)}: ${width} solid var(--table-border, var(--border)) !important;`;

/** A section or a row, which takes its box from the table. */
const rowsStyles = css`
  :host {
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
  }

  :host([hidden]) {
    display: none;
  }
`;

abstract class TableSection extends LitElement {
  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'rowgroup');
    this.dataset.slot = this.localName.replace('shadcn-', '');
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The rows with the column headings.
 *
 * @element shadcn-table-header
 *
 * @slot - Rows.
 */
@customElement('shadcn-table-header')
export class TableHeader extends TableSection {
  static override styles = [
    rowsStyles,
    css`
      :host {
        --_last-row-border: 1px;
        display: var(--_header-display, table-header-group);
      }
    `,
  ];
}

/**
 * The rows of data.
 *
 * @element shadcn-table-body
 *
 * @slot - Rows.
 */
@customElement('shadcn-table-body')
export class TableBody extends TableSection {
  static override styles = [
    rowsStyles,
    css`
      :host {
        --_last-row-border: 0px;
        display: var(--_body-display, table-row-group);
      }
    `,
  ];
}

/**
 * Rows that sum up the table.
 *
 * @element shadcn-table-footer
 *
 * @slot - Rows.
 */
@customElement('shadcn-table-footer')
export class TableFooter extends TableSection {
  static override styles = [
    rowsStyles,
    css`
      :host {
        --_last-row-border: 0px;
        display: var(--_footer-display, table-footer-group);
        font-weight: var(--font-medium);
        background-color: color-mix(in oklab, var(--muted) 50%, transparent);
        ${line('top')}
      }
    `,
  ];
}

/**
 * A row. A selected one is shaded, and has `data-state="selected"`, which the
 * page can also set itself.
 *
 * @element shadcn-table-row
 *
 * @slot - Cells.
 */
@customElement('shadcn-table-row')
export class TableRow extends LitElement {
  static override styles = [
    rowsStyles,
    css`
      :host {
        display: var(--_row-display, table-row);
        --_row-border: 1px;
        ${line('bottom', css`var(--_row-border)`)}
        transition: background-color var(--transition-fast);
      }

      :host(:last-child) {
        --_row-border: var(--_last-row-border, 1px);
      }

      @media (hover: hover) {
        :host(:hover) {
          background-color: color-mix(in oklab, var(--muted) 50%, transparent);
        }
      }

      :host([data-state='selected']) {
        background-color: var(--muted);
      }

      @media (forced-colors: active) {
        :host([data-state='selected']) {
          forced-color-adjust: none;
          color: HighlightText;
          background-color: Highlight;
        }
      }
    `,
  ];

  /** Shaded and marked as selected */
  @property({ type: Boolean, reflect: true }) selected = false;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'row');
    this.dataset.slot = 'table-row';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    mirrorAttribute(this, 'data-state', this.selected ? 'selected' : null);
    mirrorAttribute(this, 'aria-selected', this.selected ? 'true' : null);
  }

  override render() {
    return html`<slot></slot>`;
  }
}

const cellStyles = [
  css`
    :host {
      display: var(--_cell-display, table-cell);
      align-content: center;
      vertical-align: middle;
      text-align: start;
      white-space: nowrap;
    }

    :host([hidden]) {
      display: none;
    }
  `,
  ...spanRules,
];

abstract class TableCellBase extends LitElement {
  /** How many columns the cell spans, up to 12 */
  @property({ type: Number, attribute: 'colspan' }) colSpan = 1;

  @state() protected checkbox = false;

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    mirrorAttribute(this, 'aria-colspan', this.colSpan > 1 ? String(this.colSpan) : null);
  }

  protected findCheckbox(event: Event): void {
    this.checkbox = (event.currentTarget as HTMLSlotElement)
      .assignedElements({ flatten: true })
      .some((element) => element.matches('shadcn-checkbox, [role="checkbox"], input[type="checkbox"]'));
  }
}

/**
 * The heading of a column, or with `scope="row"` of a row.
 *
 * @element shadcn-table-head
 *
 * @slot - The heading.
 *
 * @csspart head - The box. Style this for padding, not the element.
 */
@customElement('shadcn-table-head')
export class TableHead extends TableCellBase {
  static override styles = [
    ...cellStyles,
    css`
      :host {
        height: var(--spacing-10);
        font-weight: var(--font-medium);
      }

      .head {
        padding-inline: var(--spacing-2);
      }

      .head.checkbox {
        padding-inline-end: 0;
      }
    `,
  ];

  /** `row` for the heading of a row */
  @property({ type: String }) scope: 'col' | 'row' = 'col';

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'table-head';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.setAttribute('role', this.scope === 'row' ? 'rowheader' : 'columnheader');
  }

  override render() {
    return html`<div part="head" class="head ${this.checkbox ? 'checkbox' : ''}">
      <slot @slotchange=${this.findCheckbox}></slot>
    </div>`;
  }
}

/**
 * A cell of data.
 *
 * @element shadcn-table-cell
 *
 * @slot - The content.
 *
 * @csspart cell - The box. Style this for padding, not the element.
 */
@customElement('shadcn-table-cell')
export class TableCell extends TableCellBase {
  static override styles = [
    ...cellStyles,
    css`
      .cell {
        padding: var(--spacing-2);
      }

      .cell.checkbox {
        padding-inline-end: 0;
      }
    `,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'cell');
    this.dataset.slot = 'table-cell';
  }

  override render() {
    return html`<div part="cell" class="cell ${this.checkbox ? 'checkbox' : ''}">
      <slot @slotchange=${this.findCheckbox}></slot>
    </div>`;
  }
}

/**
 * What the table is about. It names the table and is shown under it.
 *
 * @element shadcn-table-caption
 *
 * @slot - The text.
 *
 * @csspart caption - The box.
 */
@customElement('shadcn-table-caption')
export class TableCaption extends LitElement {
  static override styles = css`
    :host {
      display: var(--_caption-display, table-caption);
      caption-side: bottom;
      grid-column: 1 / -1;
      order: 1;
      text-align: center;
      color: var(--muted-foreground);
    }

    :host([hidden]) {
      display: none;
    }

    .caption {
      padding-block-start: var(--spacing-4);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'caption');
    this.dataset.slot = 'table-caption';
  }

  override render() {
    return html`<div part="caption" class="caption"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-table': Table;
    'shadcn-table-header': TableHeader;
    'shadcn-table-body': TableBody;
    'shadcn-table-footer': TableFooter;
    'shadcn-table-row': TableRow;
    'shadcn-table-head': TableHead;
    'shadcn-table-cell': TableCell;
    'shadcn-table-caption': TableCaption;
  }
}
