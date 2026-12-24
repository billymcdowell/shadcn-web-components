import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'Components/Menubar',
  component: 'shadcn-menubar',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'A row of menus that stays on screen, as in a desktop application.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const frame = (content: unknown) => html`<div style="min-height: 22rem; padding: 2rem;">${content}</div>`;

export const Default: Story = {
  render: () =>
    frame(html`
      <shadcn-menubar aria-label="Editor" style="width: fit-content;">
        <shadcn-menubar-menu>
          <shadcn-menubar-trigger>File</shadcn-menubar-trigger>
          <shadcn-menubar-content>
            <shadcn-menubar-item>New tab<shadcn-menubar-shortcut>⌘T</shadcn-menubar-shortcut></shadcn-menubar-item>
            <shadcn-menubar-item disabled>New private window</shadcn-menubar-item>
            <shadcn-menubar-separator></shadcn-menubar-separator>
            <shadcn-menubar-sub>
              <shadcn-menubar-sub-trigger>Share</shadcn-menubar-sub-trigger>
              <shadcn-menubar-sub-content>
                <shadcn-menubar-item>Email link</shadcn-menubar-item>
                <shadcn-menubar-item>Messages</shadcn-menubar-item>
              </shadcn-menubar-sub-content>
            </shadcn-menubar-sub>
          </shadcn-menubar-content>
        </shadcn-menubar-menu>
        <shadcn-menubar-menu>
          <shadcn-menubar-trigger>Edit</shadcn-menubar-trigger>
          <shadcn-menubar-content>
            <shadcn-menubar-item>Undo<shadcn-menubar-shortcut>⌘Z</shadcn-menubar-shortcut></shadcn-menubar-item>
            <shadcn-menubar-item>Redo<shadcn-menubar-shortcut>⇧⌘Z</shadcn-menubar-shortcut></shadcn-menubar-item>
          </shadcn-menubar-content>
        </shadcn-menubar-menu>
      </shadcn-menubar>
    `),
};

export const CheckboxAndRadioItems: Story = {
  render: () =>
    frame(html`
      <shadcn-menubar aria-label="View options" style="width: fit-content;">
        <shadcn-menubar-menu>
          <shadcn-menubar-trigger>View</shadcn-menubar-trigger>
          <shadcn-menubar-content>
            <shadcn-menubar-checkbox-item checked>Bookmarks bar</shadcn-menubar-checkbox-item>
            <shadcn-menubar-checkbox-item>Full URLs</shadcn-menubar-checkbox-item>
            <shadcn-menubar-separator></shadcn-menubar-separator>
            <shadcn-menubar-radio-group value="fit">
              <shadcn-menubar-label inset>Zoom</shadcn-menubar-label>
              <shadcn-menubar-radio-item value="fit">Fit</shadcn-menubar-radio-item>
              <shadcn-menubar-radio-item value="full">Full size</shadcn-menubar-radio-item>
            </shadcn-menubar-radio-group>
          </shadcn-menubar-content>
        </shadcn-menubar-menu>
      </shadcn-menubar>
    `),
};
