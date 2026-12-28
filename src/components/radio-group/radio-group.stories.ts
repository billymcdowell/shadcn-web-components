import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './radio-group.js';
import '../label/label.js';

const meta: Meta = {
  title: 'Components/Radio Group',
  component: 'shadcn-radio-group',
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text' },
    orientation: { control: 'radio', options: ['vertical', 'horizontal'] },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { value: 'comfortable', orientation: 'vertical', disabled: false, required: false },
  render: (args) => html`
    <shadcn-radio-group
      name="density"
      aria-label="Density"
      value=${args.value}
      orientation=${args.orientation}
      ?disabled=${args.disabled}
      ?required=${args.required}
    >
      <shadcn-radio value="compact">Compact</shadcn-radio>
      <shadcn-radio value="comfortable">Comfortable</shadcn-radio>
      <shadcn-radio value="spacious">Spacious</shadcn-radio>
    </shadcn-radio-group>
  `,
};

export const Horizontal: Story = {
  render: () => html`
    <shadcn-radio-group orientation="horizontal" value="monthly" aria-label="Billing period">
      <shadcn-radio value="monthly">Monthly</shadcn-radio>
      <shadcn-radio value="yearly">Yearly</shadcn-radio>
    </shadcn-radio-group>
  `,
};

export const WithLabels: Story = {
  render: () => html`
    <fieldset style="border: 0; padding: 0;">
      <legend style="margin-block-end: 0.75rem;">Plan</legend>
      <shadcn-radio-group name="plan" value="pro">
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <shadcn-radio id="story-free" value="free"></shadcn-radio>
          <shadcn-label for="story-free">Free</shadcn-label>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <shadcn-radio id="story-pro" value="pro"></shadcn-radio>
          <shadcn-label for="story-pro">Pro</shadcn-label>
        </div>
      </shadcn-radio-group>
    </fieldset>
  `,
};

export const States: Story = {
  render: () => html`
    <div style="display: grid; gap: 1.5rem;">
      <shadcn-radio-group disabled value="a" aria-label="Disabled">
        <shadcn-radio value="a">Disabled and selected</shadcn-radio>
        <shadcn-radio value="b">Disabled</shadcn-radio>
      </shadcn-radio-group>
      <shadcn-radio-group aria-invalid="true" aria-label="Invalid">
        <shadcn-radio value="a">Invalid</shadcn-radio>
      </shadcn-radio-group>
    </div>
  `,
};
