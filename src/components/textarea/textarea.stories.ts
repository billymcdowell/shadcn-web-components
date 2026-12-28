import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../label/label.js';
import './textarea.js';

const meta: Meta = {
  title: 'Components/Textarea',
  component: 'shadcn-textarea',
  tags: ['autodocs'],
  argTypes: {
    placeholder: { control: 'text', description: 'Placeholder text' },
    rows: { control: 'number', description: 'Lines shown at the start' },
    disabled: { control: 'boolean', description: 'Whether the textarea is disabled' },
    readonly: { control: 'boolean', description: 'Whether the value cannot be edited' },
    required: { control: 'boolean', description: 'Whether the form needs a value' },
  },
  parameters: {
    docs: {
      description: {
        component: 'A multi-line form control. It grows with its content and submits with its form.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { placeholder: 'Type your message here.' },
  render: (args) => html`
    <div style="max-width: 24rem;">
      <shadcn-textarea
        aria-label="Message"
        placeholder=${args.placeholder}
        rows=${ifDefined(args.rows)}
        ?disabled=${args.disabled}
        ?readonly=${args.readonly}
        ?required=${args.required}
      ></shadcn-textarea>
    </div>
  `,
};

export const WithLabel: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.5rem; max-width: 24rem;">
      <shadcn-label for="story-message">Message</shadcn-label>
      <shadcn-textarea id="story-message" placeholder="Enter your message"></shadcn-textarea>
    </div>
  `,
};

export const Invalid: Story = {
  render: () => html`
    <div style="max-width: 24rem;">
      <shadcn-textarea aria-label="Bio" aria-invalid="true" value="Too short"></shadcn-textarea>
    </div>
  `,
};

export const Disabled: Story = {
  render: () => html`
    <div style="max-width: 24rem;">
      <shadcn-textarea aria-label="Notes" disabled value="This textarea is disabled"></shadcn-textarea>
    </div>
  `,
};

export const InAForm: Story = {
  render: () => html`
    <form
      style="display: grid; gap: 0.5rem; max-width: 24rem;"
      @submit=${(event: SubmitEvent) => event.preventDefault()}
    >
      <shadcn-label for="story-feedback">Feedback</shadcn-label>
      <shadcn-textarea id="story-feedback" name="feedback" required minlength="10"></shadcn-textarea>
      <button type="submit">Send</button>
    </form>
  `,
};
