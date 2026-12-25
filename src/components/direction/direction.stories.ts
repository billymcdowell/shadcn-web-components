import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../input/input.js';
import './direction.js';

const meta: Meta = {
  title: 'Components/Direction',
  component: 'shadcn-direction-provider',
  tags: ['autodocs'],
  argTypes: { direction: { control: 'inline-radio', options: ['ltr', 'rtl'] } },
  args: { direction: 'rtl' },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: ({ direction }) => html`
    <shadcn-direction-provider direction=${direction}>
      <div style="display: flex; flex-direction: column; gap: 0.75rem; max-width: 16rem" lang="ar">
        <strong>تسجيل الدخول إلى حسابك</strong>
        <shadcn-input type="email" aria-label="البريد الإلكتروني" placeholder="البريد الإلكتروني"></shadcn-input>
        <shadcn-button>تسجيل الدخول</shadcn-button>
      </div>
    </shadcn-direction-provider>
  `,
};
