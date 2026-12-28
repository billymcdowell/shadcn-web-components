import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './table.js';

export default { title: 'Components/Table', component: 'shadcn-table', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

const invoices = [
  ['INV001', 'Paid', '$250.00'],
  ['INV002', 'Pending', '$150.00'],
  ['INV003', 'Unpaid', '$350.00'],
];

const table = (width: string) => html`
  <div style="width: ${width}">
    <shadcn-table>
      <shadcn-table-caption>A list of recent invoices.</shadcn-table-caption>
      <shadcn-table-header>
        <shadcn-table-row>
          <shadcn-table-head>Invoice</shadcn-table-head>
          <shadcn-table-head>Status</shadcn-table-head>
          <shadcn-table-head style="text-align: end">Amount</shadcn-table-head>
        </shadcn-table-row>
      </shadcn-table-header>
      <shadcn-table-body>
        ${invoices.map(
          ([number, status, amount]) => html`
            <shadcn-table-row>
              <shadcn-table-cell>${number}</shadcn-table-cell>
              <shadcn-table-cell>${status}</shadcn-table-cell>
              <shadcn-table-cell style="text-align: end">${amount}</shadcn-table-cell>
            </shadcn-table-row>
          `,
        )}
      </shadcn-table-body>
      <shadcn-table-footer>
        <shadcn-table-row>
          <shadcn-table-cell colspan="2">Total</shadcn-table-cell>
          <shadcn-table-cell style="text-align: end">$750.00</shadcn-table-cell>
        </shadcn-table-row>
      </shadcn-table-footer>
    </shadcn-table>
  </div>
`;

export const Default: Story = { render: () => table('36rem') };

export const Scrolling: Story = { render: () => table('12rem') };
