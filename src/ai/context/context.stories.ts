import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'AI/Context',
  component: 'shadcn-ai-context',
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj;

export const Default: Story = {
  render: () =>
    html`<shadcn-ai-context .usage=${{ input: 8420, output: 1260, reasoning: 980, limit: 128000 }}></shadcn-ai-context>`,
};

export const WithCost: Story = {
  render: () =>
    html`<shadcn-ai-context
      .usage=${{ input: 84200, output: 12600, cached: 40000, limit: 200000, cost: 0.4418 }}
    ></shadcn-ai-context>`,
};

export const OverTheLimit: Story = {
  render: () => html`<shadcn-ai-context .usage=${{ used: 135000, limit: 128000 }}></shadcn-ai-context>`,
};

export const WithoutALimit: Story = {
  render: () =>
    html`<shadcn-ai-context trigger-label="{percent} tokens" .usage=${{ input: 8420, output: 1260 }}></shadcn-ai-context>`,
};
