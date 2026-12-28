import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './item.js';
import '../button/button.js';

export default { title: 'Components/Item', component: 'shadcn-item', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

const check = html`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5" /></svg>`;

const item = (variant: string, size: string) => html`
  <shadcn-item variant=${variant} size=${size}>
    <shadcn-item-media variant="icon">${check}</shadcn-item-media>
    <shadcn-item-content>
      <shadcn-item-title>${variant} ${size}</shadcn-item-title>
      <shadcn-item-description>A title and a description.</shadcn-item-description>
    </shadcn-item-content>
    <shadcn-item-actions><shadcn-button size="sm" variant="outline">Open</shadcn-button></shadcn-item-actions>
  </shadcn-item>
`;

export const Variants: Story = {
  render: () => html`
    <shadcn-item-group style="max-width: 28rem">
      ${['default', 'outline', 'muted'].map((variant) => item(variant, 'default'))}
    </shadcn-item-group>
  `,
};

export const Sizes: Story = {
  render: () => html`
    <shadcn-item-group style="max-width: 28rem">
      ${['default', 'sm', 'xs'].map((size) => item('outline', size))}
    </shadcn-item-group>
  `,
};

export const Links: Story = {
  render: () => html`
    <shadcn-item-group aria-label="Settings" style="max-width: 28rem">
      <shadcn-item href="#profile">
        <shadcn-item-content><shadcn-item-title>Profile</shadcn-item-title></shadcn-item-content>
      </shadcn-item>
      <shadcn-item-separator></shadcn-item-separator>
      <shadcn-item type="button">
        <shadcn-item-content><shadcn-item-title>Sign out</shadcn-item-title></shadcn-item-content>
      </shadcn-item>
    </shadcn-item-group>
  `,
};
