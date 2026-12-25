import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './inline-citation.js';

const meta: Meta = {
  title: 'Components/AI Inline Citation',
  component: 'shadcn-ai-inline-citation',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`<p style="max-width: 24rem">
    Next.js streams a route in chunks.
    <shadcn-ai-inline-citation
      url="https://nextjs.org/docs/app/getting-started/linking-and-navigating#streaming"
      heading="Linking and Navigating"
      description="How the App Router streams a route to the browser."
    ></shadcn-ai-inline-citation>
  </p>`,
};

export const Unsafe: Story = {
  render: () => html`<shadcn-ai-inline-citation url="javascript:alert(1)" heading="Not a link"></shadcn-ai-inline-citation>`,
};
