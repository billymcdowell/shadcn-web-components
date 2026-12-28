import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';
import '../input/input.js';

const meta: Meta = {
  title: 'Components/Dialog',
  component: 'shadcn-dialog',
  tags: ['autodocs'],
  argTypes: {
    open: {
      control: 'boolean',
      description: 'Whether the dialog is open',
    },
  },
  args: { open: false },
  parameters: {
    docs: {
      description: {
        component:
          'A modal window on the native dialog element. Escape and a press outside close it, and focus returns to the trigger.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <shadcn-dialog .open=${args.open}>
      <shadcn-dialog-trigger><shadcn-button variant="outline">Edit profile</shadcn-button></shadcn-dialog-trigger>
      <shadcn-dialog-content>
        <shadcn-dialog-header>
          <shadcn-dialog-title>Edit profile</shadcn-dialog-title>
          <shadcn-dialog-description>Make changes to your profile here.</shadcn-dialog-description>
        </shadcn-dialog-header>
        <shadcn-input aria-label="Name" value="Ada Lovelace"></shadcn-input>
        <shadcn-dialog-footer>
          <shadcn-dialog-close><shadcn-button variant="outline">Cancel</shadcn-button></shadcn-dialog-close>
          <shadcn-button>Save changes</shadcn-button>
        </shadcn-dialog-footer>
      </shadcn-dialog-content>
    </shadcn-dialog>
  `,
};

export const CloseButtonInTheFooter: Story = {
  render: (args) => html`
    <shadcn-dialog .open=${args.open}>
      <shadcn-dialog-trigger><shadcn-button variant="outline">Open</shadcn-button></shadcn-dialog-trigger>
      <shadcn-dialog-content show-close-button="false">
        <shadcn-dialog-header>
          <shadcn-dialog-title>No corner button</shadcn-dialog-title>
          <shadcn-dialog-description>The footer closes this dialog.</shadcn-dialog-description>
        </shadcn-dialog-header>
        <shadcn-dialog-footer show-close-button></shadcn-dialog-footer>
      </shadcn-dialog-content>
    </shadcn-dialog>
  `,
};

export const LongContent: Story = {
  render: (args) => html`
    <shadcn-dialog .open=${args.open}>
      <shadcn-dialog-trigger><shadcn-button variant="outline">Read the terms</shadcn-button></shadcn-dialog-trigger>
      <shadcn-dialog-content>
        <shadcn-dialog-title>Terms of use</shadcn-dialog-title>
        ${Array.from(
          { length: 20 },
          () => html`<p>You keep the rights to what you upload. We store it so that you can reach it.</p>`,
        )}
      </shadcn-dialog-content>
    </shadcn-dialog>
  `,
};

export const Nested: Story = {
  render: (args) => html`
    <shadcn-dialog .open=${args.open}>
      <shadcn-dialog-trigger><shadcn-button variant="outline">Open</shadcn-button></shadcn-dialog-trigger>
      <shadcn-dialog-content>
        <shadcn-dialog-title>Project</shadcn-dialog-title>
        <shadcn-dialog>
          <shadcn-dialog-trigger><shadcn-button variant="outline">Rename</shadcn-button></shadcn-dialog-trigger>
          <shadcn-dialog-content>
            <shadcn-dialog-title>Rename project</shadcn-dialog-title>
            <shadcn-input aria-label="New name"></shadcn-input>
          </shadcn-dialog-content>
        </shadcn-dialog>
      </shadcn-dialog-content>
    </shadcn-dialog>
  `,
};
