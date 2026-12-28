import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';
import '../kbd/kbd.js';

const sides = ['top', 'right', 'bottom', 'left', 'inline-start', 'inline-end'];

const meta: Meta = {
  title: 'Components/Tooltip',
  component: 'shadcn-tooltip',
  tags: ['autodocs'],
  argTypes: {
    open: { control: 'boolean', description: 'Whether the tooltip is shown.' },
    delay: { control: 'number', description: 'Hover delay in milliseconds.' },
    side: { control: 'select', options: sides, description: 'Side of the trigger.' },
  },
  args: { open: false, delay: 300, side: 'top' },
};
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <div style="display: flex; justify-content: center; padding: 5rem;">
      <shadcn-tooltip .open=${args.open} .delay=${args.delay}>
        <shadcn-tooltip-trigger><shadcn-button variant="outline">Hover or focus</shadcn-button></shadcn-tooltip-trigger>
        <shadcn-tooltip-content side=${args.side}>Add to library</shadcn-tooltip-content>
      </shadcn-tooltip>
    </div>
  `,
};

/** Inside a provider, moving from one trigger to the next opens at once. */
export const Toolbar: Story = {
  render: () => html`
    <shadcn-tooltip-provider delay="300">
      <div style="display: flex; justify-content: center; gap: 0.25rem; padding: 5rem;">
        ${['Bold', 'Italic', 'Underline'].map(
          (name) => html`
            <shadcn-tooltip>
              <shadcn-tooltip-trigger>
                <shadcn-button variant="outline" size="icon" aria-label=${name}>${name[0]}</shadcn-button>
              </shadcn-tooltip-trigger>
              <shadcn-tooltip-content>${name} <shadcn-kbd>${name[0]}</shadcn-kbd></shadcn-tooltip-content>
            </shadcn-tooltip>
          `,
        )}
      </div>
    </shadcn-tooltip-provider>
  `,
};

export const DisabledControl: Story = {
  render: () => html`
    <div style="display: flex; justify-content: center; padding: 5rem;">
      <shadcn-tooltip>
        <shadcn-tooltip-trigger><shadcn-button disabled>Publish</shadcn-button></shadcn-tooltip-trigger>
        <shadcn-tooltip-content>You have no changes to publish</shadcn-tooltip-content>
      </shadcn-tooltip>
    </div>
  `,
};
