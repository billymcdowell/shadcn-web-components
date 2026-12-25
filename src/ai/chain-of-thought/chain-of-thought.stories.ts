import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './chain-of-thought.js';

const meta: Meta = {
  title: 'Components/Chain of Thought',
  component: 'shadcn-ai-chain-of-thought',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-chain-of-thought open style="max-width: 24rem">
      <shadcn-trace>
        <shadcn-trace-line><shadcn-trace-title>Read the build log</shadcn-trace-title></shadcn-trace-line>
        <shadcn-trace-line><shadcn-trace-title>Searched the web for cache keys</shadcn-trace-title></shadcn-trace-line>
        <shadcn-trace-line status="error"><shadcn-trace-title>Failed to search the code</shadcn-trace-title></shadcn-trace-line>
      </shadcn-trace>
    </shadcn-ai-chain-of-thought>
  `,
};
