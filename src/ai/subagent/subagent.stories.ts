import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './subagent.js';

const meta: Meta = {
  title: 'Components/Subagent',
  component: 'shadcn-ai-subagent',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-subagent
      name="the research agent"
      model="anthropic/claude-sonnet-4.5"
      .tools=${['runCommand']}
      duration="48"
      open
      style="max-width: 24rem"
    >
      <p>Find out why image optimization reruns on every deploy.</p>
      <p>The cache is keyed on the commit SHA.</p>
    </shadcn-ai-subagent>
  `,
};
