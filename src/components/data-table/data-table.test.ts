import { html } from 'lit';
import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import './index.js';
import type { DataTable, DataTableColumn } from './index.js';
import '../switch/switch.js';

interface Payment {
  id?: string;
  status: string;
  email: string;
  amount: number;
}

const columns: DataTableColumn<Payment>[] = [
  { accessorKey: 'status', header: 'Status' },
  { accessorKey: 'email', header: 'Email', sortable: true, hideable: false },
  { accessorKey: 'amount', header: 'Amount', sortable: true, align: 'end', cell: (value) => `$${Number(value).toFixed(2)}` },
];

const payments = (): Payment[] => [
  { id: 'a', status: 'success', email: 'ken@example.com', amount: 316 },
  { id: 'b', status: 'success', email: 'abe@example.com', amount: 242 },
  { id: 'c', status: 'processing', email: 'monserrat@example.com', amount: 837 },
  { id: 'd', status: 'success', email: 'silas@example.com', amount: 874 },
  { id: 'e', status: 'failed', email: 'carmella@example.com', amount: 721 },
  { id: 'f', status: 'processing', email: 'marc@example.com', amount: 428 },
];

async function make(props: Partial<DataTable<Payment>> = {}, attributes = 'aria-label="Payments"') {
  const page = await mount(`<div style="width: 700px"><shadcn-data-table ${attributes}></shadcn-data-table></div>`);
  const table = get(page, 'shadcn-data-table') as unknown as DataTable<Payment>;
  Object.assign(table, { columns, data: payments(), ...props });
  await settle();
  return { page, table };
}

const inside = <T extends Element = HTMLElement>(table: Element, selector: string) =>
  [...table.shadowRoot!.querySelectorAll<T>(selector)];
const one = <T extends Element = HTMLElement>(table: Element, selector: string) => get<T>(table.shadowRoot!, selector);
const bodyRows = (table: Element) => inside(table, 'shadcn-table-body shadcn-table-row');
const cellsText = (row: Element) =>
  [...row.querySelectorAll('shadcn-table-cell:not(.fit)')].map((cell) => cell.textContent!.trim());
const column = (table: Element, index: number) => bodyRows(table).map((row) => cellsText(row)[index]);
const heads = (table: Element) => inside(table, 'shadcn-table-head');
const sortButton = (table: Element, name: string) =>
  inside(table, 'shadcn-table-head shadcn-button').find((button) => button.textContent!.includes(name))!;
const button = (table: Element, label: string) =>
  inside(table, '.pagination shadcn-button').find((each) => each.textContent!.trim() === label)!;
const filter = (table: Element) => one(table, '.filter');
const boxes = (table: Element) => inside<HTMLElement & { checked: boolean; indeterminate: boolean }>(table, 'shadcn-checkbox');
const text = (table: Element, selector: string) => one(table, selector).textContent!.replace(/\s+/g, ' ').trim();

async function type(table: Element, value: string) {
  await userEvent.fill(filter(table).shadowRoot!.querySelector('input')!, value);
  await settle();
}

/** Every event of these names that reaches the page. */
function heard(page: Element, ...names: string[]) {
  const events: CustomEvent[] = [];
  for (const name of names) page.addEventListener(name, (event) => events.push(event as CustomEvent));
  return events;
}

describe('shadcn-data-table', () => {
  test('is a named table with column headers, rows and cells', async () => {
    const { page } = await make();

    expect(await accessibleNames(page, 'table')).toEqual(['Payments']);
    expect(await accessibleNames(page, 'columnheader')).toEqual(['Status', 'Email', 'Amount']);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'row')).toHaveLength(7);
    expect(JSON.stringify(await axeViolations(page))).toBe('[]');
  });

  test('takes its name from aria-labelledby', async () => {
    const page = await mount('<h2 id="title">Recent payments</h2><shadcn-data-table aria-labelledby="title"></shadcn-data-table>');
    Object.assign(get(page, 'shadcn-data-table'), { columns, data: payments() });
    await settle();

    expect(await accessibleNames(page, 'table')).toEqual(['Recent payments']);
  });

  test('shows a custom cell, and aligns it with its header', async () => {
    const { table } = await make();

    expect(column(table, 2)[0]).toBe('$316.00');
    const cell = inside(table, 'shadcn-table-body shadcn-table-cell')[2];
    expect(getComputedStyle(cell).textAlign).toBe('end');
    expect(getComputedStyle(heads(table)[2]).textAlign).toBe('end');
  });

  test('works out a value with accessorFn, and sorts and filters by it', async () => {
    const { table } = await make({
      columns: [{ id: 'domain', header: 'Name', sortable: true, accessorFn: (row) => row.email.split('@')[0] }],
    });

    await click(sortButton(table, 'Name'));
    expect(column(table, 0)).toEqual(['abe', 'carmella', 'ken', 'marc', 'monserrat', 'silas']);
    await type(table, 'mar');
    expect(column(table, 0)).toEqual(['marc']);
  });

  test('a string from the data is text, never markup', async () => {
    const { table } = await make({
      data: [{ id: 'x', status: '<b>bold</b>', email: '<img src=x>', amount: 1 }],
      columns: [columns[0], { accessorKey: 'email', header: '<i>Email</i>', cell: (value) => String(value) }],
    });

    expect(column(table, 0)).toEqual(['<b>bold</b>']);
    expect(column(table, 1)).toEqual(['<img src=x>']);
    expect(inside(table, 'b, i, img')).toEqual([]);
  });

  test('cells and headers hold elements and templates, and keep them as rows move', async () => {
    const made = vi.fn();
    const { page, table } = await make({
      columns: [
        { accessorKey: 'email', header: 'Email', sortable: true, headerContent: () => html`<em>Address</em>` },
        {
          accessorKey: 'status',
          header: 'Active',
          cell: (_, row) => {
            made();
            const toggle = document.createElement('shadcn-switch');
            toggle.setAttribute('aria-label', `Active ${row.email}`);
            return toggle;
          },
        },
      ],
    });
    const changes = heard(page, 'input');
    const first = () => bodyRows(table).find((row) => row.textContent!.includes('ken@'))!.querySelector('shadcn-switch')!;
    const toggle = first();
    await click(toggle);
    expect(toggle.checked).toBe(true);
    expect(changes).toHaveLength(1);

    await click(sortButton(table, 'Address'));

    expect(first()).toBe(toggle);
    expect(toggle.checked).toBe(true);
    expect(made).toHaveBeenCalledTimes(6);
  });

  test('sorts from the header button: up, down, then as given, with aria-sort on that header only', async () => {
    const { page, table } = await make();
    const events = heard(page, 'data-table-sort-change');
    const sorted = () => heads(table).map((head) => head.getAttribute('aria-sort'));

    await click(sortButton(table, 'Amount'));
    expect(column(table, 2)).toEqual(['$242.00', '$316.00', '$428.00', '$721.00', '$837.00', '$874.00']);
    expect(sorted()).toEqual([null, null, 'ascending']);

    await press('{Enter}');
    expect(column(table, 2)[0]).toBe('$874.00');
    expect(sorted()).toEqual([null, null, 'descending']);

    await press(' ');
    expect(column(table, 2)[0]).toBe('$316.00');
    expect(sorted()).toEqual([null, null, null]);
    expect(events.map((event) => [event.detail.key, event.detail.direction])).toEqual([
      ['amount', 'asc'],
      ['amount', 'desc'],
      ['', 'none'],
    ]);
  });

  test('sorts dates by time and empty values first', async () => {
    const { table } = await make({
      columns: [{ accessorKey: 'status', header: 'When', sortable: true, cell: (value) => (value as Date | null)?.getFullYear() ?? '-' }],
      data: [
        { status: new Date(2025, 0, 1), email: '', amount: 0 },
        { status: new Date(2023, 5, 1), email: '', amount: 0 },
        { status: null, email: '', amount: 0 },
      ] as unknown as Payment[],
    });

    await click(sortButton(table, 'When'));

    expect(column(table, 0)).toEqual(['-', '2023', '2025']);
  });

  test('filters over all columns as the user types, and goes back to page 1', async () => {
    const { page, table } = await make({ pageSize: 2, page: 2 });
    const events = heard(page, 'data-table-filter-change', 'input', 'input-change');

    await type(table, 'PROC');

    expect(column(table, 1)).toEqual(['monserrat@example.com', 'marc@example.com']);
    expect(table.page).toBe(1);
    expect(events.map((event) => event.type)).toEqual(['data-table-filter-change']);
    expect(events[0].detail).toMatchObject({ filter: 'PROC', column: '' });
  });

  test('filter-column looks in one column, and columnFilters narrow by others', async () => {
    const { table } = await make({ filterColumn: 'email' });
    await type(table, 's');
    expect(column(table, 1)).toEqual(['monserrat@example.com', 'silas@example.com']);

    table.columnFilters = { status: 'proc' };
    await settle();
    expect(column(table, 1)).toEqual(['monserrat@example.com']);
  });

  test('announces the number of results after a filter, not on load', async () => {
    const { table } = await make();
    const status = one(table, '[role="status"]');
    expect(status.textContent!.trim()).toBe('');

    await type(table, 'proc');
    expect(status.textContent!.trim()).toBe('2 results');
    await type(table, 'marc');
    expect(status.textContent!.trim()).toBe('1 result');
  });

  test('pages, and keeps focus on a button that reaches the end', async () => {
    const { page, table } = await make({ pageSize: 4 });
    const events = heard(page, 'data-table-page-change', 'button-click');
    expect(text(table, '.page-summary')).toBe('Page 1 of 2');
    expect(await accessibleNames(page, 'button')).toContain('Next');
    expect(button(table, 'Previous').hasAttribute('disabled')).toBe(true);

    await click(button(table, 'Next'));

    expect(text(table, '.page-summary')).toBe('Page 2 of 2');
    expect(column(table, 1)).toEqual(['carmella@example.com', 'marc@example.com']);
    expect(events.map((event) => event.type)).toEqual(['data-table-page-change']);
    expect(events[0].detail).toMatchObject({ page: 2, pageSize: 4, pageCount: 2 });
    expect(deepActiveElement()!.getAttribute('aria-disabled')).toBe('true');
    await press('{Enter}');
    expect(table.page).toBe(2);
    expect(events).toHaveLength(1);
  });

  test('scripts page without events', async () => {
    const { page, table } = await make({ pageSize: 4 });
    const events = heard(page, 'data-table-page-change');

    table.nextPage();
    await settle();
    expect(table.page).toBe(2);
    table.previousPage();
    table.previousPage();
    await settle();
    expect(table.page).toBe(1);
    expect(events).toEqual([]);
  });

  test('offers page sizes when told to', async () => {
    const { page, table } = await make({ pageSize: 2 }, 'aria-label="Payments" page-size-options="2,4"');
    const events = heard(page, 'data-table-page-change', 'select-change', 'input');
    const select = one<HTMLElement & { value: string }>(table, 'shadcn-native-select');
    expect(select.value).toBe('2');
    expect(await accessibleNames(page, 'combobox')).toEqual(['Rows per page']);

    await userEvent.selectOptions(get(select.shadowRoot!, 'select'), '4');
    await settle();

    expect(table.pageSize).toBe(4);
    expect(bodyRows(table)).toHaveLength(4);
    expect(events.map((event) => event.type)).toEqual(['data-table-page-change']);
  });

  test('chooses rows, and the header box shows none, some or all of the page', async () => {
    const { page, table } = await make({ selectable: true, pageSize: 3 });
    const events = heard(page, 'data-table-selection-change', 'checkbox-change', 'input');
    const all = () => boxes(table)[0];
    const state = () => [all().checked, all().indeterminate];
    expect(state()).toEqual([false, false]);

    await click(boxes(table)[1]);
    expect(state()).toEqual([false, true]);
    expect(table.selectedRowIds).toEqual(['a']);
    expect(bodyRows(table)[0].getAttribute('data-state')).toBe('selected');
    expect(text(table, '.selection-summary')).toBe('1 of 6 row(s) selected.');

    await click(all());
    expect(state()).toEqual([true, false]);
    expect(table.selectedRowIds).toEqual(['a', 'b', 'c']);

    await click(all());
    expect(state()).toEqual([false, false]);
    expect(table.selectedRowIds).toEqual([]);
    expect(events.map((event) => event.type)).toEqual(Array(3).fill('data-table-selection-change'));
    expect(events[1].detail.selectedRows.map((row: Payment) => row.id)).toEqual(['a', 'b', 'c']);
  });

  test('shift chooses the rows in between', async () => {
    const { table } = await make({ selectable: true });

    await click(boxes(table)[1]);
    await userEvent.keyboard('{Shift>}');
    await userEvent.click(boxes(table)[4]);
    await userEvent.keyboard('{/Shift}');
    await settle();

    expect(table.selectedRowIds).toEqual(['a', 'b', 'c', 'd']);
  });

  test('choices survive sorting, filtering and new data', async () => {
    const { table } = await make({ selectable: true });
    await click(boxes(table)[1]);

    await click(sortButton(table, 'Email'));
    await type(table, 'ken');
    expect(boxes(table)[1].checked).toBe(true);
    table.data = payments().reverse();
    await settle();

    expect(table.selectedRowIds).toEqual(['a']);
    expect(boxes(table)[1].checked).toBe(true);
    expect(text(table, '.selection-summary')).toBe('1 of 1 row(s) selected.');
  });

  test('rows with no key keep their choice while they are the same objects', async () => {
    const data = payments().map(({ id: _id, ...row }) => row);
    const { table } = await make({ selectable: true, data });
    await click(boxes(table)[1]);

    table.data = [...data].reverse();
    await settle();
    expect(boxes(table).map((box) => box.checked)).toEqual([false, false, false, false, false, false, true]);

    table.data = payments().map(({ id: _id, ...row }) => row);
    await settle();
    expect(boxes(table).slice(1).some((box) => box.checked)).toBe(false);
  });

  test('hides columns from the menu, and lists only the ones that can be hidden', async () => {
    const { page, table } = await make();
    const events = heard(page, 'data-table-column-visibility-change', 'dropdown-menu-checked-change', 'dropdown-menu-open-change', 'dropdown-menu-select', 'select', 'button-click');

    await click(one(table, '.columns shadcn-button'));
    expect(await accessibleNames(page, 'menuitemcheckbox')).toEqual(['Status', 'Amount']);
    await click(inside(table, 'shadcn-dropdown-menu-checkbox-item')[0]);

    expect(table.hiddenColumns).toEqual(['status']);
    await press('{Escape}');
    expect(await accessibleNames(page, 'columnheader')).toEqual(['Email', 'Amount']);
    expect(events.map((event) => event.type)).toEqual(['data-table-column-visibility-change']);
    expect(events[0].detail).toEqual({ hiddenColumns: ['status'] });
  });

  test('a row menu tells the page which action was chosen for which row', async () => {
    const { page, table } = await make({
      rowActions: (row) => [
        { id: 'copy', label: 'Copy ID' },
        { id: 'refund', label: 'Refund', variant: 'destructive', separator: true, disabled: row.status === 'failed' },
      ],
    });
    const events = heard(page, 'data-table-row-action', 'dropdown-menu-select', 'select');
    expect(await accessibleNames(page, 'columnheader')).toEqual(['Status', 'Email', 'Amount', 'Actions']);

    const trigger = inside(table, 'shadcn-table-body shadcn-dropdown-menu shadcn-button')[1];
    trigger.focus();
    await press('{Enter}');
    expect(await accessibleNames(page, 'menuitem')).toEqual(['Copy ID', 'Refund']);
    await press('{Enter}');

    expect(events).toHaveLength(1);
    expect(events[0].detail).toMatchObject({ action: 'copy', rowId: 'b' });
    expect(events[0].detail.row.email).toBe('abe@example.com');
    await vi.waitFor(() => expect(deepActiveElement()!.getRootNode()).toBe(trigger.shadowRoot));
  });

  test.each([
    ['sort', 'data-table-sort-change'],
    ['filter', 'data-table-filter-change'],
    ['page', 'data-table-page-change'],
    ['selection', 'data-table-selection-change'],
    ['columns', 'data-table-column-visibility-change'],
  ])('%s: preventDefault() leaves the table as it was', async (what, name) => {
    const { page, table } = await make({ selectable: true, pageSize: 4 });
    const before = () => [column(table, 1), column(table, 2), boxes(table).map((box) => box.checked), heads(table).length];
    const was = before();
    page.addEventListener(name, (event) => event.preventDefault());

    if (what === 'sort') await click(sortButton(table, 'Email'));
    if (what === 'filter') await type(table, 'ken');
    if (what === 'page') await click(button(table, 'Next'));
    if (what === 'selection') {
      await click(boxes(table)[1]);
      await click(boxes(table)[0]);
    }
    if (what === 'columns') {
      await click(one(table, '.columns shadcn-button'));
      await click(inside(table, 'shadcn-dropdown-menu-checkbox-item')[0]);
      await press('{Escape}');
    }

    expect(before()).toEqual(was);
    expect([table.sortKey, table.filter, table.page, table.selectedRowIds, table.hiddenColumns]).toEqual(['', '', 1, [], []]);
    if (what === 'filter') expect((filter(table) as HTMLElement & { value: string }).value).toBe('');
  });

  test('manual: shows the rows it is given, and asks the page for others', async () => {
    const all = payments();
    const { page, table } = await make({ manual: true, data: all.slice(0, 2), rowCount: 6, pageSize: 2 });
    const queries: unknown[] = [];
    for (const name of ['data-table-sort-change', 'data-table-filter-change', 'data-table-page-change']) {
      page.addEventListener(name, (event) => queries.push((event as CustomEvent).detail.query));
    }
    expect(text(table, '.page-summary')).toBe('Page 1 of 3');

    await click(button(table, 'Next'));
    expect(table.page).toBe(2);
    expect(column(table, 1)).toEqual(['ken@example.com', 'abe@example.com']);
    await click(sortButton(table, 'Amount'));
    expect(table.page).toBe(1);
    await type(table, 'zzz');
    expect(column(table, 1)).toEqual(['ken@example.com', 'abe@example.com']);

    const sort = { key: 'amount', direction: 'asc' };
    expect(queries).toEqual([
      { sort: { key: '', direction: 'none' }, filter: '', filterColumn: '', columnFilters: {}, page: 2, pageSize: 2 },
      { sort, filter: '', filterColumn: '', columnFilters: {}, page: 1, pageSize: 2 },
      { sort, filter: 'zzz', filterColumn: '', columnFilters: {}, page: 1, pageSize: 2 },
    ]);
    expect(table.query).toEqual(queries[2]);

    Object.assign(table, { data: [], rowCount: 0 });
    await settle();
    expect(text(table, 'shadcn-table-body')).toBe('No results.');
    expect(one(table, '[role="status"]').textContent!.trim()).toBe('0 results');
  });

  test('manual: typing keeps its focus while the page loads', async () => {
    const { page, table } = await make({ manual: true, rowCount: 6 });
    page.addEventListener('data-table-filter-change', () => (table.loading = true));

    await click(filter(table));
    await press('ab');

    expect(table.filter).toBe('ab');
    expect(deepActiveElement()!.getRootNode()).toBe(filter(table).shadowRoot);
  });

  test('shows that it is empty, loading or failed', async () => {
    const { page, table } = await make({ data: [], selectable: true });
    const body = () => text(table, 'shadcn-table-body');
    const cell = () => one(table, 'shadcn-table-body shadcn-table-cell');
    const wide = () => one(table, 'shadcn-table').getBoundingClientRect().width;
    expect(body()).toBe('No results.');
    expect(cell().getBoundingClientRect().width).toBeCloseTo(wide(), 0);
    expect(cell().getBoundingClientRect().height).toBeGreaterThanOrEqual(96);
    expect(boxes(table)[0].hasAttribute('disabled')).toBe(true);

    table.loading = true;
    await settle();
    expect(body()).toBe('Loading...');
    expect(one(table, 'shadcn-table-body').getAttribute('aria-busy')).toBe('true');
    expect(one(table, '[role="status"]').textContent!.trim()).toBe('Loading...');
    expect(button(table, 'Next').getAttribute('aria-disabled')).toBe('true');

    table.loading = false;
    table.errorMessage = 'Could not load payments.';
    table.insertAdjacentHTML('beforeend', '<button slot="error">Try again</button>');
    await settle();
    expect(body()).toBe('Could not load payments.');
    expect(one(table, '[role="status"]').textContent!.trim()).toBe('Could not load payments.');
    expect(await accessibleNames(page, 'button')).toContain('Try again');
    expect(JSON.stringify(await axeViolations(page))).toBe('[]');
  });

  test('takes another empty state from the page', async () => {
    const { table } = await make({ data: [] });

    table.insertAdjacentHTML('beforeend', '<strong slot="empty">Nothing yet</strong>');
    await settle();

    expect(table.querySelector('strong')!.getBoundingClientRect().height).toBeGreaterThan(0);
  });

  test('reset() and the properties change it without events', async () => {
    const { page, table } = await make({ selectable: true, pageSize: 2 });
    const events = heard(page, 'data-table-sort-change', 'data-table-filter-change', 'data-table-page-change', 'data-table-selection-change', 'data-table-column-visibility-change');

    Object.assign(table, { sortKey: 'email', sortDirection: 'desc', filter: 'a', columnFilters: { status: 's' }, page: 2, selectedRowIds: ['b'], hiddenColumns: ['status'] });
    await settle();
    table.reset();
    await settle();

    expect(column(table, 1)).toEqual(['ken@example.com', 'abe@example.com']);
    expect(table.query).toEqual({ sort: { key: '', direction: 'none' }, filter: '', filterColumn: '', columnFilters: {}, page: 1, pageSize: 2 });
    expect([table.selectedRowIds, table.hiddenColumns]).toEqual([[], []]);
    expect(events).toEqual([]);
  });

  test('right to left, starts at the right', async () => {
    const { table } = await make({}, 'dir="rtl" aria-label="Payments"');
    const [status, , amount] = heads(table).map((head) => head.getBoundingClientRect());

    expect(status.left).toBeGreaterThan(amount.left);
  });

  test('a wide table scrolls inside its border, and not the page', async () => {
    const { page, table } = await make();
    get<HTMLElement>(page, 'div').style.width = '240px';
    const container = () => one(table, 'shadcn-table').shadowRoot!.querySelector<HTMLElement>('.container')!;

    await vi.waitFor(() => expect(container().getAttribute('role')).toBe('region'));
    expect(table.getBoundingClientRect().width).toBeCloseTo(240, 0);
    expect(container().scrollWidth).toBeGreaterThan(container().clientWidth);
    expect(await accessibleNames(page, 'region')).toEqual(['Payments']);
  });

  test('a wide table does not widen the grid it is in', async () => {
    const { page, table } = await make();
    get<HTMLElement>(page, 'div').style.cssText = 'display: grid; width: 240px';

    expect(table.getBoundingClientRect().width).toBe(240);
  });

  test('sorts and filters 1,000 rows without a visible delay', async () => {
    const data = Array.from({ length: 1000 }, (_, index) => ({
      id: String(index),
      status: ['success', 'processing', 'failed'][index % 3],
      email: `person${(index * 7919) % 1000}@example.com`,
      amount: (index * 104729) % 9973,
    }));
    const { table } = await make({ data, selectable: true });
    const time = async (change: () => void) => {
      const start = performance.now();
      change();
      await table.updateComplete;
      table.getBoundingClientRect();
      return performance.now() - start;
    };

    const times = {
      sortByText: await time(() => Object.assign(table, { sortKey: 'email', sortDirection: 'asc' })),
      sortByNumber: await time(() => Object.assign(table, { sortKey: 'amount', sortDirection: 'desc' })),
      filter: await time(() => (table.filter = 'person9')),
      clear: await time(() => (table.filter = '')),
    };

    expect(column(table, 2)[0]).toBe(`$${Math.max(...data.map((row) => row.amount)).toFixed(2)}`);
    console.log('1,000 rows, ms:', Object.fromEntries(Object.entries(times).map(([name, ms]) => [name, Math.round(ms)])));
    // Far above what it takes, so that a busy machine does not fail it.
    for (const ms of Object.values(times)) expect(ms).toBeLessThan(500);
  });
});
