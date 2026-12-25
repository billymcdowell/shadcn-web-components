import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../spinner/spinner.js';
import './attachment.js';

const states = ['idle', 'uploading', 'processing', 'error', 'done'];

const meta: Meta = {
  title: 'Components/Attachment',
  component: 'shadcn-attachment',
  tags: ['autodocs'],
  argTypes: {
    state: { control: 'select', options: states },
    size: { control: 'inline-radio', options: ['default', 'sm', 'xs'] },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
  },
  args: { state: 'done', size: 'default', orientation: 'horizontal' },
};

export default meta;
type Story = StoryObj;

const file = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
  <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
  <path d="M14 2v5h5" />
</svg>`;
const cross = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
  <path d="M18 6 6 18M6 6l12 12" />
</svg>`;

const attachment = ({ state = 'done', size = 'default', orientation = 'horizontal', name = 'sales-dashboard.pdf' }) => html`
  <shadcn-attachment state=${state} size=${size} orientation=${orientation}>
    <shadcn-attachment-media>
      ${state === 'uploading' ? html`<shadcn-spinner></shadcn-spinner>` : file}
    </shadcn-attachment-media>
    <shadcn-attachment-content>
      <shadcn-attachment-title>${name}</shadcn-attachment-title>
      <shadcn-attachment-description>PDF · 2.4 MB</shadcn-attachment-description>
    </shadcn-attachment-content>
    <shadcn-attachment-actions>
      <shadcn-attachment-action aria-label="Remove ${name}">${cross}</shadcn-attachment-action>
    </shadcn-attachment-actions>
  </shadcn-attachment>
`;

export const Default: Story = { render: (args) => attachment(args) };

export const States: Story = {
  render: () => html`
    <div style="display: flex; flex-direction: column; gap: 0.5rem; max-width: 24rem">
      ${states.map((state) => attachment({ state, name: `${state}.pdf` }))}
    </div>
  `,
};

export const Group: Story = {
  render: () => html`
    <shadcn-attachment-group aria-label="Files" style="max-width: 24rem">
      ${['briefing-notes.pdf', 'workspace.png', 'customers.csv', 'renderer.tsx'].map((name) => attachment({ name }))}
    </shadcn-attachment-group>
  `,
};

export const Trigger: Story = {
  render: () => html`
    <shadcn-attachment>
      <shadcn-attachment-media>${file}</shadcn-attachment-media>
      <shadcn-attachment-content>
        <shadcn-attachment-title>research-summary.pdf</shadcn-attachment-title>
        <shadcn-attachment-description>Open preview</shadcn-attachment-description>
      </shadcn-attachment-content>
      <shadcn-attachment-trigger href="#preview" aria-label="Preview research-summary.pdf"></shadcn-attachment-trigger>
    </shadcn-attachment>
  `,
};
