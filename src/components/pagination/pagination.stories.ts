import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './pagination.js';

const meta: Meta = {
  title: 'Components/Pagination',
  component: 'shadcn-pagination',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

const link = (page: number, current = false) => html`
  <shadcn-pagination-item>
    <shadcn-pagination-link href="?page=${page}" ?current=${current}>${page}</shadcn-pagination-link>
  </shadcn-pagination-item>
`;

export const Default: Story = {
  render: () => html`
    <shadcn-pagination>
      <shadcn-pagination-content>
        <shadcn-pagination-item><shadcn-pagination-previous href="?page=1"></shadcn-pagination-previous></shadcn-pagination-item>
        ${link(1)}${link(2, true)}${link(3)}
        <shadcn-pagination-item><shadcn-pagination-ellipsis></shadcn-pagination-ellipsis></shadcn-pagination-item>
        <shadcn-pagination-item><shadcn-pagination-next href="?page=3"></shadcn-pagination-next></shadcn-pagination-item>
      </shadcn-pagination-content>
    </shadcn-pagination>
  `,
};

export const FirstPage: Story = {
  render: () => html`
    <shadcn-pagination>
      <shadcn-pagination-content>
        <shadcn-pagination-item><shadcn-pagination-previous disabled></shadcn-pagination-previous></shadcn-pagination-item>
        ${link(1, true)}${link(2)}${link(3)}
        <shadcn-pagination-item><shadcn-pagination-next href="?page=2"></shadcn-pagination-next></shadcn-pagination-item>
      </shadcn-pagination-content>
    </shadcn-pagination>
  `,
};
