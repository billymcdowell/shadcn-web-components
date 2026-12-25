/*
 * What the data table does to its rows, apart from drawing them.
 */

export type DataTableSortDirection = 'asc' | 'desc' | 'none';

/** A column. `accessorKey`, `accessorFn` and `id` are what set it apart from the others. */
export interface DataTableColumn<TData extends object = Record<string, unknown>> {
  /** Name of the column in `sortKey`, `hiddenColumns` and `columnFilters`. The `accessorKey` when left out. */
  id?: string;
  /** The property of a row that the column shows. */
  accessorKey?: keyof TData & string;
  /** Works out the value from a row, in place of `accessorKey`. Give such a column an `id`. */
  accessorFn?: (row: TData) => unknown;
  /** The name of the column, shown in its header and in the menu of columns. */
  header: string;
  /** What to show in the header in place of the text: an element, or a Lit template. */
  headerContent?: () => unknown;
  sortable?: boolean;
  filterable?: boolean;
  hideable?: boolean;
  /** `left` and `right` are old names for `start` and `end`. */
  align?: DataTableColumnAlign;
  /** What to show for a value: text, an element, or a Lit template. A string is always text. */
  cell?: (value: unknown, row: TData) => unknown;
}

export type DataTableColumnAlign = 'start' | 'center' | 'end' | 'left' | 'right';

export interface DataTableRow<TData> {
  row: TData;
  id: string;
}

export interface DataTableSort {
  key: string;
  direction: DataTableSortDirection;
}

export function columnId<TData extends object>(column: DataTableColumn<TData>): string {
  return column.id ?? column.accessorKey ?? column.header;
}

export function valueOf<TData extends object>(row: TData, column: DataTableColumn<TData>): unknown {
  if (column.accessorFn) return column.accessorFn(row);
  return column.accessorKey === undefined ? undefined : Reflect.get(row, column.accessorKey);
}

export function findColumn<TData extends object>(
  columns: DataTableColumn<TData>[],
  key: string,
): DataTableColumn<TData> | undefined {
  return (
    columns.find((column) => columnId(column) === key) ?? columns.find((column) => column.accessorKey === key)
  );
}

const lower = (value: unknown): string => String(value ?? '').toLocaleLowerCase();

/** The rows that contain `filter` in one of the columns it looks in, and match every column filter. */
export function filterRows<TData extends object>(
  rows: DataTableRow<TData>[],
  columns: DataTableColumn<TData>[],
  filter: string,
  filterColumn: string,
  columnFilters: Record<string, string>,
): DataTableRow<TData>[] {
  const query = lower(filter.trim());
  if (query) {
    const only = filterColumn ? findColumn(columns, filterColumn) : undefined;
    const searched = (filterColumn ? (only ? [only] : []) : columns).filter((column) => column.filterable !== false);
    rows = rows.filter(({ row }) => searched.some((column) => lower(valueOf(row, column)).includes(query)));
  }
  for (const [key, text] of Object.entries(columnFilters)) {
    const column = findColumn(columns, key);
    const wanted = lower(text?.trim());
    if (column && wanted) rows = rows.filter(({ row }) => lower(valueOf(row, column)).includes(wanted));
  }
  return rows;
}

// One collator: `localeCompare` with options makes a new one each time it is called.
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Empty values first, numbers and dates by size, the rest as text with its numbers in order. */
export function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : -1;
  if (b === null || b === undefined) return 1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

/** A sorted copy. Rows that compare as equal keep the order they came in. */
export function sortRows<TData extends object>(
  rows: DataTableRow<TData>[],
  columns: DataTableColumn<TData>[],
  { key, direction }: DataTableSort,
): DataTableRow<TData>[] {
  const column = key && direction !== 'none' ? findColumn(columns, key) : undefined;
  if (!column) return rows;
  const sign = direction === 'asc' ? 1 : -1;
  return rows
    .map((entry) => ({ entry, value: valueOf(entry.row, column) }))
    .sort((a, b) => compareValues(a.value, b.value) * sign)
    .map(({ entry }) => entry);
}
