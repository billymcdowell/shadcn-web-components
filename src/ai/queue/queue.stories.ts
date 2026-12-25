import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './queue.js';

const meta: Meta = {
  title: 'Components/Queue',
  component: 'shadcn-ai-queue',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-queue
      aria-label="Todos"
      open
      style="max-width: 24rem"
      .todos=${[
        { title: 'Update the header', status: 'running', description: 'Use the new logo.' },
        { title: 'Fix the footer links' },
        { title: 'Read the brief', status: 'done' },
      ]}
    ></shadcn-ai-queue>
  `,
};
