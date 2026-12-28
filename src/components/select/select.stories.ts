import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './select.js';

const meta: Meta = {
  title: 'Components/Select',
  component: 'shadcn-select',
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text', description: 'The chosen value.' },
    placeholder: { control: 'text', description: 'Shown while nothing is chosen.' },
    disabled: { control: 'boolean', description: 'Whether it can be used.' },
    required: { control: 'boolean', description: 'Whether the form needs a value.' },
  },
};
export default meta;
type Story = StoryObj;

const fruit = html`
  <shadcn-select-item value="apple">Apple</shadcn-select-item>
  <shadcn-select-item value="banana">Banana</shadcn-select-item>
  <shadcn-select-item value="blueberry">Blueberry</shadcn-select-item>
  <shadcn-select-item value="grapes" disabled>Grapes (sold out)</shadcn-select-item>
`;

const render = (args: Record<string, unknown>) => html`
  <shadcn-select
    aria-label="Fruit"
    .value=${String(args.value ?? '')}
    placeholder=${String(args.placeholder ?? 'Select a fruit')}
    ?disabled=${args.disabled}
    ?required=${args.required}
  >
    <shadcn-select-trigger></shadcn-select-trigger>
    <shadcn-select-content>${fruit}</shadcn-select-content>
  </shadcn-select>
`;

export const Default: Story = { args: { value: '', placeholder: 'Select a fruit' }, render };
export const WithValue: Story = { args: { value: 'banana' }, render };
export const Disabled: Story = { args: { disabled: true }, render };

export const Groups: Story = {
  render: () => html`
    <shadcn-select aria-label="Food" placeholder="Select a food">
      <shadcn-select-trigger></shadcn-select-trigger>
      <shadcn-select-content>
        <shadcn-select-group>
          <shadcn-select-label>Fruit</shadcn-select-label>
          ${fruit}
        </shadcn-select-group>
        <shadcn-select-separator></shadcn-select-separator>
        <shadcn-select-group>
          <shadcn-select-label>Vegetables</shadcn-select-label>
          <shadcn-select-item value="carrot">Carrot</shadcn-select-item>
          <shadcn-select-item value="leek">Leek</shadcn-select-item>
        </shadcn-select-group>
      </shadcn-select-content>
    </shadcn-select>
  `,
};

export const Multiple: Story = {
  render: () => html`
    <shadcn-select multiple aria-label="Fruit" placeholder="Select fruit">
      <shadcn-select-trigger></shadcn-select-trigger>
      <shadcn-select-content>${fruit}</shadcn-select-content>
    </shadcn-select>
  `,
};

export const Small: Story = {
  render: () => html`
    <shadcn-select aria-label="Fruit" value="apple">
      <shadcn-select-trigger size="sm"></shadcn-select-trigger>
      <shadcn-select-content>${fruit}</shadcn-select-content>
    </shadcn-select>
  `,
};

export const LongList: Story = {
  render: () => html`
    <shadcn-select aria-label="Number" placeholder="Select a number">
      <shadcn-select-trigger></shadcn-select-trigger>
      <shadcn-select-content>
        ${Array.from({ length: 100 }, (_, index) => html`<shadcn-select-item value=${index + 1}>Number ${index + 1}</shadcn-select-item>`)}
      </shadcn-select-content>
    </shadcn-select>
  `,
};
