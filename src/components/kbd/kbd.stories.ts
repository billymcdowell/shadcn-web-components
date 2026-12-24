import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './kbd.js';

export default { title: 'Components/Kbd', component: 'shadcn-kbd', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

export const Default: Story = { render: () => html`<shadcn-kbd>K</shadcn-kbd>` };

export const Group: Story = {
  render: () => html`
    <p>Open the menu with <shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>K</shadcn-kbd></shadcn-kbd-group></p>
  `,
};

export const Symbols: Story = {
  render: () => html`<shadcn-kbd-group><shadcn-kbd>⌘</shadcn-kbd><shadcn-kbd>⇧</shadcn-kbd><shadcn-kbd>P</shadcn-kbd></shadcn-kbd-group>`,
};
