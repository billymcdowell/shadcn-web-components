import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'AI/Model Selector',
  component: 'shadcn-ai-model-selector',
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj;

const models = [
  {
    name: 'OpenAI',
    models: [
      { id: 'gpt-5', name: 'GPT-5' },
      { id: 'gpt-5-mini', name: 'GPT-5 mini' },
    ],
  },
  {
    name: 'Anthropic',
    models: [
      { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
      { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
    ],
  },
];

export const Default: Story = {
  render: () => html`<shadcn-ai-model-selector .models=${models}></shadcn-ai-model-selector>`,
};

export const Effort: Story = {
  render: () =>
    html`<shadcn-ai-model-selector
      label="Effort"
      show-label
      search="false"
      value="medium"
      .models=${[
        { id: 'low', name: 'Low' },
        { id: 'medium', name: 'Medium' },
        { id: 'high', name: 'High' },
      ]}
    ></shadcn-ai-model-selector>`,
};

export const WithDescriptions: Story = {
  render: () =>
    html`<shadcn-ai-model-selector
      style="--ai-model-selector-width: 18rem"
      placeholder="Choose a model"
      .models=${[
        { id: 'fast', name: 'Fast', description: 'Short answers, quickly.' },
        { id: 'careful', name: 'Careful', description: 'Takes longer and checks its work.' },
        { id: 'offline', name: 'Offline', description: 'Not available.', disabled: true },
      ]}
    ></shadcn-ai-model-selector>`,
};
