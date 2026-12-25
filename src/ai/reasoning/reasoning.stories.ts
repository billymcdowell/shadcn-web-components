import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './reasoning.js';

const meta: Meta = {
  title: 'Components/Reasoning',
  component: 'shadcn-ai-reasoning',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-reasoning duration="5" style="max-width: 24rem"
      >Image optimization takes 3m 50s. It reruns on every deploy because its cache key includes the commit hash.</shadcn-ai-reasoning
    >
  `,
};

export const Running: Story = {
  render: () => html`
    <shadcn-ai-reasoning status="running" style="max-width: 24rem">The cache is keyed on the commit hash</shadcn-ai-reasoning>
  `,
};
