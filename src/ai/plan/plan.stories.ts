import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './plan.js';

const meta: Meta = {
  title: 'Components/Plan',
  component: 'shadcn-ai-plan',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-plan
      open
      status="running"
      style="max-width: 24rem"
      .steps=${[
        { title: 'Read the failing tests', status: 'done' },
        { title: 'Fix the date parser', status: 'running' },
        { title: 'Run the test suite' },
      ]}
    >
      <span slot="title">Plan: fix the date tests</span>
    </shadcn-ai-plan>
  `,
};
