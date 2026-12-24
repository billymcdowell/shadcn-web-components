import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './switch.js';
import '../label/label.js';

const meta: Meta = {
  title: 'Components/Switch',
  component: 'shadcn-switch',
  tags: ['autodocs'],
  argTypes: {
    checked: { control: 'boolean' },
    disabled: { control: 'boolean' },
    size: { control: 'radio', options: ['default', 'sm'] },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { checked: false, disabled: false, size: 'default' },
  render: (args) => html`
    <shadcn-switch size=${args.size} ?checked=${args.checked} ?disabled=${args.disabled}>Airplane mode</shadcn-switch>
  `,
};

export const Sizes: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.75rem;">
      <shadcn-switch checked>Default</shadcn-switch>
      <shadcn-switch size="sm" checked>Small</shadcn-switch>
    </div>
  `,
};

export const States: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.75rem;">
      <shadcn-switch>Off</shadcn-switch>
      <shadcn-switch checked>On</shadcn-switch>
      <shadcn-switch aria-invalid="true">Invalid</shadcn-switch>
      <shadcn-switch disabled>Disabled</shadcn-switch>
      <shadcn-switch disabled checked>Disabled and on</shadcn-switch>
    </div>
  `,
};

export const WithLabel: Story = {
  render: () => html`
    <div style="display: flex; align-items: center; gap: 0.5rem;">
      <shadcn-switch id="story-notifications"></shadcn-switch>
      <shadcn-label for="story-notifications">Notifications</shadcn-label>
    </div>
  `,
};
