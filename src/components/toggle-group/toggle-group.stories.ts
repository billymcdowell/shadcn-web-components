import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './toggle-group.js';

const meta: Meta = {
  title: 'Components/Toggle Group',
  component: 'shadcn-toggle-group',
  tags: ['autodocs'],
  argTypes: {
    type: { control: 'radio', options: ['single', 'multiple'] },
    orientation: { control: 'radio', options: ['horizontal', 'vertical'] },
    variant: { control: 'radio', options: ['default', 'outline'] },
    size: { control: 'radio', options: ['default', 'sm', 'lg'] },
    spacing: { control: { type: 'number', min: 0, max: 6 } },
    disabled: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj;

const items = html`
  <shadcn-toggle-group-item value="left">Left</shadcn-toggle-group-item>
  <shadcn-toggle-group-item value="center">Center</shadcn-toggle-group-item>
  <shadcn-toggle-group-item value="right">Right</shadcn-toggle-group-item>
`;

export const Default: Story = {
  args: { type: 'single', orientation: 'horizontal', variant: 'outline', size: 'default', spacing: 2, disabled: false },
  render: (args) => html`
    <shadcn-toggle-group
      aria-label="Alignment"
      type=${args.type}
      orientation=${args.orientation}
      variant=${args.variant}
      size=${args.size}
      spacing=${args.spacing}
      ?disabled=${args.disabled}
      >${items}</shadcn-toggle-group
    >
  `,
};

export const Multiple: Story = {
  render: () => html`
    <shadcn-toggle-group type="multiple" value="bold,italic" aria-label="Text style">
      <shadcn-toggle-group-item value="bold">Bold</shadcn-toggle-group-item>
      <shadcn-toggle-group-item value="italic">Italic</shadcn-toggle-group-item>
      <shadcn-toggle-group-item value="underline">Underline</shadcn-toggle-group-item>
    </shadcn-toggle-group>
  `,
};

export const Joined: Story = {
  render: () => html`
    <shadcn-toggle-group variant="outline" spacing="0" value="center" aria-label="Alignment">
      ${items}
    </shadcn-toggle-group>
  `,
};

export const Vertical: Story = {
  render: () => html`
    <shadcn-toggle-group orientation="vertical" variant="outline" spacing="0" aria-label="Alignment">
      ${items}
    </shadcn-toggle-group>
  `,
};

export const Sizes: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.75rem; justify-items: start;">
      <shadcn-toggle-group size="sm" variant="outline" aria-label="Small">${items}</shadcn-toggle-group>
      <shadcn-toggle-group variant="outline" aria-label="Default">${items}</shadcn-toggle-group>
      <shadcn-toggle-group size="lg" variant="outline" aria-label="Large">${items}</shadcn-toggle-group>
    </div>
  `,
};

export const Disabled: Story = {
  render: () => html`<shadcn-toggle-group disabled value="center" aria-label="Alignment">${items}</shadcn-toggle-group>`,
};
