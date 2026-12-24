import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './separator.js';

const meta: Meta = {
  title: 'Components/Separator',
  component: 'shadcn-separator',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Horizontal: Story = {
  render: () => html`
    <div style="max-width: 24rem; font-size: var(--font-size-sm)">
      <p>Radix Primitives</p>
      <shadcn-separator style="margin-block: 1rem"></shadcn-separator>
      <p>An open-source UI component library.</p>
    </div>
  `,
};

export const Vertical: Story = {
  render: () => html`
    <div style="display: flex; height: 1.25rem; align-items: center; gap: 1rem; font-size: var(--font-size-sm)">
      <span>Blog</span>
      <shadcn-separator orientation="vertical"></shadcn-separator>
      <span>Docs</span>
      <shadcn-separator orientation="vertical"></shadcn-separator>
      <span>Source</span>
    </div>
  `,
};

export const Decorative: Story = {
  render: () => html`
    <div style="max-width: 16rem; font-size: var(--font-size-sm)">
      <p>Profile</p>
      <shadcn-separator decorative style="margin-block: 0.5rem"></shadcn-separator>
      <p>Sign out</p>
    </div>
  `,
};
