import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './card.js';
import '../button/button.js';

export default { title: 'Components/Card', component: 'shadcn-card', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-card style="max-width: 24rem">
      <shadcn-card-header>
        <shadcn-card-title>Notifications</shadcn-card-title>
        <shadcn-card-description>You have 3 unread messages.</shadcn-card-description>
        <shadcn-card-action><shadcn-button variant="link">Settings</shadcn-button></shadcn-card-action>
      </shadcn-card-header>
      <shadcn-card-content>Nothing needs your attention today.</shadcn-card-content>
      <shadcn-card-footer><shadcn-button style="flex: 1">Mark all as read</shadcn-button></shadcn-card-footer>
    </shadcn-card>
  `,
};

export const Small: Story = {
  render: () => html`
    <shadcn-card size="sm" style="max-width: 20rem">
      <shadcn-card-header><shadcn-card-title>Small card</shadcn-card-title></shadcn-card-header>
      <shadcn-card-content>Less space, for dense layouts.</shadcn-card-content>
    </shadcn-card>
  `,
};

export const WithImage: Story = {
  render: () => html`
    <shadcn-card style="max-width: 20rem">
      <img
        alt=""
        style="aspect-ratio: 16 / 9; object-fit: cover"
        src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='9'%3E%3Crect width='16' height='9' fill='%23888'/%3E%3C/svg%3E"
      />
      <shadcn-card-header><shadcn-card-title>Product</shadcn-card-title></shadcn-card-header>
      <shadcn-card-content>A short description.</shadcn-card-content>
    </shadcn-card>
  `,
};

export const InAGrid: Story = {
  render: () => html`
    <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; max-width: 48rem">
      ${['Free', 'Team', 'Enterprise'].map(
        (plan, index) => html`
          <shadcn-card>
            <shadcn-card-header><shadcn-card-title>${plan}</shadcn-card-title></shadcn-card-header>
            <shadcn-card-content>${'Every feature you need. '.repeat(index + 1)}</shadcn-card-content>
            <shadcn-card-footer><shadcn-button variant="outline">Choose</shadcn-button></shadcn-card-footer>
          </shadcn-card>
        `,
      )}
    </div>
  `,
};
