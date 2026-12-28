import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './empty.js';
import '../avatar/avatar.js';
import '../button/button.js';

export default { title: 'Components/Empty', component: 'shadcn-empty', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

const folder = html`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></svg>`;

export const Default: Story = {
  render: () => html`
    <shadcn-empty>
      <shadcn-empty-header>
        <shadcn-empty-media variant="icon">${folder}</shadcn-empty-media>
        <shadcn-empty-title>No projects yet</shadcn-empty-title>
        <shadcn-empty-description>Create your first project to get started.</shadcn-empty-description>
      </shadcn-empty-header>
      <shadcn-empty-content><shadcn-button>Create project</shadcn-button></shadcn-empty-content>
    </shadcn-empty>
  `,
};

export const WithAvatar: Story = {
  render: () => html`
    <shadcn-empty>
      <shadcn-empty-header>
        <shadcn-empty-media>
          <shadcn-avatar size="lg"><shadcn-avatar-fallback>LR</shadcn-avatar-fallback></shadcn-avatar>
        </shadcn-empty-media>
        <shadcn-empty-title>User offline</shadcn-empty-title>
        <shadcn-empty-description>They will see your message when they return.</shadcn-empty-description>
      </shadcn-empty-header>
      <shadcn-empty-content><shadcn-button size="sm">Leave a message</shadcn-button></shadcn-empty-content>
    </shadcn-empty>
  `,
};

export const ShortForm: Story = {
  render: () => html`<shadcn-empty heading="No results" description="Try a different search."></shadcn-empty>`,
};
