import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../spinner/spinner.js';
import './marker.js';

const meta: Meta = {
  title: 'Components/Marker',
  component: 'shadcn-marker',
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'select', options: ['default', 'border', 'separator'] },
  },
  args: { variant: 'default' },
};

export default meta;
type Story = StoryObj;

const branch = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
  <line x1="6" y1="3" x2="6" y2="15" /><circle cx="18" cy="6" r="3" /><circle cx="6" cy="18" r="3" />
  <path d="M18 9a9 9 0 0 1-9 9" />
</svg>`;

export const Default: Story = {
  render: ({ variant }) => html`
    <shadcn-marker variant=${variant} style="max-width: 24rem">
      <shadcn-marker-icon>${branch}</shadcn-marker-icon>
      <shadcn-marker-content>Switched to a new branch</shadcn-marker-content>
    </shadcn-marker>
  `,
};

export const Status: Story = {
  render: () => html`
    <div style="display: flex; flex-direction: column; gap: 1.5rem; max-width: 24rem">
      <shadcn-marker role="status">
        <shadcn-marker-icon><shadcn-spinner></shadcn-spinner></shadcn-marker-icon>
        <shadcn-marker-content shimmer>Thinking...</shadcn-marker-content>
      </shadcn-marker>
      <shadcn-marker variant="separator" role="status">
        <shadcn-marker-content shimmer>Reading 4 files</shadcn-marker-content>
      </shadcn-marker>
    </div>
  `,
};

export const LinkAndButton: Story = {
  render: () => html`
    <div style="display: flex; flex-direction: column; gap: 1.5rem; max-width: 24rem">
      <shadcn-marker href="#pull-request">
        <shadcn-marker-icon>${branch}</shadcn-marker-icon>
        <shadcn-marker-content>View the pull request</shadcn-marker-content>
      </shadcn-marker>
      <shadcn-marker>
        <button type="button">
          <shadcn-marker-icon>${branch}</shadcn-marker-icon>
          <shadcn-marker-content>Revert this change</shadcn-marker-content>
        </button>
      </shadcn-marker>
    </div>
  `,
};
