import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'Components/Context Menu',
  component: 'shadcn-context-menu',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'A menu of commands for an area, opened by a right click, the menu key or a long press.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const frame = (content: unknown) =>
  html`<div style="display: flex; justify-content: center; min-height: 22rem; padding: 2rem;">${content}</div>`;

const area = html`<shadcn-context-menu-trigger
  tabindex="0"
  style="display: grid; place-items: center; width: 18rem; height: 9rem; border: 1px dashed var(--border); border-radius: var(--radius-md);"
  >Right-click here</shadcn-context-menu-trigger
>`;

export const Default: Story = {
  render: () =>
    frame(html`
      <shadcn-context-menu>
        ${area}
        <shadcn-context-menu-content aria-label="Page actions">
          <shadcn-context-menu-item>Back<shadcn-context-menu-shortcut>⌘[</shadcn-context-menu-shortcut></shadcn-context-menu-item>
          <shadcn-context-menu-item disabled>Forward<shadcn-context-menu-shortcut>⌘]</shadcn-context-menu-shortcut></shadcn-context-menu-item>
          <shadcn-context-menu-item>Reload<shadcn-context-menu-shortcut>⌘R</shadcn-context-menu-shortcut></shadcn-context-menu-item>
          <shadcn-context-menu-separator></shadcn-context-menu-separator>
          <shadcn-context-menu-item variant="destructive">Delete</shadcn-context-menu-item>
        </shadcn-context-menu-content>
      </shadcn-context-menu>
    `),
};

export const SubmenuAndChoices: Story = {
  render: () =>
    frame(html`
      <shadcn-context-menu>
        ${area}
        <shadcn-context-menu-content>
          <shadcn-context-menu-sub>
            <shadcn-context-menu-sub-trigger inset>More tools</shadcn-context-menu-sub-trigger>
            <shadcn-context-menu-sub-content>
              <shadcn-context-menu-item>Save page</shadcn-context-menu-item>
              <shadcn-context-menu-item>Developer tools</shadcn-context-menu-item>
            </shadcn-context-menu-sub-content>
          </shadcn-context-menu-sub>
          <shadcn-context-menu-separator></shadcn-context-menu-separator>
          <shadcn-context-menu-checkbox-item checked>Show bookmarks</shadcn-context-menu-checkbox-item>
          <shadcn-context-menu-checkbox-item>Show full URLs</shadcn-context-menu-checkbox-item>
          <shadcn-context-menu-separator></shadcn-context-menu-separator>
          <shadcn-context-menu-radio-group value="pedro">
            <shadcn-context-menu-label inset>People</shadcn-context-menu-label>
            <shadcn-context-menu-radio-item value="pedro">Pedro Duarte</shadcn-context-menu-radio-item>
            <shadcn-context-menu-radio-item value="colm">Colm Tuite</shadcn-context-menu-radio-item>
          </shadcn-context-menu-radio-group>
        </shadcn-context-menu-content>
      </shadcn-context-menu>
    `),
};
