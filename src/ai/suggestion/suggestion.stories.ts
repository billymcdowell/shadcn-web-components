import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './suggestion.js';

const meta: Meta = {
  title: 'Components/AI Suggestion',
  component: 'shadcn-ai-suggestion',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

const prompts = ['Add a dark mode toggle', 'Fix the failing build', 'Write tests for the form', 'Upgrade to Next.js 16'];

export const Default: Story = {
  render: () => html`<shadcn-ai-suggestion-group style="max-width: 28rem">
    ${prompts.map((prompt) => html`<shadcn-ai-suggestion>${prompt}</shadcn-ai-suggestion>`)}
  </shadcn-ai-suggestion-group>`,
};

export const Disabled: Story = {
  render: () => html`<shadcn-ai-suggestion disabled>Fix the failing build</shadcn-ai-suggestion>`,
};
