import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import '../button/button.js';

const meta: Meta = {
  title: 'Components/Dropdown Menu',
  component: 'shadcn-dropdown-menu',
  tags: ['autodocs'],
  argTypes: {
    side: { control: 'select', options: ['top', 'right', 'bottom', 'left', 'inline-start', 'inline-end'] },
    align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
  },
  args: { side: 'bottom', align: 'start' },
  parameters: {
    docs: {
      description: {
        component: 'A menu of commands or choices, opened by a button.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const frame = (content: unknown) =>
  html`<div style="display: flex; justify-content: center; min-height: 24rem; padding: 2rem;">${content}</div>`;

export const Default: Story = {
  render: (args) =>
    frame(html`
      <shadcn-dropdown-menu>
        <shadcn-dropdown-menu-trigger><shadcn-button variant="outline">Open menu</shadcn-button></shadcn-dropdown-menu-trigger>
        <shadcn-dropdown-menu-content side=${args.side} align=${args.align}>
          <shadcn-dropdown-menu-group>
            <shadcn-dropdown-menu-label>My account</shadcn-dropdown-menu-label>
            <shadcn-dropdown-menu-item>Profile<shadcn-dropdown-menu-shortcut>⇧⌘P</shadcn-dropdown-menu-shortcut></shadcn-dropdown-menu-item>
            <shadcn-dropdown-menu-item>Billing<shadcn-dropdown-menu-shortcut>⌘B</shadcn-dropdown-menu-shortcut></shadcn-dropdown-menu-item>
            <shadcn-dropdown-menu-item disabled>API</shadcn-dropdown-menu-item>
          </shadcn-dropdown-menu-group>
          <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
          <shadcn-dropdown-menu-item variant="destructive">Delete account</shadcn-dropdown-menu-item>
        </shadcn-dropdown-menu-content>
      </shadcn-dropdown-menu>
    `),
};

/** Both keep the menu open. */
export const CheckboxAndRadioItems: Story = {
  render: () =>
    frame(html`
      <shadcn-dropdown-menu>
        <shadcn-dropdown-menu-trigger><shadcn-button variant="outline">View</shadcn-button></shadcn-dropdown-menu-trigger>
        <shadcn-dropdown-menu-content>
          <shadcn-dropdown-menu-group>
            <shadcn-dropdown-menu-label>Appearance</shadcn-dropdown-menu-label>
            <shadcn-dropdown-menu-checkbox-item checked>Status bar</shadcn-dropdown-menu-checkbox-item>
            <shadcn-dropdown-menu-checkbox-item disabled checked>Activity bar</shadcn-dropdown-menu-checkbox-item>
            <shadcn-dropdown-menu-checkbox-item>Panel</shadcn-dropdown-menu-checkbox-item>
          </shadcn-dropdown-menu-group>
          <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
          <shadcn-dropdown-menu-radio-group value="bottom">
            <shadcn-dropdown-menu-label>Panel position</shadcn-dropdown-menu-label>
            <shadcn-dropdown-menu-radio-item value="top">Top</shadcn-dropdown-menu-radio-item>
            <shadcn-dropdown-menu-radio-item value="bottom">Bottom</shadcn-dropdown-menu-radio-item>
            <shadcn-dropdown-menu-radio-item value="right">Right</shadcn-dropdown-menu-radio-item>
          </shadcn-dropdown-menu-radio-group>
        </shadcn-dropdown-menu-content>
      </shadcn-dropdown-menu>
    `),
};

export const Submenu: Story = {
  render: () =>
    frame(html`
      <shadcn-dropdown-menu>
        <shadcn-dropdown-menu-trigger><shadcn-button variant="outline">Share</shadcn-button></shadcn-dropdown-menu-trigger>
        <shadcn-dropdown-menu-content>
          <shadcn-dropdown-menu-item>Copy link</shadcn-dropdown-menu-item>
          <shadcn-dropdown-menu-sub>
            <shadcn-dropdown-menu-sub-trigger>Invite people</shadcn-dropdown-menu-sub-trigger>
            <shadcn-dropdown-menu-sub-content>
              <shadcn-dropdown-menu-item>Email</shadcn-dropdown-menu-item>
              <shadcn-dropdown-menu-item>Message</shadcn-dropdown-menu-item>
            </shadcn-dropdown-menu-sub-content>
          </shadcn-dropdown-menu-sub>
          <shadcn-dropdown-menu-item href="#" target="_blank">Open in a new tab</shadcn-dropdown-menu-item>
        </shadcn-dropdown-menu-content>
      </shadcn-dropdown-menu>
    `),
};
