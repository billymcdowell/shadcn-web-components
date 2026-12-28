import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import './input.js';
import '../label/label.js';

const meta: Meta = {
    title: 'Components/Input',
    component: 'shadcn-input',
    tags: ['autodocs'],
    argTypes: {
        type: {
            control: 'select',
            options: ['text', 'email', 'password', 'search', 'tel', 'url', 'number', 'date', 'time', 'file'],
            description: 'Input type',
        },
        value: {
            control: 'text',
            description: 'Input value',
        },
        placeholder: {
            control: 'text',
            description: 'Placeholder text',
        },
        disabled: {
            control: 'boolean',
            description: 'Whether the input is disabled',
        },
    },
    parameters: {
        docs: {
            description: {
                component: 'A text input component with support for various input types, validation, and error states.',
            },
        },
    },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
    args: {
        type: 'text',
        placeholder: 'Enter text...',
    },
    render: (args) => html`
    <div style="padding: 1rem; background: var(--background); max-width: 400px;">
      <shadcn-input
        type=${args.type}
        placeholder=${args.placeholder}
        ?disabled=${args.disabled}
      ></shadcn-input>
    </div>
  `,
};

export const WithLabel: Story = {
    render: () => html`
    <div style="padding: 1rem; background: var(--background); max-width: 400px; display: flex; flex-direction: column; gap: 0.5rem;">
      <shadcn-label for="email">Email</shadcn-label>
      <shadcn-input
        id="email"
        type="email"
        placeholder="Enter your email"
      ></shadcn-input>
    </div>
  `,
    parameters: {
        docs: {
            description: {
                story: 'Input with a label component.',
            },
        },
    },
};

export const DifferentTypes: Story = {
    render: () => html`
    <div style="padding: 1rem; background: var(--background); display: flex; flex-direction: column; gap: 1rem; max-width: 400px;">
      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-1">Text</shadcn-label>
        <shadcn-input id="input-type-1" type="text" placeholder="Enter text"></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-2">Email</shadcn-label>
        <shadcn-input id="input-type-2" type="email" placeholder="email@example.com"></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-3">Password</shadcn-label>
        <shadcn-input id="input-type-3" type="password" placeholder="Enter password"></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-4">Number</shadcn-label>
        <shadcn-input id="input-type-4" type="number" placeholder="0"></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-5">Search</shadcn-label>
        <shadcn-input id="input-type-5" type="search" placeholder="Search..."></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-6">URL</shadcn-label>
        <shadcn-input id="input-type-6" type="url" placeholder="https://"></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-type-7">Telephone</shadcn-label>
        <shadcn-input id="input-type-7" type="tel" placeholder="+1 (555) 000-0000"></shadcn-input>
      </div>
    </div>
  `,
    parameters: {
        docs: {
            description: {
                story: 'All supported input types.',
            },
        },
    },
};

export const States: Story = {
    render: () => html`
    <div style="padding: 1rem; background: var(--background); display: flex; flex-direction: column; gap: 1rem; max-width: 400px;">
      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-state-1">Default</shadcn-label>
        <shadcn-input id="input-state-1" placeholder="Default input"></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-state-2">Disabled</shadcn-label>
        <shadcn-input id="input-state-2" placeholder="Disabled input" disabled></shadcn-input>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="invalid">Invalid</shadcn-label>
        <shadcn-input id="invalid" value="ada@" aria-invalid="true" aria-describedby="invalid-message"></shadcn-input>
        <span id="invalid-message" style="font-size: var(--font-size-sm); color: var(--destructive);">Enter a full address</span>
      </div>

      <div style="display: flex; flex-direction: column; gap: 0.5rem;">
        <shadcn-label for="input-state-3">With Value</shadcn-label>
        <shadcn-input id="input-state-3" value="example@email.com"></shadcn-input>
      </div>
    </div>
  `,
    parameters: {
        docs: {
            description: {
                story: 'Default, disabled, invalid and filled.',
            },
        },
    },
};

export const FormExample: Story = {
    render: () => html`
    <div style="padding: 1rem; background: var(--background); max-width: 400px;">
      <form
        style="display: flex; flex-direction: column; gap: 1rem;"
        @submit=${(event: SubmitEvent) => event.preventDefault()}
      >
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <shadcn-label for="name">Full Name</shadcn-label>
          <shadcn-input
            id="name" name="name"
            type="text"
            placeholder="John Doe"
            required
          ></shadcn-input>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <shadcn-label for="form-email">Email</shadcn-label>
          <shadcn-input
            id="form-email" name="email"
            type="email"
            placeholder="john@example.com"
            required
          ></shadcn-input>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <shadcn-label for="form-password">Password</shadcn-label>
          <shadcn-input
            id="form-password" name="password"
            type="password"
            placeholder="••••••••"
            required
          ></shadcn-input>
        </div>

        <shadcn-button type="submit">Create account</shadcn-button>
      </form>
    </div>
  `,
    parameters: {
        docs: {
            description: {
                story: 'Example form with multiple inputs.',
            },
        },
    },
};
