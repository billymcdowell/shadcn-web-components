import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'AI/Chat',
  component: 'shadcn-ai-chat',
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj;

export const Default: Story = {
  render: () =>
    html`<shadcn-ai-chat placeholder="Ask the agent..." style="height: 30rem">
      <shadcn-message-scroller-content>
        <shadcn-message-scroller-item message-id="1" scroll-anchor>
          <shadcn-ai-message from="user">Add a dark mode toggle.</shadcn-ai-message>
        </shadcn-message-scroller-item>
        <shadcn-message-scroller-item message-id="2">
          <shadcn-ai-message>I added it next to the Appearance heading.</shadcn-ai-message>
        </shadcn-message-scroller-item>
      </shadcn-message-scroller-content>
    </shadcn-ai-chat>`,
};

export const Empty: Story = {
  render: () =>
    html`<shadcn-ai-chat style="height: 30rem">
      <shadcn-message-scroller-content></shadcn-message-scroller-content>
      <p slot="empty">What should we build?</p>
    </shadcn-ai-chat>`,
};
