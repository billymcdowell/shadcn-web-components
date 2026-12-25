import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './terminal.js';

const meta: Meta = {
  title: 'Components/Terminal',
  component: 'shadcn-ai-terminal',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-terminal
      open
      command="pnpm test"
      style="max-width: 24rem"
      .output=${'\x1b[32m✓\x1b[0m lib/ai.test.ts \x1b[2m(6 tests)\x1b[0m\n\nTests  \x1b[1;32m15 passed\x1b[0m'}
    ></shadcn-ai-terminal>
  `,
};
