/*
 * The shadcn/ui Data Table is a guide to TanStack Table. This is what the guide
 * builds, as one element over the library's table, with no dependency.
 */
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { customElement, defineElements } from '../_internal/define.js';
import { ellipsisIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';
import '../button/button.js';
import '../checkbox/checkbox.js';
import type { Checkbox } from '../checkbox/checkbox.js';
import '../dropdown-menu/dropdown-menu.js';
import '../input/input.js';
import type { Input } from '../input/input.js';
import '../native-select/native-select.js';
import type { NativeSelect } from '../native-select/native-select.js';
import '../spinner/spinner.js';
import '../table/table.js';
import { arrowDownIcon, arrowUpDownIcon, arrowUpIcon, chevronDownIcon } from './icons.js';
import {
  columnId,
  filterRows,
  sortRows,
  valueOf,
  type DataTableColumn,
  type DataTableRow,
  type DataTableSort,
  type DataTableSortDirection,
} from './rows.js';

export type { DataTableColumn, DataTableColumnAlign, DataTableSortDirection } from './rows.js';

/** Which rows are asked for: what a server needs to know. */
export interface DataTableQuery {
  sort: DataTableSort;
  filter: string;
  filterColumn: string;
  columnFilters: Record<string, string>;
  page: number;
  pageSize: number;
}

export interface DataTableSortChangeDetail {
  key: string;
  direction: DataTableSortDirection;
  /** The query as it will be. */
  query: DataTableQuery;
}

export interface DataTableFilterChangeDetail {
  filter: string;
  column: string;
  /** The query as it will be. */
  query: DataTableQuery;
}

export interface DataTablePageChangeDetail {
  page: number;
  pageSize: number;
  pageCount: number;
  /** The query as it will be. */
  query: DataTableQuery;
}

export interface DataTableSelectionChangeDetail<TData extends object = Record<string, unknown>> {
  selectedRowIds: string[];
  /** The chosen rows that are in `data`. */
  selectedRows: TData[];
}

export interface DataTableColumnVisibilityChangeDetail {
  hiddenColumns: string[];
}

/** An item of the menu at the end of each row. */
export interface DataTableRowAction {
  id: string;
  label: string;
  variant?: 'default' | 'destructive';
  disabled?: boolean;
  /** Draws a line before this item. */
  separator?: boolean;
}

export interface DataTableRowActionDetail<TData extends object = Record<string, unknown>> {
  action: string;
  rowId: string;
  row: TData;
}

interface Kept {
  value: unknown;
  content: unknown;
}

const stop = (event: Event) => event.stopPropagation();

const sizes = {
  fromAttribute: (value: string | null): number[] =>
    (value ?? '')
      .split(',')
      .map((size) => Math.floor(Number(size)))
      .filter((size) => size > 0),
};

/** A cell can span this many columns of a `shadcn-table`. */
const widestSpan = 12;

const fill = (text: string, values: Record<string, number>) =>
  text.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));

/**
 * A table of data that sorts, filters, pages, chooses rows, hides columns and
 * has a menu of actions for each row. Give it `columns` and `data` from a script.
 *
 * With `manual` it does none of the sorting, filtering or paging itself: `data`
 * is the rows of one page and `rowCount` the number of all of them. Each change
 * the user asks for is told first, in a cancelable event that has the new query.
 *
 * Name it with `aria-label` or `aria-labelledby`.
 *
 * @element shadcn-data-table
 *
 * @fires {CustomEvent<DataTableSortChangeDetail>} data-table-sort-change -
 * Before the user changes the sorting. Cancelable.
 * @fires {CustomEvent<DataTableFilterChangeDetail>} data-table-filter-change -
 * Before what the user typed filters the rows. Cancelable.
 * @fires {CustomEvent<DataTablePageChangeDetail>} data-table-page-change -
 * Before the user changes the page or the page size. Cancelable.
 * @fires {CustomEvent<DataTableSelectionChangeDetail>} data-table-selection-change -
 * Before the user chooses rows or lets them go. Cancelable.
 * @fires {CustomEvent<DataTableColumnVisibilityChangeDetail>} data-table-column-visibility-change -
 * Before the user shows or hides a column. Cancelable.
 * @fires {CustomEvent<DataTableRowActionDetail>} data-table-row-action - The user
 * chose an item of a row's menu. Cancelable: `preventDefault()` keeps it open.
 *
 * @slot toolbar - Controls of the page's own, after the filter.
 * @slot empty - Shown in place of `empty-message` when there are no rows.
 * @slot error - Shown under `error-message`, such as a button to try again.
 *
 * @csspart toolbar - The filter and column visibility toolbar.
 * @csspart filter - The input of the filter.
 * @csspart columns-trigger - The button that opens the menu of columns.
 * @csspart columns-menu - The menu of columns.
 * @csspart table-container - The bordered box around the table.
 * @csspart table - The element with the `table` role.
 * @csspart pagination - The selection summary and pagination controls.
 * @csspart previous-button - The button to the previous page.
 * @csspart next-button - The button to the next page.
 *
 * @cssprop --data-table-min-width - Width below which the table scrolls sideways.
 */
@customElement('shadcn-data-table')
export class DataTable<TData extends object = Record<string, unknown>> extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }

    :host([hidden]) {
      display: none;
    }

    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-2);
      padding-block: var(--spacing-4);
    }

    .filter {
      flex: 0 1 24rem;
      min-width: min(100%, 12rem);
    }

    /* The menu has no box, so its trigger is what is pushed to the end. */
    .columns > shadcn-dropdown-menu-trigger {
      margin-inline-start: auto;
    }

    .columns-content::part(content) {
      width: max-content;
      min-width: 11rem;
    }

    .table-container {
      overflow: hidden;
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
    }

    shadcn-table::part(table) {
      min-width: var(--data-table-min-width, 0);
    }

    /* As narrow as what is in it. */
    .fit {
      width: 1%;
    }

    .align-start {
      text-align: start;
    }

    .align-center {
      text-align: center;
    }

    .align-end {
      text-align: end;
    }

    /* A ghost button, pulled out so its text lines up with the cells. */
    /* Its text lines up with the cells below. */
    .sort {
      margin-inline: calc(var(--spacing-2) * -1);
    }

    .sort::part(button) {
      padding-inline: calc(var(--spacing-2) - 1px);
    }

    .message {
      grid-column: 1 / -1;
      height: 6rem;
      text-align: center;
      white-space: normal;
    }

    .waiting {
      display: inline-flex;
      align-items: center;
      gap: var(--spacing-2);
      color: var(--muted-foreground);
    }

    .error {
      display: block;
      margin-block-end: var(--spacing-2);
      color: var(--destructive);
    }

    .pagination {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: var(--spacing-2);
      padding-block: var(--spacing-4);
    }

    .selection-summary {
      flex: 1;
      color: var(--muted-foreground);
    }

    .page-size {
      display: inline-flex;
      align-items: center;
      gap: var(--spacing-2);
      margin-inline-end: var(--spacing-4);
      font-weight: var(--font-medium);
    }

    .page-summary {
      margin-inline-end: var(--spacing-2);
      font-weight: var(--font-medium);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  /** The columns. */
  @property({ attribute: false }) columns: DataTableColumn<TData>[] = [];

  /** The rows. With `manual`, the rows of the page that is shown. */
  @property({ attribute: false }) data: TData[] = [];

  /** Number of rows on a page. */
  @property({ type: Number, attribute: 'page-size' }) pageSize = 10;

  /** Page sizes the user can choose from, such as `page-size-options="10,20,50"`. None by default. */
  @property({ attribute: 'page-size-options', converter: sizes }) pageSizeOptions: number[] = [];

  /** The page shown, from 1. */
  @property({ type: Number }) page = 1;

  /** Text a row has to contain. */
  @property({ type: String }) filter = '';

  /** The one column `filter` looks in. All columns that are `filterable` when empty. */
  @property({ type: String, attribute: 'filter-column' }) filterColumn = '';

  /** Text each column has to contain, by the column's name. For filters the page draws itself. */
  @property({ attribute: false }) columnFilters: Record<string, string> = {};

  /** Placeholder and name of the filter input. */
  @property({ type: String, attribute: 'filter-placeholder' }) filterPlaceholder = 'Filter rows...';

  /** Shown when there are no rows. */
  @property({ type: String, attribute: 'empty-message' }) emptyMessage = 'No results.';

  /** Shown in place of the rows while it is not empty. */
  @property({ type: String, attribute: 'error-message' }) errorMessage = '';

  /** Whether rows can be chosen. */
  @property({ type: Boolean }) selectable = false;

  /** Whether the rows are on their way. */
  @property({ type: Boolean, reflect: true }) loading = false;

  /** The page, not the table, sorts, filters and pages. */
  @property({ type: Boolean }) manual = false;

  /** With `manual`, the number of rows on all pages. */
  @property({ type: Number, attribute: 'row-count' }) rowCount = 0;

  /**
   * The property that tells rows apart. A row without it is known by the object
   * itself, so its choice is lost when `data` has a new object for it.
   */
  @property({ type: String, attribute: 'row-id-key' }) rowIdKey = 'id';

  /** Name of the column sorted by. */
  @property({ type: String, attribute: 'sort-key' }) sortKey = '';

  /** Which way it is sorted. */
  @property({ type: String, attribute: 'sort-direction' }) sortDirection: DataTableSortDirection = 'none';

  /** Ids of the chosen rows. */
  @property({ attribute: false }) selectedRowIds: string[] = [];

  /** Names of the hidden columns. */
  @property({ attribute: false }) hiddenColumns: string[] = [];

  /** The menu at the end of each row: a list of items, or a function that gives the list for a row. */
  @property({ attribute: false }) rowActions?: DataTableRowAction[] | ((row: TData) => DataTableRowAction[]);

  @property({ type: String, attribute: 'columns-label' }) columnsLabel = 'Columns';
  @property({ type: String, attribute: 'previous-label' }) previousLabel = 'Previous';
  @property({ type: String, attribute: 'next-label' }) nextLabel = 'Next';
  @property({ type: String, attribute: 'page-label' }) pageLabel = 'Page {page} of {pageCount}';
  @property({ type: String, attribute: 'rows-per-page-label' }) rowsPerPageLabel = 'Rows per page';
  @property({ type: String, attribute: 'selection-label' }) selectionLabel = '{selected} of {total} row(s) selected.';
  @property({ type: String, attribute: 'result-label' }) resultLabel = '{count} result';
  @property({ type: String, attribute: 'results-label' }) resultsLabel = '{count} results';
  @property({ type: String, attribute: 'loading-label' }) loadingLabel = 'Loading...';
  @property({ type: String, attribute: 'select-all-label' }) selectAllLabel = 'Select all rows on this page';
  @property({ type: String, attribute: 'select-row-label' }) selectRowLabel = 'Select row';
  @property({ type: String, attribute: 'actions-label' }) actionsLabel = 'Actions';
  @property({ type: String, attribute: 'row-actions-label' }) rowActionsLabel = 'Open menu';

  // What a cell or header gave, where that was an element, which must not be made again.
  private _cells = new WeakMap<TData, Map<DataTableColumn<TData>, Kept>>();
  private _headers = new WeakMap<DataTableColumn<TData>, unknown>();
  private _ids = new WeakMap<TData, string>();
  private _nextId = 0;
  private _matching: DataTableRow<TData>[] = [];
  private _anchor?: string;
  private _shift = false;
  private _filtered = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-table') });
  }

  /** The number of pages, at least 1. */
  get pageCount(): number {
    return this._pagesOf(this.manual ? this.rowCount : this._process().length, this._size);
  }

  /** The sorting, filters and page as they are. */
  get query(): DataTableQuery {
    return {
      sort: { key: this.sortKey, direction: this.sortDirection },
      filter: this.filter,
      filterColumn: this.filterColumn,
      columnFilters: { ...this.columnFilters },
      page: this.page,
      pageSize: this.pageSize,
    };
  }

  /** The chosen rows that are in `data`. */
  get selectedRows(): TData[] {
    return this._rowsWith(this.selectedRowIds);
  }

  /** Goes to the previous page. */
  previousPage(): void {
    this.page = Math.max(1, this.page - 1);
  }

  /** Goes to the next page. */
  nextPage(): void {
    this.page = Math.min(this.pageCount, this.page + 1);
  }

  /** Clears sorting, filters, page, chosen rows and hidden columns. */
  reset(): void {
    this.filter = '';
    this.columnFilters = {};
    this.sortKey = '';
    this.sortDirection = 'none';
    this.page = 1;
    this.selectedRowIds = [];
    this.hiddenColumns = [];
    this._anchor = undefined;
  }

  /** Draws every cell again, for after a row was changed in place. */
  refresh(): void {
    this._cells = new WeakMap();
    this._headers = new WeakMap();
    this.requestUpdate();
  }

  private get _size(): number {
    return Math.max(1, Math.floor(this.pageSize) || 10);
  }

  private _pagesOf(rows: number, size: number): number {
    return Math.max(1, Math.ceil(rows / size));
  }

  private _id(row: TData): string {
    const key = Reflect.get(row, this.rowIdKey);
    if (key !== undefined && key !== null) return String(key);
    let id = this._ids.get(row);
    if (id === undefined) this._ids.set(row, (id = String(this._nextId++)));
    return id;
  }

  private _rowsWith(ids: string[]): TData[] {
    const wanted = new Set(ids);
    return this.data.filter((row) => wanted.has(this._id(row)));
  }

  /** The rows that pass the filters, in order. */
  private _process(): DataTableRow<TData>[] {
    // Numbered in the order given, before any sorting.
    const rows = this.data.map((row) => ({ row, id: this._id(row) }));
    if (this.manual) return rows;
    const filtered = filterRows(rows, this.columns, this.filter, this.filterColumn, this.columnFilters);
    return sortRows(filtered, this.columns, { key: this.sortKey, direction: this.sortDirection });
  }

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (this.hasUpdated && (changed.has('filter') || changed.has('columnFilters'))) this._filtered = true;
    this._matching = this._process();
    if (this.page < 1) this.page = 1;
    // Not while the rows are still to come, or when the page counts them itself.
    if (this.manual || this.loading) return;
    this.page = Math.min(this.page, this._pagesOf(this._matching.length, this._size));
  }

  override render() {
    const visible = this.columns.filter((column) => !this.hiddenColumns.includes(columnId(column)));
    const total = this.manual ? this.rowCount : this._matching.length;
    const pageCount = this._pagesOf(total, this._size);
    const start = this.manual ? 0 : (this.page - 1) * this._size;
    const rows = this.loading || this.errorMessage ? [] : this._matching.slice(start, start + this._size);

    // Two rows with one id would be one row to Lit, so the second is keyed by itself.
    const seen = new Set<string>();
    const keys = new Map(rows.map((entry) => [entry, seen.has(entry.id) ? entry : (seen.add(entry.id), entry.id)]));
    const chosen = new Set(this.selectedRowIds);

    return html`
      ${this._renderToolbar()}
      <div part="table-container" class="table-container">
        <shadcn-table exportparts="table">
          <shadcn-table-header>${this._renderHeader(visible, rows)}</shadcn-table-header>
          <shadcn-table-body aria-busy=${this.loading ? 'true' : nothing}>
            ${rows.length
              ? repeat(
                  rows,
                  (entry) => keys.get(entry),
                  (entry) => this._renderRow(entry, visible, chosen.has(entry.id)),
                )
              : this._renderMessage(visible.length + Number(this.selectable) + Number(Boolean(this.rowActions)))}
          </shadcn-table-body>
        </shadcn-table>
      </div>
      ${this._renderPagination(total, pageCount)}
      <div class="sr-only" role="status">${this._announcement(total)}</div>
    `;
  }

  private _announcement(total: number): string {
    if (this.errorMessage) return this.errorMessage;
    if (this.loading) return this.loadingLabel;
    if (!this._filtered) return '';
    return fill(total === 1 ? this.resultLabel : this.resultsLabel, { count: total });
  }

  private _renderToolbar() {
    const searchable = this.columns.some((column) => column.filterable !== false);
    const hideable = this.columns.filter((column) => column.hideable !== false);
    return html`<div part="toolbar" class="toolbar">
      ${searchable
        ? html`<shadcn-input
            class="filter"
            enterkeyhint="search"
            exportparts="input: filter"
            aria-label=${this.filterPlaceholder}
            placeholder=${this.filterPlaceholder}
            .value=${live(this.filter)}
            @input=${this._handleFilter}
            @input-change=${stop}
            @input-focus=${stop}
            @input-blur=${stop}
          ></shadcn-input>`
        : nothing}
      <slot name="toolbar"></slot>
      ${hideable.length
        ? html`<shadcn-dropdown-menu class="columns" @dropdown-menu-open-change=${stop} @dropdown-menu-select=${stop}>
            <shadcn-dropdown-menu-trigger>
              <shadcn-button variant="outline" exportparts="button: columns-trigger" @button-click=${stop}
                >${this.columnsLabel}${chevronDownIcon()}</shadcn-button
              >
            </shadcn-dropdown-menu-trigger>
            <shadcn-dropdown-menu-content class="columns-content" align="end" exportparts="content: columns-menu">
              ${repeat(hideable, (column) => columnId(column), (column) => {
                const id = columnId(column);
                return html`<shadcn-dropdown-menu-checkbox-item
                  .checked=${live(!this.hiddenColumns.includes(id))}
                  @dropdown-menu-checked-change=${(event: Event) => this._toggleColumn(id, event)}
                  @select=${stop}
                  >${column.header}</shadcn-dropdown-menu-checkbox-item
                >`;
              })}
            </shadcn-dropdown-menu-content>
          </shadcn-dropdown-menu>`
        : nothing}
    </div>`;
  }

  private _renderHeader(columns: DataTableColumn<TData>[], rows: DataTableRow<TData>[]) {
    const chosen = new Set(this.selectedRowIds);
    const onPage = rows.filter(({ id }) => chosen.has(id)).length;
    const all = rows.length > 0 && onPage === rows.length;
    return html`<shadcn-table-row>
      ${this.selectable
        ? html`<shadcn-table-head class="fit"
            ><shadcn-checkbox
              aria-label=${this.selectAllLabel}
              .checked=${live(all)}
              .indeterminate=${live(onPage > 0 && !all)}
              ?disabled=${!rows.length}
              @input=${stop}
              @change=${(event: Event) => this._togglePage(event, rows)}
              @checkbox-change=${stop}
            ></shadcn-checkbox
          ></shadcn-table-head>`
        : nothing}
      ${repeat(
        columns,
        (column) => columnId(column),
        (column) => this._renderHead(column),
      )}
      ${this.rowActions
        ? html`<shadcn-table-head class="fit"><span class="sr-only">${this.actionsLabel}</span></shadcn-table-head>`
        : nothing}
    </shadcn-table-row>`;
  }

  private _renderHead(column: DataTableColumn<TData>) {
    const direction = this.sortKey === columnId(column) ? this.sortDirection : 'none';
    let content: unknown = column.header;
    if (column.headerContent) {
      content = this._headers.get(column);
      if (content === undefined) {
        content = keepable(column.headerContent());
        if (holdsNodes(content)) this._headers.set(column, content);
      }
    }
    const sorted = direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : null;
    const icon = sorted ? (direction === 'asc' ? arrowUpIcon() : arrowDownIcon()) : arrowUpDownIcon();
    return html`<shadcn-table-head class=${alignment(column)} aria-sort=${sorted ?? nothing}>
      ${column.sortable
        ? html`<shadcn-button variant="ghost" class="sort" @click=${() => this._toggleSort(columnId(column))}
            >${content}${icon}</shadcn-button
          >`
        : content}
    </shadcn-table-head>`;
  }

  private _renderRow({ row, id }: DataTableRow<TData>, columns: DataTableColumn<TData>[], selected: boolean) {
    return html`<shadcn-table-row ?selected=${selected}>
      ${this.selectable
        ? html`<shadcn-table-cell class="fit"
            ><shadcn-checkbox
              aria-label=${this.selectRowLabel}
              .checked=${live(selected)}
              @click=${(event: MouseEvent) => (this._shift = event.shiftKey)}
              @input=${stop}
              @change=${(event: Event) => this._toggleRow(event, id)}
              @checkbox-change=${stop}
            ></shadcn-checkbox
          ></shadcn-table-cell>`
        : nothing}
      ${repeat(
        columns,
        (column) => columnId(column),
        (column) => html`<shadcn-table-cell class=${alignment(column)}>${this._cell(row, column)}</shadcn-table-cell>`,
      )}
      ${this.rowActions ? this._renderActions(row, id) : nothing}
    </shadcn-table-row>`;
  }

  private _cell(row: TData, column: DataTableColumn<TData>): unknown {
    const value = valueOf(row, column);
    if (!column.cell) return String(value ?? '');
    let cells = this._cells.get(row);
    const kept = cells?.get(column);
    if (kept && Object.is(kept.value, value)) return kept.content;
    const content = keepable(column.cell(value, row));
    if (holdsNodes(content)) {
      if (!cells) this._cells.set(row, (cells = new Map()));
      cells.set(column, { value, content });
    }
    return content;
  }

  private _renderActions(row: TData, rowId: string) {
    const actions = typeof this.rowActions === 'function' ? this.rowActions(row) : (this.rowActions ?? []);
    return html`<shadcn-table-cell class="fit align-end">
      ${actions.length
        ? html`<shadcn-dropdown-menu @dropdown-menu-open-change=${stop} @dropdown-menu-select=${stop}>
            <shadcn-dropdown-menu-trigger>
              <shadcn-button variant="ghost" size="icon-xs" aria-label=${this.rowActionsLabel} @button-click=${stop}
                >${ellipsisIcon()}</shadcn-button
              >
            </shadcn-dropdown-menu-trigger>
            <shadcn-dropdown-menu-content class="columns-content" align="end">
              <shadcn-dropdown-menu-group>
                <shadcn-dropdown-menu-label>${this.actionsLabel}</shadcn-dropdown-menu-label>
                ${actions.map(
                  (action) => html`${action.separator
                      ? html`<shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>`
                      : nothing}<shadcn-dropdown-menu-item
                      variant=${action.variant ?? 'default'}
                      ?disabled=${action.disabled}
                      @dropdown-menu-select=${(event: Event) => this._act(event, action.id, rowId, row)}
                      @select=${stop}
                      >${action.label}</shadcn-dropdown-menu-item
                    >`,
                )}
              </shadcn-dropdown-menu-group>
            </shadcn-dropdown-menu-content>
          </shadcn-dropdown-menu>`
        : nothing}
    </shadcn-table-cell>`;
  }

  private _renderMessage(columns: number) {
    const span = Math.min(Math.max(columns, 1), widestSpan);
    const content = this.errorMessage
      ? html`<span class="error">${this.errorMessage}</span><slot name="error"></slot>`
      : this.loading
        ? html`<span class="waiting"><shadcn-spinner decorative></shadcn-spinner>${this.loadingLabel}</span>`
        : html`<slot name="empty">${this.emptyMessage}</slot>`;
    return html`<shadcn-table-row>
      <shadcn-table-cell class="message" colspan=${span}>${content}</shadcn-table-cell>
    </shadcn-table-row>`;
  }

  private _renderPagination(total: number, pageCount: number) {
    const chosen = new Set(this.selectedRowIds);
    // Of the rows that pass the filters. The page knows of no others with `manual`.
    const selected = this.manual ? chosen.size : this._matching.filter(({ id }) => chosen.has(id)).length;
    const options = this.pageSizeOptions.length
      ? [...new Set([...this.pageSizeOptions, this._size])].sort((a, b) => a - b)
      : [];
    return html`<div part="pagination" class="pagination">
      <span class="selection-summary"
        >${this.selectable ? fill(this.selectionLabel, { selected, total }) : nothing}</span
      >
      ${options.length
        ? html`<span class="page-size"
            ><span aria-hidden="true">${this.rowsPerPageLabel}</span>
            <shadcn-native-select
              size="sm"
              aria-label=${this.rowsPerPageLabel}
              .value=${live(String(this._size))}
              @input=${stop}
              @change=${this._handlePageSize}
              @select-change=${stop}
              >${options.map((size) => html`<option value=${size}>${size}</option>`)}</shadcn-native-select
            ></span
          >`
        : nothing}
      <span class="page-summary">${fill(this.pageLabel, { page: this.page, pageCount })}</span>
      ${this._renderStep('previous-button', this.previousLabel, this.page <= 1 || this.loading, this.page - 1)}
      ${this._renderStep('next-button', this.nextLabel, this.page >= pageCount || this.loading, this.page + 1)}
    </div>`;
  }

  private _renderStep(part: string, label: string, off: boolean, page: number) {
    // A disabled button drops focus, so one that has it is only marked as disabled.
    const button = this.renderRoot?.querySelector(`.${part}`);
    const focused = Boolean(button) && button === this.shadowRoot?.activeElement;
    return html`<shadcn-button
      class=${part}
      variant="outline"
      size="sm"
      exportparts="button: ${part}"
      ?disabled=${off && !focused}
      aria-disabled=${off ? 'true' : nothing}
      @button-click=${stop}
      @click=${() => !off && this._goTo(page, this._size)}
      @focusout=${() => this.requestUpdate()}
      >${label}</shadcn-button
    >`;
  }

  private _ask<TDetail>(name: string, detail: TDetail): boolean {
    return this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
  }

  private _toggleSort(key: string): void {
    const direction: DataTableSortDirection =
      this.sortKey !== key || this.sortDirection === 'none' ? 'asc' : this.sortDirection === 'asc' ? 'desc' : 'none';
    const sort = { key: direction === 'none' ? '' : key, direction };
    const query = { ...this.query, sort, page: 1 };
    if (!this._ask<DataTableSortChangeDetail>('data-table-sort-change', { ...sort, query })) return;
    this.sortKey = sort.key;
    this.sortDirection = direction;
    this.page = 1;
  }

  private _handleFilter(event: Event): void {
    event.stopPropagation();
    const input = event.currentTarget as Input;
    const filter = input.value;
    const query = { ...this.query, filter, page: 1 };
    const detail = { filter, column: this.filterColumn, query };
    if (!this._ask<DataTableFilterChangeDetail>('data-table-filter-change', detail)) {
      input.value = this.filter;
      return;
    }
    this.filter = filter;
    this.page = 1;
  }

  private _goTo(page: number, pageSize: number): boolean {
    const pageCount = this._pagesOf(this.manual ? this.rowCount : this._matching.length, pageSize);
    const query = { ...this.query, page, pageSize };
    const detail = { page, pageSize, pageCount, query };
    if (!this._ask<DataTablePageChangeDetail>('data-table-page-change', detail)) return false;
    this.page = page;
    this.pageSize = pageSize;
    return true;
  }

  private _handlePageSize(event: Event): void {
    const select = event.currentTarget as NativeSelect;
    if (!this._goTo(1, Number(select.value))) this.requestUpdate();
  }

  private _toggleColumn(id: string, event: Event): void {
    event.stopPropagation();
    const hiddenColumns = this.hiddenColumns.includes(id)
      ? this.hiddenColumns.filter((each) => each !== id)
      : [...this.hiddenColumns, id];
    const detail = { hiddenColumns: [...hiddenColumns] };
    if (this._ask<DataTableColumnVisibilityChangeDetail>('data-table-column-visibility-change', detail)) {
      this.hiddenColumns = hiddenColumns;
    } else {
      event.preventDefault();
    }
  }

  private _choose(ids: string[], checked: boolean): void {
    const chosen = new Set(this.selectedRowIds);
    for (const id of ids) {
      if (checked) chosen.add(id);
      else chosen.delete(id);
    }
    const selectedRowIds = [...chosen];
    const detail = { selectedRowIds: [...selectedRowIds], selectedRows: this._rowsWith(selectedRowIds) };
    if (this._ask<DataTableSelectionChangeDetail<TData>>('data-table-selection-change', detail)) {
      this.selectedRowIds = selectedRowIds;
    } else {
      // The boxes have already changed; drawing puts them back.
      this.requestUpdate();
    }
  }

  private _togglePage(event: Event, rows: DataTableRow<TData>[]): void {
    this._choose(
      rows.map(({ id }) => id),
      (event.currentTarget as Checkbox).checked,
    );
  }

  private _toggleRow(event: Event, id: string): void {
    const { checked } = event.currentTarget as Checkbox;
    let ids = [id];
    if (this._shift && this._anchor !== undefined) {
      const all = this._matching.map((entry) => entry.id);
      const from = all.indexOf(this._anchor);
      const to = all.indexOf(id);
      if (from >= 0 && to >= 0) ids = all.slice(Math.min(from, to), Math.max(from, to) + 1);
    }
    this._shift = false;
    this._anchor = id;
    this._choose(ids, checked);
  }

  private _act(event: Event, action: string, rowId: string, row: TData): void {
    event.stopPropagation();
    if (!this._ask<DataTableRowActionDetail<TData>>('data-table-row-action', { action, rowId, row })) {
      event.preventDefault();
    }
  }
}

function alignment<TData extends object>({ align }: DataTableColumn<TData>): string {
  if (align === 'center') return 'align-center';
  return align === 'end' || align === 'right' ? 'align-end' : 'align-start';
}

/** A fragment empties when it is put in the page, so what is in it is kept instead. */
const keepable = (content: unknown): unknown =>
  content instanceof DocumentFragment ? [...content.childNodes] : content;

const holdsNodes = (content: unknown): boolean =>
  content instanceof Node || (Array.isArray(content) && content.some((each) => each instanceof Node));

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-data-table': DataTable;
  }
}
