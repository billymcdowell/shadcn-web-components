import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'Components/Hover Card',
  component: 'shadcn-hover-card',
  tags: ['autodocs'],
  argTypes: {
    open: { control: 'boolean', description: 'Whether the card is shown.' },
    openDelay: { control: 'number', description: 'Hover delay before opening, in milliseconds.' },
    closeDelay: { control: 'number', description: 'Delay before closing, in milliseconds.' },
    side: { control: 'select', options: ['top', 'right', 'bottom', 'left', 'inline-start', 'inline-end'] },
    align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
  },
  args: { open: false, openDelay: 300, closeDelay: 200, side: 'bottom', align: 'center' },
};
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <div style="display: flex; justify-content: center; padding: 8rem 4rem;">
      <shadcn-hover-card .open=${args.open} .openDelay=${args.openDelay} .closeDelay=${args.closeDelay}>
        <shadcn-hover-card-trigger><a href="https://github.com/shadcn" style="color: var(--foreground)">@shadcn</a></shadcn-hover-card-trigger>
        <shadcn-hover-card-content side=${args.side} align=${args.align}>
          <strong>@shadcn</strong>
          <p style="margin: 0.25rem 0">Beautifully designed components that you can copy into your apps.</p>
          <small style="color: var(--muted-foreground)">Joined December 2021</small>
        </shadcn-hover-card-content>
      </shadcn-hover-card>
    </div>
  `,
};
