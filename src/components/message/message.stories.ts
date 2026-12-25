import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../avatar/avatar.js';
import '../bubble/bubble.js';
import '../button/button.js';
import './message.js';

const meta: Meta = {
  title: 'Components/Message',
  component: 'shadcn-message',
  tags: ['autodocs'],
  argTypes: { align: { control: 'inline-radio', options: ['start', 'end'] } },
  args: { align: 'start' },
};

export default meta;
type Story = StoryObj;

const avatar = (initials: string) => html`
  <shadcn-message-avatar>
    <shadcn-avatar><shadcn-avatar-fallback>${initials}</shadcn-avatar-fallback></shadcn-avatar>
  </shadcn-message-avatar>
`;

export const Default: Story = {
  render: ({ align }) => html`
    <shadcn-message align=${align} style="max-width: 24rem">
      ${avatar('OL')}
      <shadcn-message-content>
        <shadcn-message-header>Olivia</shadcn-message-header>
        <shadcn-bubble variant="muted">
          <shadcn-bubble-content>I already checked the logs.</shadcn-bubble-content>
        </shadcn-bubble>
        <shadcn-message-footer>Read yesterday</shadcn-message-footer>
      </shadcn-message-content>
    </shadcn-message>
  `,
};

export const Group: Story = {
  render: () => html`
    <shadcn-message-group style="max-width: 24rem">
      <shadcn-message>
        <shadcn-message-avatar></shadcn-message-avatar>
        <shadcn-message-content>
          <shadcn-bubble variant="muted">
            <shadcn-bubble-content>I checked the registry addresses.</shadcn-bubble-content>
          </shadcn-bubble>
        </shadcn-message-content>
      </shadcn-message>
      <shadcn-message>
        ${avatar('CN')}
        <shadcn-message-content>
          <shadcn-bubble variant="muted">
            <shadcn-bubble-content>The component and example JSON now live under the UI registry.</shadcn-bubble-content>
          </shadcn-bubble>
        </shadcn-message-content>
      </shadcn-message>
    </shadcn-message-group>
  `,
};

export const Actions: Story = {
  render: () => html`
    <shadcn-message align="end" style="max-width: 24rem">
      <shadcn-message-content>
        <shadcn-bubble>
          <shadcn-bubble-content>Okay, drop me a link. Taking a look...</shadcn-bubble-content>
        </shadcn-bubble>
        <shadcn-message-footer>
          <span>Failed to send</span>
          <shadcn-button variant="ghost" size="xs">Retry</shadcn-button>
        </shadcn-message-footer>
      </shadcn-message-content>
    </shadcn-message>
  `,
};
