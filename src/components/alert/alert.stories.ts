import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './alert.js';
import '../button/button.js';

export default { title: 'Components/Alert', component: 'shadcn-alert', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

const info = html`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>`;

export const Default: Story = {
  render: () => html`
    <shadcn-alert>
      ${info}
      <shadcn-alert-title>Heads up!</shadcn-alert-title>
      <shadcn-alert-description>You can add components to your app.</shadcn-alert-description>
    </shadcn-alert>
  `,
};

export const Destructive: Story = {
  render: () => html`
    <shadcn-alert variant="destructive">
      ${info}
      <shadcn-alert-title>Error</shadcn-alert-title>
      <shadcn-alert-description>Your session has expired. Please sign in again.</shadcn-alert-description>
    </shadcn-alert>
  `,
};

export const WithAction: Story = {
  render: () => html`
    <shadcn-alert role="status">
      <shadcn-alert-title>Dark mode is now available</shadcn-alert-title>
      <shadcn-alert-description>Enable it in your profile settings.</shadcn-alert-description>
      <shadcn-alert-action><shadcn-button size="xs">Enable</shadcn-button></shadcn-alert-action>
    </shadcn-alert>
  `,
};
