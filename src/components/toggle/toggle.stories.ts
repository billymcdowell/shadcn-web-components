import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './toggle.js';

const meta: Meta = {
  title: 'Components/Toggle',
  component: 'shadcn-toggle',
  tags: ['autodocs'],
  argTypes: {
    pressed: { control: 'boolean' },
    disabled: { control: 'boolean' },
    variant: { control: 'radio', options: ['default', 'outline'] },
    size: { control: 'radio', options: ['default', 'sm', 'lg'] },
  },
};

export default meta;
type Story = StoryObj;

const bold = html`<svg
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />
</svg>`;

export const Default: Story = {
  args: { pressed: false, disabled: false, variant: 'default', size: 'default' },
  render: (args) => html`
    <shadcn-toggle
      aria-label="Bold"
      variant=${args.variant}
      size=${args.size}
      ?pressed=${args.pressed}
      ?disabled=${args.disabled}
      >${bold}</shadcn-toggle
    >
  `,
};

export const Variants: Story = {
  render: () => html`
    <div style="display: flex; gap: 0.5rem;">
      <shadcn-toggle aria-label="Bold">${bold}</shadcn-toggle>
      <shadcn-toggle variant="outline" aria-label="Bold, outline">${bold}</shadcn-toggle>
      <shadcn-toggle variant="outline" pressed>
        <span data-icon="inline-start" style="display: flex;">${bold}</span>With text
      </shadcn-toggle>
    </div>
  `,
};

export const Sizes: Story = {
  render: () => html`
    <div style="display: flex; align-items: center; gap: 0.5rem;">
      <shadcn-toggle size="sm" variant="outline">Small</shadcn-toggle>
      <shadcn-toggle variant="outline">Default</shadcn-toggle>
      <shadcn-toggle size="lg" variant="outline">Large</shadcn-toggle>
    </div>
  `,
};

export const Disabled: Story = {
  render: () => html`
    <div style="display: flex; gap: 0.5rem;">
      <shadcn-toggle disabled>Disabled</shadcn-toggle>
      <shadcn-toggle disabled pressed>Disabled and pressed</shadcn-toggle>
    </div>
  `,
};
