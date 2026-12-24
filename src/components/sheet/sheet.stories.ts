import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';
import '../input/input.js';

const sides = ['top', 'right', 'bottom', 'left', 'inline-start', 'inline-end'];

const meta: Meta = {
  title: 'Components/Sheet',
  component: 'shadcn-sheet',
  tags: ['autodocs'],
  argTypes: {
    open: { control: 'boolean', description: 'Whether the sheet is open.' },
    side: { control: 'select', options: sides, description: 'Edge it comes from.' },
  },
  args: { open: false, side: 'right' },
};
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <shadcn-sheet .open=${args.open}>
      <shadcn-sheet-trigger><shadcn-button variant="outline">Edit profile</shadcn-button></shadcn-sheet-trigger>
      <shadcn-sheet-content side=${args.side}>
        <shadcn-sheet-header>
          <shadcn-sheet-title>Edit profile</shadcn-sheet-title>
          <shadcn-sheet-description>Make changes to your profile, then save.</shadcn-sheet-description>
        </shadcn-sheet-header>
        <div style="display: grid; padding-inline: 1rem"><shadcn-input aria-label="Name" value="Ada Lovelace"></shadcn-input></div>
        <shadcn-sheet-footer>
          <shadcn-button>Save changes</shadcn-button>
          <shadcn-sheet-close><shadcn-button variant="outline">Close</shadcn-button></shadcn-sheet-close>
        </shadcn-sheet-footer>
      </shadcn-sheet-content>
    </shadcn-sheet>
  `,
};

export const WithoutCloseButton: Story = {
  render: () => html`
    <shadcn-sheet>
      <shadcn-sheet-trigger><shadcn-button variant="outline">Open</shadcn-button></shadcn-sheet-trigger>
      <shadcn-sheet-content side="bottom" show-close-button="false">
        <shadcn-sheet-header>
          <shadcn-sheet-title>Cookies</shadcn-sheet-title>
          <shadcn-sheet-description>We only use the ones the site needs.</shadcn-sheet-description>
        </shadcn-sheet-header>
        <shadcn-sheet-footer><shadcn-sheet-close><shadcn-button>Got it</shadcn-button></shadcn-sheet-close></shadcn-sheet-footer>
      </shadcn-sheet-content>
    </shadcn-sheet>
  `,
};
