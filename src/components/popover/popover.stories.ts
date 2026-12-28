import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';
import '../input/input.js';

const meta: Meta = {
  title: 'Components/Popover',
  component: 'shadcn-popover',
  tags: ['autodocs'],
  argTypes: {
    open: { control: 'boolean', description: 'Whether the popover is open' },
    side: { control: 'select', options: ['top', 'right', 'bottom', 'left', 'inline-start', 'inline-end'] },
    align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
  },
  args: { open: false, side: 'bottom', align: 'center' },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <div style="display: flex; justify-content: center; padding: 8rem 4rem;">
      <shadcn-popover .open=${args.open}>
        <shadcn-popover-trigger><shadcn-button variant="outline">Open popover</shadcn-button></shadcn-popover-trigger>
        <shadcn-popover-content side=${args.side} align=${args.align}>
          <shadcn-popover-header>
            <shadcn-popover-title>Dimensions</shadcn-popover-title>
            <shadcn-popover-description>Set the dimensions for the layer.</shadcn-popover-description>
          </shadcn-popover-header>
          <shadcn-input aria-label="Width" value="100%"></shadcn-input>
        </shadcn-popover-content>
      </shadcn-popover>
    </div>
  `,
};

/** The trigger element is the button when it holds only text. */
export const TextTrigger: Story = {
  render: () => html`
    <shadcn-popover>
      <shadcn-popover-trigger>What is this?</shadcn-popover-trigger>
      <shadcn-popover-content align="start">A surface that stays beside the control that opened it.</shadcn-popover-content>
    </shadcn-popover>
  `,
};
