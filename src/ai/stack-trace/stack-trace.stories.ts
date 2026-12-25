import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './stack-trace.js';

const meta: Meta = {
  title: 'Components/Stack Trace',
  component: 'shadcn-ai-stack-trace',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-stack-trace
      open
      style="max-width: 24rem"
      .stack=${`TypeError: Cannot read properties of undefined (reading 'total')
    at formatInvoice (app/lib/billing.ts:42:31)
    at InvoiceRow (app/components/invoice-row.tsx:18:12)
    at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:14985:18)`}
    ></shadcn-ai-stack-trace>
  `,
};
