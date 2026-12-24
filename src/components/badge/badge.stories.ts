import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './badge.js';
import '../spinner/spinner.js';

export default { title: 'Components/Badge', component: 'shadcn-badge', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

const check = html`<svg data-icon="inline-start" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5" /></svg>`;

export const Variants: Story = {
  render: () => html`
    <shadcn-badge>Default</shadcn-badge>
    <shadcn-badge variant="secondary">Secondary</shadcn-badge>
    <shadcn-badge variant="destructive">Destructive</shadcn-badge>
    <shadcn-badge variant="outline">Outline</shadcn-badge>
    <shadcn-badge variant="ghost">Ghost</shadcn-badge>
    <shadcn-badge variant="link">Link</shadcn-badge>
  `,
};

export const WithIconAndSpinner: Story = {
  render: () => html`
    <shadcn-badge variant="secondary">${check} Verified</shadcn-badge>
    <shadcn-badge variant="outline">
      <shadcn-spinner decorative data-icon="inline-start"></shadcn-spinner> Generating
    </shadcn-badge>
  `,
};

export const AsLink: Story = { render: () => html`<shadcn-badge href="#badge">Open link</shadcn-badge>` };
