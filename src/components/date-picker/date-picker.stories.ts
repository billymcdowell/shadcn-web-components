import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../field/field.js';
import './date-picker.js';

const meta: Meta = {
  title: 'Components/Date Picker',
  component: 'shadcn-date-picker',
  tags: ['autodocs'],
  argTypes: {
    mode: { control: 'inline-radio', options: ['single', 'range'] },
    value: { control: 'text', description: 'Chosen date or interval.' },
    editable: { control: 'boolean' },
    placeholder: { control: 'text' },
    locale: { control: 'text' },
    min: { control: 'text' },
    max: { control: 'text' },
    required: { control: 'boolean' },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' },
  },
  args: {
    mode: 'single',
    value: '',
    editable: false,
    placeholder: 'Pick a date',
    locale: '',
    min: '',
    max: '',
    required: false,
    disabled: false,
    readOnly: false,
  },
  render: (args) => html`
    <shadcn-date-picker
      aria-label="Date"
      mode=${args.mode}
      .value=${args.value}
      placeholder=${args.placeholder}
      locale=${args.locale}
      min=${args.min}
      max=${args.max}
      ?editable=${args.editable}
      ?required=${args.required}
      ?disabled=${args.disabled}
      ?readonly=${args.readOnly}
    ></shadcn-date-picker>
  `,
};

export default meta;
type Story = StoryObj;

export const Default: Story = {};
export const WithValue: Story = { args: { value: '2026-06-21' } };
export const Range: Story = { args: { mode: 'range', value: '2026-06-08/2026-06-12' } };
export const Editable: Story = { args: { editable: true, locale: 'en-GB', placeholder: 'DD/MM/YYYY' } };
export const Constrained: Story = { args: { min: '2026-06-10', max: '2026-06-25', value: '2026-06-21' } };
export const Presets: Story = {
  render: () => html`
    <shadcn-date-picker aria-label="Due date" today="2026-06-10">
      <shadcn-button slot="presets" variant="ghost" data-value="2026-06-10">Today</shadcn-button>
      <shadcn-button slot="presets" variant="ghost" data-value="2026-06-11">Tomorrow</shadcn-button>
      <shadcn-button slot="presets" variant="ghost" data-value="2026-06-17">In a week</shadcn-button>
    </shadcn-date-picker>
  `,
};
export const InAField: Story = {
  render: () => html`
    <shadcn-field label="Start date" description="The first day of the contract." required>
      <shadcn-date-picker name="start" required></shadcn-date-picker>
    </shadcn-field>
  `,
};
export const Required: Story = { args: { required: true } };
export const ReadOnly: Story = { args: { value: '2026-06-21', readOnly: true } };
export const Disabled: Story = { args: { value: '2026-06-21', disabled: true } };
