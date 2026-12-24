import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import './collapsible.js';

const meta: Meta = {
  title: 'Components/Collapsible',
  component: 'shadcn-collapsible',
  tags: ['autodocs'],
  argTypes: { open: { control: 'boolean' }, disabled: { control: 'boolean' } },
  args: { open: false, disabled: false },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: ({ open, disabled }) => html`
    <shadcn-collapsible ?open=${open} ?disabled=${disabled} style="max-width: 22rem; font-size: var(--font-size-sm)">
      <shadcn-collapsible-trigger>
        <shadcn-button variant="outline">Order details</shadcn-button>
      </shadcn-collapsible-trigger>
      <shadcn-collapsible-content>
        <p>Shipped on 4 May to 100 Market Street.</p>
      </shadcn-collapsible-content>
    </shadcn-collapsible>
  `,
};

export const TextTrigger: Story = {
  render: () => html`
    <shadcn-collapsible style="max-width: 22rem; font-size: var(--font-size-sm)">
      <shadcn-collapsible-trigger>Show more</shadcn-collapsible-trigger>
      <shadcn-collapsible-content>The rest of the text.</shadcn-collapsible-content>
    </shadcn-collapsible>
  `,
};
