import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './message.js';

const meta: Meta = {
  title: 'Components/AI Message',
  component: 'shadcn-ai-message',
  tags: ['autodocs'],
  argTypes: { from: { control: 'inline-radio', options: ['user', 'assistant'] } },
  args: { from: 'assistant' },
};

export default meta;
type Story = StoryObj;

const thumb = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
</svg>`;

export const Default: Story = {
  render: ({ from }) => html`
    <shadcn-ai-message from=${from} style="max-width: 28rem">
      <p>Install Dialog, then open it from the gear button.</p>
      <shadcn-ai-message-action slot="actions" label="Copy" copy></shadcn-ai-message-action>
      <shadcn-ai-message-action slot="actions" label="Good response" toggle group="feedback" value="like"
        >${thumb}</shadcn-ai-message-action
      >
    </shadcn-ai-message>
  `,
};

export const Turns: Story = {
  render: () => html`
    <div style="display: flex; flex-direction: column; gap: 2rem; max-width: 28rem">
      <shadcn-ai-message from="user">
        How do I add a settings dialog?
        <shadcn-ai-message-action slot="actions" label="Copy" copy></shadcn-ai-message-action>
      </shadcn-ai-message>
      <shadcn-ai-message>
        <p>Install Dialog, then open it from the gear button.</p>
        <shadcn-ai-message-action slot="actions" label="Copy" copy></shadcn-ai-message-action>
      </shadcn-ai-message>
    </div>
  `,
};

export const Streaming: Story = {
  render: () => html`<shadcn-ai-message status="running"><p>Reading the files</p></shadcn-ai-message>`,
};
