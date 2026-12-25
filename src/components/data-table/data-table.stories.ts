import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import type { DataTable, DataTableColumn, DataTableRowAction } from './data-table.js';
import './data-table.js';

interface Payment {
  id: string;
  status: string;
  email: string;
  amount: number;
}

const columns: DataTableColumn<Payment>[] = [
  { accessorKey: 'status', header: 'Status' },
  { accessorKey: 'email', header: 'Email', sortable: true, hideable: false },
  { accessorKey: 'amount', header: 'Amount', sortable: true, align: 'end', cell: (value) => `$${Number(value).toFixed(2)}` },
];

const data: Payment[] = [
  { id: 'm5gr84i9', status: 'success', email: 'ken99@example.com', amount: 316 },
  { id: '3u1reuv4', status: 'success', email: 'abe45@example.com', amount: 242 },
  { id: 'derv1ws0', status: 'processing', email: 'monserrat44@example.com', amount: 837 },
  { id: '5kma53ae', status: 'success', email: 'silas22@example.com', amount: 874 },
  { id: 'bhqecj4p', status: 'failed', email: 'carmella@example.com', amount: 721 },
  { id: '2h13fe8r', status: 'processing', email: 'marc@example.com', amount: 428 },
];

const rowActions: DataTableRowAction[] = [
  { id: 'copy', label: 'Copy payment ID' },
  { id: 'payment', label: 'View payment details', separator: true },
];

const meta = {
  title: 'Components/Data Table',
  component: 'shadcn-data-table',
  tags: ['autodocs'],
  argTypes: {
    pageSize: { control: { type: 'number', min: 1 }, description: 'Rows on a page.' },
    selectable: { control: 'boolean', description: 'Whether rows can be chosen.' },
    loading: { control: 'boolean', description: 'Shows the loading state.' },
    errorMessage: { control: 'text', description: 'Shown in place of the rows.' },
    filterPlaceholder: { control: 'text', description: 'Placeholder of the filter.' },
    emptyMessage: { control: 'text', description: 'Shown when there are no rows.' },
  },
  args: { pageSize: 5, selectable: true, loading: false, errorMessage: '', filterPlaceholder: 'Filter rows...', emptyMessage: 'No results.' },
  render: (args) => html`<shadcn-data-table
    aria-label="Payments"
    .columns=${columns}
    .data=${data}
    .pageSize=${args.pageSize}
    .selectable=${args.selectable}
    .loading=${args.loading}
    .errorMessage=${args.errorMessage}
    .filterPlaceholder=${args.filterPlaceholder}
    .emptyMessage=${args.emptyMessage}
  ></shadcn-data-table>`,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Loading: Story = { args: { loading: true } };
export const Failed: Story = { args: { errorMessage: 'Could not load payments.' } };
export const Empty: Story = {
  render: () => html`<shadcn-data-table aria-label="Payments" .columns=${columns} empty-message="No payments found."></shadcn-data-table>`,
};
export const WithoutSelection: Story = { args: { selectable: false } };
export const RowActionsAndPageSizes: Story = {
  render: () => html`<shadcn-data-table
    aria-label="Payments"
    page-size="2"
    page-size-options="2,5,10"
    .columns=${columns}
    .data=${data}
    .rowActions=${rowActions}
  ></shadcn-data-table>`,
};

/** A page that does the work a server would: it gets the query and gives back one page. */
export const ServerSide: Story = {
  render: () => {
    const load = (table: DataTable<Payment>, { sort, filter, page, pageSize } = table.query) => {
      const found = data.filter((row) => row.email.includes(filter));
      if (sort.direction !== 'none') {
        const key = sort.key as keyof Payment;
        found.sort((a, b) => String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true }));
        if (sort.direction === 'desc') found.reverse();
      }
      table.data = found.slice((page - 1) * pageSize, page * pageSize);
      table.rowCount = found.length;
    };
    const ask = (event: CustomEvent) => load(event.currentTarget as DataTable<Payment>, event.detail.query);
    return html`<shadcn-data-table
      aria-label="Payments"
      manual
      page-size="3"
      .columns=${columns}
      .data=${data.slice(0, 3)}
      .rowCount=${data.length}
      @data-table-sort-change=${ask}
      @data-table-filter-change=${ask}
      @data-table-page-change=${ask}
    ></shadcn-data-table>`;
  },
};
