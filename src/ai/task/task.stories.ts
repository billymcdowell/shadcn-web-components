import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './task.js';

const meta: Meta = {
  title: 'Components/Task',
  component: 'shadcn-ai-task',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-task status="running" style="max-width: 24rem">
      <span slot="title">Updating the page metadata</span>
      <shadcn-trace>
        <shadcn-trace-line><shadcn-trace-title>Edited app/layout.tsx</shadcn-trace-title></shadcn-trace-line>
        <shadcn-trace-line status="running"><shadcn-trace-title>Editing app/page.tsx</shadcn-trace-title></shadcn-trace-line>
      </shadcn-trace>
    </shadcn-ai-task>
  `,
};
