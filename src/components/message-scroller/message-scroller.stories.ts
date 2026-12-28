import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../bubble/bubble.js';
import '../message/message.js';
import './message-scroller.js';

const meta: Meta = {
  title: 'Components/Message Scroller',
  component: 'shadcn-message-scroller',
  tags: ['autodocs'],
  argTypes: {
    autoScroll: { control: 'boolean' },
    defaultScrollPosition: { control: 'inline-radio', options: ['start', 'end', 'last-anchor'] },
  },
  args: { autoScroll: true, defaultScrollPosition: 'end' },
};

export default meta;
type Story = StoryObj;

const turns = Array.from({ length: 12 }, (_, index) => index);

const row = (index: number) => html`
  <shadcn-message-scroller-item message-id=${index} ?scroll-anchor=${index % 2 === 0}>
    <shadcn-message align=${index % 2 === 0 ? 'end' : 'start'}>
      <shadcn-message-content>
        <shadcn-bubble variant=${index % 2 === 0 ? 'default' : 'ghost'}>
          <shadcn-bubble-content>
            ${index % 2 === 0 ? `Question ${index / 2 + 1}?` : 'An answer that runs to a few lines, so that the thread is longer than the view.'}
          </shadcn-bubble-content>
        </shadcn-bubble>
      </shadcn-message-content>
    </shadcn-message>
  </shadcn-message-scroller-item>
`;

export const Default: Story = {
  render: ({ autoScroll, defaultScrollPosition }) => html`
    <shadcn-message-scroller-provider ?auto-scroll=${autoScroll} default-scroll-position=${defaultScrollPosition}>
      <div style="height: 24rem; max-width: 24rem">
        <shadcn-message-scroller>
          <shadcn-message-scroller-viewport>
            <shadcn-message-scroller-content>${turns.map(row)}</shadcn-message-scroller-content>
          </shadcn-message-scroller-viewport>
          <shadcn-message-scroller-button direction="start"></shadcn-message-scroller-button>
          <shadcn-message-scroller-button></shadcn-message-scroller-button>
        </shadcn-message-scroller>
      </div>
    </shadcn-message-scroller-provider>
  `,
};

export const LastTurn: Story = {
  ...Default,
  args: { defaultScrollPosition: 'last-anchor' },
};
