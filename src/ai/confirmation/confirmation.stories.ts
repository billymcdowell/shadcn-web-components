import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './confirmation.js';

const meta: Meta = {
  title: 'Components/AI Confirmation',
  component: 'shadcn-ai-confirmation',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

const question = (approval: string) => html`<shadcn-ai-confirmation approval=${approval} style="max-width: 24rem">
  <span slot="title">Run <code dir="ltr">rm -rf dist</code>?</span>
  The command runs in this project.
</shadcn-ai-confirmation>`;

export const Default: Story = {
  render: () => html`<shadcn-ai-confirmation style="max-width: 24rem">
    <span slot="title">Run <code dir="ltr">rm -rf dist</code>?</span>
    The command runs in this project.
  </shadcn-ai-confirmation>`,
};

export const Approved: Story = { render: () => question('approved') };

export const Denied: Story = { render: () => question('denied') };
