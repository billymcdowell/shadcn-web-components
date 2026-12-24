import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './tabs.js';

const meta: Meta = {
  title: 'Components/Tabs',
  component: 'shadcn-tabs',
  tags: ['autodocs'],
  argTypes: {
    orientation: { control: 'radio', options: ['horizontal', 'vertical'] },
    activationMode: { control: 'radio', options: ['automatic', 'manual'] },
    variant: { control: 'radio', options: ['default', 'line'] },
  },
  args: { orientation: 'horizontal', activationMode: 'automatic', variant: 'default' },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: ({ orientation, activationMode, variant }) => html`
    <shadcn-tabs
      value="account"
      orientation=${orientation}
      activation-mode=${activationMode}
      style="max-width: 28rem"
    >
      <shadcn-tabs-list variant=${variant} aria-label="Settings">
        <shadcn-tabs-trigger value="account">Account</shadcn-tabs-trigger>
        <shadcn-tabs-trigger value="password">Password</shadcn-tabs-trigger>
        <shadcn-tabs-trigger value="billing" disabled>Billing</shadcn-tabs-trigger>
      </shadcn-tabs-list>
      <shadcn-tabs-content value="account">Manage your account details.</shadcn-tabs-content>
      <shadcn-tabs-content value="password">Update your password.</shadcn-tabs-content>
    </shadcn-tabs>
  `,
};

export const Line: Story = { ...Default, args: { variant: 'line' } };

export const Vertical: Story = { ...Default, args: { orientation: 'vertical' } };

export const Icons: Story = {
  render: () => html`
    <shadcn-tabs value="preview">
      <shadcn-tabs-list aria-label="View">
        <shadcn-tabs-trigger value="preview">
          <svg data-icon="inline-start" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12" />
          </svg>
          Preview
        </shadcn-tabs-trigger>
        <shadcn-tabs-trigger value="code">
          <svg data-icon="inline-start" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />
          </svg>
          Code
        </shadcn-tabs-trigger>
      </shadcn-tabs-list>
      <shadcn-tabs-content value="preview">The page as it looks.</shadcn-tabs-content>
      <shadcn-tabs-content value="code">The markup behind it.</shadcn-tabs-content>
    </shadcn-tabs>
  `,
};
