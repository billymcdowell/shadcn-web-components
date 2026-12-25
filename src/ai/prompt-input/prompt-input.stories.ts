import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../model-selector/index.js';
import './index.js';

const meta: Meta = {
  title: 'AI/Prompt Input',
  component: 'shadcn-ai-prompt-input',
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj;

export const Default: Story = {
  render: () => html`<shadcn-ai-prompt-input placeholder="Ask anything..."></shadcn-ai-prompt-input>`,
};

export const WithFiles: Story = {
  render: () =>
    html`<shadcn-ai-prompt-input
      value="Look at these."
      .files=${[new File(['a'], 'notes.md'), new File(['b'], 'error.log')]}
    ></shadcn-ai-prompt-input>`,
};

export const Replying: Story = {
  render: () => html`<shadcn-ai-prompt-input status="running"></shadcn-ai-prompt-input>`,
};

export const WithTools: Story = {
  render: () =>
    html`<shadcn-ai-prompt-input>
      <shadcn-ai-model-selector
        slot="tools"
        .models=${[
          { id: 'gpt-5', name: 'GPT-5' },
          { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
        ]}
      ></shadcn-ai-model-selector>
    </shadcn-ai-prompt-input>`,
};
