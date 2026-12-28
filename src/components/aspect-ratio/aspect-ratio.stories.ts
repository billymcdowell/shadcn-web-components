import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './aspect-ratio.js';

const meta: Meta = {
  title: 'Components/Aspect Ratio',
  component: 'shadcn-aspect-ratio',
  tags: ['autodocs'],
  argTypes: { ratio: { control: 'text' } },
  args: { ratio: '16 / 9' },
};

export default meta;
type Story = StoryObj;

const block = (label: string) =>
  html`<div style="display: grid; place-items: center; background: var(--muted); font-size: var(--font-size-sm)">
    ${label}
  </div>`;

export const Default: Story = {
  render: ({ ratio }) => html`
    <div style="max-width: 24rem">
      <shadcn-aspect-ratio ratio=${ratio} style="border-radius: var(--radius-lg)">${block(ratio)}</shadcn-aspect-ratio>
    </div>
  `,
};

export const Portrait: Story = {
  render: () => html`
    <div style="max-width: 12rem">
      <shadcn-aspect-ratio ratio="3 / 4" style="border-radius: var(--radius-lg)">${block('3 / 4')}</shadcn-aspect-ratio>
    </div>
  `,
};
