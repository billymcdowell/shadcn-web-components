import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './checkpoint.js';

const meta: Meta = {
  title: 'Components/AI Checkpoint',
  component: 'shadcn-ai-checkpoint',
  tags: ['autodocs'],
  argTypes: { restorable: { control: 'boolean' } },
  args: { restorable: true },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: ({ restorable }) => html`<shadcn-ai-checkpoint
    value="rename"
    .restorable=${restorable as boolean}
    style="max-width: 24rem"
    >Button renamed</shadcn-ai-checkpoint
  >`,
};

export const WithTooltip: Story = {
  render: () => html`<shadcn-ai-checkpoint tooltip="Drops every later message" style="max-width: 24rem"
    >Before the migration</shadcn-ai-checkpoint
  >`,
};
