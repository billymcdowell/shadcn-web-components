import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './trace.js';

const meta: Meta = {
  title: 'Components/Trace',
  component: 'shadcn-trace',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

const terminal = html`<shadcn-trace-icon>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="m4 17 6-6-6-6" />
    <path d="M12 19h8" />
  </svg>
</shadcn-trace-icon>`;

export const Default: Story = {
  render: () => html`
    <shadcn-trace aria-label="Steps" style="max-width: 24rem">
      <shadcn-trace-line>
        ${terminal}
        <shadcn-trace-title>Ran pnpm install</shadcn-trace-title>
        <shadcn-trace-description>14s</shadcn-trace-description>
      </shadcn-trace-line>
      <shadcn-trace-line status="error">
        ${terminal}
        <shadcn-trace-title>Failed to run pnpm lint</shadcn-trace-title>
      </shadcn-trace-line>
      <shadcn-trace-line status="running">
        ${terminal}
        <shadcn-trace-title>Running pnpm build</shadcn-trace-title>
      </shadcn-trace-line>
      <shadcn-trace-line status="pending">
        ${terminal}
        <shadcn-trace-title>Run pnpm test</shadcn-trace-title>
      </shadcn-trace-line>
    </shadcn-trace>
  `,
};

export const Nested: Story = {
  render: () => html`
    <shadcn-trace-collapsible open style="max-width: 24rem">
      <shadcn-trace-collapsible-trigger>
        <shadcn-trace-line status="running">
          <shadcn-trace-title>Looking into the slow deploy</shadcn-trace-title>
        </shadcn-trace-line>
      </shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content>
        <shadcn-trace>
          <shadcn-trace-collapsible>
            <shadcn-trace-collapsible-trigger>
              <shadcn-trace-line>
                ${terminal}
                <shadcn-trace-title>Ran node --version</shadcn-trace-title>
              </shadcn-trace-line>
            </shadcn-trace-collapsible-trigger>
            <shadcn-trace-collapsible-content>v24.18.0</shadcn-trace-collapsible-content>
          </shadcn-trace-collapsible>
          <a href="#files">
            <shadcn-trace-line>
              ${terminal}
              <shadcn-trace-title>Read the last twelve deploys</shadcn-trace-title>
            </shadcn-trace-line>
          </a>
        </shadcn-trace>
      </shadcn-trace-collapsible-content>
    </shadcn-trace-collapsible>
  `,
};
