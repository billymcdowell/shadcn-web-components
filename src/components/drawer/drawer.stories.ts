import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';

const directions = ['down', 'up', 'left', 'right'];

const meta: Meta = {
  title: 'Components/Drawer',
  component: 'shadcn-drawer',
  tags: ['autodocs'],
  argTypes: {
    open: { control: 'boolean', description: 'Whether the drawer is open.' },
    swipeDirection: { control: 'select', options: directions, description: 'The way a swipe closes it.' },
    showSwipeHandle: { control: 'boolean', description: 'Shows the bar to drag.' },
    dismissible: { control: 'boolean', description: 'Whether a swipe, Escape or a press outside may close it.' },
    modal: { control: 'boolean', description: 'Whether the rest of the page is inert.' },
  },
  args: { open: false, swipeDirection: 'down', showSwipeHandle: true, dismissible: true, modal: true },
};
export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: (args) => html`
    <shadcn-drawer
      .open=${args.open}
      .dismissible=${args.dismissible}
      .modal=${args.modal}
      swipe-direction=${args.swipeDirection}
      ?show-swipe-handle=${args.showSwipeHandle}
    >
      <shadcn-drawer-trigger><shadcn-button variant="outline">Open drawer</shadcn-button></shadcn-drawer-trigger>
      <shadcn-drawer-content>
        <shadcn-drawer-header>
          <shadcn-drawer-title>Move goal</shadcn-drawer-title>
          <shadcn-drawer-description>Set your daily activity goal.</shadcn-drawer-description>
        </shadcn-drawer-header>
        <div style="padding: 1rem; text-align: center; font-size: 2rem; font-weight: 600">350 kcal</div>
        <shadcn-drawer-footer>
          <shadcn-button>Submit</shadcn-button>
          <shadcn-drawer-close><shadcn-button variant="outline">Cancel</shadcn-button></shadcn-drawer-close>
        </shadcn-drawer-footer>
      </shadcn-drawer-content>
    </shadcn-drawer>
  `,
};

export const SnapPoints: Story = {
  render: () => html`
    <shadcn-drawer snap-points="20rem 1">
      <shadcn-drawer-trigger><shadcn-button variant="outline">Open</shadcn-button></shadcn-drawer-trigger>
      <shadcn-drawer-content>
        <shadcn-drawer-header>
          <shadcn-drawer-title>Snap points</shadcn-drawer-title>
          <shadcn-drawer-description>Drag up for the whole list.</shadcn-drawer-description>
        </shadcn-drawer-header>
        <ul style="margin: 0; padding: 1rem 2rem">
          ${Array.from({ length: 40 }, (_, index) => html`<li>Row ${index + 1}</li>`)}
        </ul>
      </shadcn-drawer-content>
    </shadcn-drawer>
  `,
};

export const Nested: Story = {
  render: () => html`
    <shadcn-drawer>
      <shadcn-drawer-trigger><shadcn-button variant="outline">Open</shadcn-button></shadcn-drawer-trigger>
      <shadcn-drawer-content>
        <shadcn-drawer-header><shadcn-drawer-title>Account</shadcn-drawer-title></shadcn-drawer-header>
        <div style="display: flex; justify-content: center; padding: 1rem; height: 8rem">
          <shadcn-drawer>
            <shadcn-drawer-trigger><shadcn-button>Security</shadcn-button></shadcn-drawer-trigger>
            <shadcn-drawer-content>
              <shadcn-drawer-header><shadcn-drawer-title>Security</shadcn-drawer-title></shadcn-drawer-header>
              <shadcn-drawer-footer>
                <shadcn-drawer-close><shadcn-button variant="outline">Back</shadcn-button></shadcn-drawer-close>
              </shadcn-drawer-footer>
            </shadcn-drawer-content>
          </shadcn-drawer>
        </div>
      </shadcn-drawer-content>
    </shadcn-drawer>
  `,
};
