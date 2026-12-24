import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../input/input.js';
import './label.js';

const meta: Meta = {
  title: 'Components/Label',
  component: 'shadcn-label',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'A visible label for a native or shadcn form control. It names the control and focuses it.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.5rem; max-width: 20rem;">
      <shadcn-label for="story-username">Username</shadcn-label>
      <shadcn-input id="story-username" placeholder="shadcn"></shadcn-input>
    </div>
  `,
};

export const AroundACheckbox: Story = {
  render: () => html`<shadcn-label><input type="checkbox" /> Accept terms and conditions</shadcn-label>`,
};

export const Disabled: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.5rem; max-width: 20rem;">
      <shadcn-label for="story-disabled">Email</shadcn-label>
      <shadcn-input id="story-disabled" type="email" disabled></shadcn-input>
    </div>
  `,
};
