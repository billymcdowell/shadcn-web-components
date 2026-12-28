import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './checkbox.js';
import '../label/label.js';
import '../button/button.js';

const meta: Meta = {
  title: 'Components/Checkbox',
  component: 'shadcn-checkbox',
  tags: ['autodocs'],
  argTypes: {
    checked: { control: 'boolean' },
    indeterminate: { control: 'boolean' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { checked: false, indeterminate: false, disabled: false, required: false },
  render: (args) => html`
    <shadcn-checkbox
      ?checked=${args.checked}
      ?indeterminate=${args.indeterminate}
      ?disabled=${args.disabled}
      ?required=${args.required}
      >Accept the terms and conditions</shadcn-checkbox
    >
  `,
};

export const States: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.75rem;">
      <shadcn-checkbox>Unchecked</shadcn-checkbox>
      <shadcn-checkbox checked>Checked</shadcn-checkbox>
      <shadcn-checkbox indeterminate>Indeterminate</shadcn-checkbox>
      <shadcn-checkbox aria-invalid="true">Invalid</shadcn-checkbox>
      <shadcn-checkbox disabled>Disabled</shadcn-checkbox>
      <shadcn-checkbox disabled checked>Disabled and checked</shadcn-checkbox>
    </div>
  `,
};

export const WithLabel: Story = {
  render: () => html`
    <div style="display: flex; align-items: center; gap: 0.5rem;">
      <shadcn-checkbox id="story-marketing"></shadcn-checkbox>
      <shadcn-label for="story-marketing">Receive marketing emails</shadcn-label>
    </div>
  `,
};

export const InAForm: Story = {
  render: () => html`
    <form
      style="display: grid; gap: 0.75rem; justify-items: start;"
      @submit=${(event: SubmitEvent) => {
        event.preventDefault();
        const form = event.target as HTMLFormElement;
        form.querySelector('output')!.value = new URLSearchParams(new FormData(form) as never).toString();
      }}
    >
      <shadcn-checkbox name="updates" checked>Receive updates</shadcn-checkbox>
      <shadcn-checkbox name="terms" value="accepted" required>I agree to the terms</shadcn-checkbox>
      <div style="display: flex; gap: 0.5rem;">
        <shadcn-button type="submit">Save</shadcn-button>
        <shadcn-button type="reset" variant="outline">Reset</shadcn-button>
      </div>
      <output></output>
    </form>
  `,
};
