import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './input-otp.js';

const meta: Meta = {
  title: 'Components/Input OTP',
  component: 'shadcn-input-otp',
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text', description: 'The code' },
    length: { control: { type: 'number', min: 1, max: 10 }, description: 'How many characters' },
    mode: { control: 'select', options: ['numeric', 'text'], description: 'Characters and keyboard' },
    disabled: { control: 'boolean' },
    readonly: { control: 'boolean' },
    required: { control: 'boolean' },
    invalid: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj;

const render: Story['render'] = (args) => html`
  <shadcn-input-otp
    aria-label="Verification code"
    .value=${String(args.value ?? '')}
    .length=${Number(args.length ?? 6)}
    mode=${args.mode ?? 'numeric'}
    ?disabled=${args.disabled}
    ?readonly=${args.readonly}
    ?required=${args.required}
    ?invalid=${args.invalid}
  ></shadcn-input-otp>
`;

export const Default: Story = { args: { value: '', length: 6, mode: 'numeric' }, render };
export const WithValue: Story = { args: { value: '123', length: 6 }, render };
export const TextCode: Story = { args: { value: 'A9B', length: 6, mode: 'text' }, render };
export const Invalid: Story = { args: { value: '123456', length: 6, invalid: true }, render };
export const Disabled: Story = { args: { value: '123', length: 6, disabled: true }, render };

export const Grouped: Story = {
  render: () => html`
    <shadcn-input-otp aria-label="Verification code" pattern="[A-Z0-9]*">
      <shadcn-input-otp-group>
        <shadcn-input-otp-slot></shadcn-input-otp-slot>
        <shadcn-input-otp-slot></shadcn-input-otp-slot>
        <shadcn-input-otp-slot></shadcn-input-otp-slot>
      </shadcn-input-otp-group>
      <shadcn-input-otp-separator></shadcn-input-otp-separator>
      <shadcn-input-otp-group>
        <shadcn-input-otp-slot></shadcn-input-otp-slot>
        <shadcn-input-otp-slot></shadcn-input-otp-slot>
        <shadcn-input-otp-slot></shadcn-input-otp-slot>
      </shadcn-input-otp-group>
    </shadcn-input-otp>
  `,
};
