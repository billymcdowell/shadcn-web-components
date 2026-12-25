import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import './bubble.js';

const variants = ['default', 'secondary', 'muted', 'tinted', 'outline', 'ghost', 'destructive'];

const meta: Meta = {
  title: 'Components/Bubble',
  component: 'shadcn-bubble',
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'select', options: variants },
    align: { control: 'inline-radio', options: ['start', 'end'] },
  },
  args: { variant: 'default', align: 'start' },
};

export default meta;
type Story = StoryObj;

const column = 'display: flex; flex-direction: column; gap: 3rem; max-width: 24rem; padding-block: 1rem';

export const Default: Story = {
  render: ({ variant, align }) => html`
    <div style=${column}>
      <shadcn-bubble variant=${variant} align=${align}>
        <shadcn-bubble-content>I checked the registry output and removed the stale route.</shadcn-bubble-content>
        <shadcn-bubble-reactions aria-label="Reactions: thumbs up"><span>👍</span></shadcn-bubble-reactions>
      </shadcn-bubble>
    </div>
  `,
};

export const Variants: Story = {
  render: () => html`
    <div style=${column}>
      ${variants.map(
        (variant) => html`
          <shadcn-bubble variant=${variant}>
            <shadcn-bubble-content>This is the ${variant} variant.</shadcn-bubble-content>
          </shadcn-bubble>
        `,
      )}
    </div>
  `,
};

export const Buttons: Story = {
  render: () => html`
    <div style=${column}>
      <shadcn-bubble-group>
        <shadcn-bubble variant="tinted" align="end">
          <shadcn-bubble-content type="button">I forgot my password</shadcn-bubble-content>
        </shadcn-bubble>
        <shadcn-bubble variant="tinted" align="end">
          <shadcn-bubble-content type="button">I need help with my subscription</shadcn-bubble-content>
        </shadcn-bubble>
      </shadcn-bubble-group>
    </div>
  `,
};

export const Reactions: Story = {
  render: () => html`
    <div style=${column}>
      <shadcn-bubble variant="muted">
        <shadcn-bubble-content>Tests passed on the first try.</shadcn-bubble-content>
        <shadcn-bubble-reactions side="top" align="start" aria-label="Reactions: party popper, clapping hands">
          <span>🎉</span><span>👏</span>
        </shadcn-bubble-reactions>
      </shadcn-bubble>
      <shadcn-bubble variant="destructive">
        <shadcn-bubble-content>Are you sure I can run this command?</shadcn-bubble-content>
        <shadcn-bubble-reactions aria-label="Answers">
          <shadcn-button variant="ghost" size="xs">Yes, run it</shadcn-button>
        </shadcn-bubble-reactions>
      </shadcn-bubble>
    </div>
  `,
};
