import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './spinner.js';
import '../button/button.js';

export default { title: 'Components/Spinner', component: 'shadcn-spinner', tags: ['autodocs'] } satisfies Meta;
type Story = StoryObj;

export const Default: Story = { render: () => html`<shadcn-spinner></shadcn-spinner>` };

export const Sizes: Story = {
  render: () => html`
    <shadcn-spinner size="sm"></shadcn-spinner>
    <shadcn-spinner></shadcn-spinner>
    <shadcn-spinner size="lg"></shadcn-spinner>
  `,
};

export const InAButton: Story = {
  render: () => html`
    <shadcn-button disabled><shadcn-spinner decorative data-icon="inline-start"></shadcn-spinner>Saving</shadcn-button>
  `,
};
