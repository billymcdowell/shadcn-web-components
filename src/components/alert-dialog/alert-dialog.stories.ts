import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';

const trash = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
</svg>`;

const meta: Meta = {
  title: 'Components/Alert Dialog',
  component: 'shadcn-alert-dialog',
  tags: ['autodocs'],
  argTypes: {
    open: { control: 'boolean', description: 'Whether the alert dialog is open.' },
    size: { control: 'inline-radio', options: ['default', 'sm'] },
  },
  args: { open: false, size: 'default' },
};
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <shadcn-alert-dialog .open=${args.open}>
      <shadcn-alert-dialog-trigger><shadcn-button variant="outline">Delete account</shadcn-button></shadcn-alert-dialog-trigger>
      <shadcn-alert-dialog-content size=${args.size}>
        <shadcn-alert-dialog-header>
          <shadcn-alert-dialog-title>Are you absolutely sure?</shadcn-alert-dialog-title>
          <shadcn-alert-dialog-description>This action cannot be undone. Your account and data will be permanently removed.</shadcn-alert-dialog-description>
        </shadcn-alert-dialog-header>
        <shadcn-alert-dialog-footer>
          <shadcn-alert-dialog-cancel>Cancel</shadcn-alert-dialog-cancel>
          <shadcn-alert-dialog-action>Continue</shadcn-alert-dialog-action>
        </shadcn-alert-dialog-footer>
      </shadcn-alert-dialog-content>
    </shadcn-alert-dialog>
  `,
};

export const WithMedia: Story = {
  render: (args) => html`
    <shadcn-alert-dialog>
      <shadcn-alert-dialog-trigger><shadcn-button variant="destructive">Delete chat</shadcn-button></shadcn-alert-dialog-trigger>
      <shadcn-alert-dialog-content size=${args.size}>
        <shadcn-alert-dialog-header>
          <shadcn-alert-dialog-media>${trash}</shadcn-alert-dialog-media>
          <shadcn-alert-dialog-title>Delete chat?</shadcn-alert-dialog-title>
          <shadcn-alert-dialog-description>This removes the chat and everything in it.</shadcn-alert-dialog-description>
        </shadcn-alert-dialog-header>
        <shadcn-alert-dialog-footer>
          <shadcn-alert-dialog-cancel>Cancel</shadcn-alert-dialog-cancel>
          <shadcn-alert-dialog-action variant="destructive">Delete</shadcn-alert-dialog-action>
        </shadcn-alert-dialog-footer>
      </shadcn-alert-dialog-content>
    </shadcn-alert-dialog>
  `,
};

/** The action keeps the dialog open while the work runs. */
export const WaitingForWork: Story = {
  render: () => html`
    <shadcn-alert-dialog>
      <shadcn-alert-dialog-trigger><shadcn-button variant="outline">Publish</shadcn-button></shadcn-alert-dialog-trigger>
      <shadcn-alert-dialog-content>
        <shadcn-alert-dialog-header>
          <shadcn-alert-dialog-title>Publish this page?</shadcn-alert-dialog-title>
          <shadcn-alert-dialog-description>Anyone with the link will be able to read it.</shadcn-alert-dialog-description>
        </shadcn-alert-dialog-header>
        <shadcn-alert-dialog-footer>
          <shadcn-alert-dialog-cancel>Cancel</shadcn-alert-dialog-cancel>
          <shadcn-alert-dialog-action
            @click=${(event: Event) => {
              event.preventDefault();
              const action = event.currentTarget as HTMLElement & { disabled: boolean };
              action.disabled = true;
              setTimeout(() => {
                action.disabled = false;
                (action.closest('shadcn-alert-dialog') as HTMLElement & { open: boolean }).open = false;
              }, 1500);
            }}
            >Publish</shadcn-alert-dialog-action
          >
        </shadcn-alert-dialog-footer>
      </shadcn-alert-dialog-content>
    </shadcn-alert-dialog>
  `,
};
