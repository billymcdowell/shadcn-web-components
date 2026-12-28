import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './avatar.js';

export default { title: 'Components/Avatar', component: 'shadcn-avatar', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-avatar>
      <shadcn-avatar-image src="https://github.com/shadcn.png" alt="shadcn"></shadcn-avatar-image>
      <shadcn-avatar-fallback>CN</shadcn-avatar-fallback>
    </shadcn-avatar>
  `,
};

export const Fallback: Story = {
  render: () => html`
    <shadcn-avatar size="lg">
      <shadcn-avatar-image src="/missing-avatar.png" alt="User"></shadcn-avatar-image>
      <shadcn-avatar-fallback>WM</shadcn-avatar-fallback>
    </shadcn-avatar>
  `,
};

export const SizesAndBadges: Story = {
  render: () => html`
    ${(['sm', 'default', 'lg'] as const).map(
      (size) => html`
        <shadcn-avatar size=${size}>
          <shadcn-avatar-fallback>AL</shadcn-avatar-fallback>
          <shadcn-avatar-badge aria-label="Online"></shadcn-avatar-badge>
        </shadcn-avatar>
      `,
    )}
  `,
};

export const Group: Story = {
  render: () => html`
    <shadcn-avatar-group aria-label="Reviewers">
      <shadcn-avatar><shadcn-avatar-fallback>AL</shadcn-avatar-fallback></shadcn-avatar>
      <shadcn-avatar><shadcn-avatar-fallback>GH</shadcn-avatar-fallback></shadcn-avatar>
      <shadcn-avatar-group-count>+3</shadcn-avatar-group-count>
    </shadcn-avatar-group>
  `,
};
