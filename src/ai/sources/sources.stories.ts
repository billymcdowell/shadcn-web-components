import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './sources.js';

const meta: Meta = {
  title: 'Components/Sources',
  component: 'shadcn-ai-sources',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-sources
      open
      style="max-width: 24rem"
      .sources=${[
        { url: 'https://lit.dev/docs/', title: 'Lit documentation' },
        { url: 'https://ui.shadcn.com/docs' },
      ]}
    ></shadcn-ai-sources>
  `,
};
