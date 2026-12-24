import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './combobox.js';

const meta: Meta = {
  title: 'Components/Combobox',
  component: 'shadcn-combobox',
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text', description: 'The chosen value.' },
    placeholder: { control: 'text', description: 'Shown in the empty field.' },
    disabled: { control: 'boolean', description: 'Whether it can be used.' },
    readonly: { control: 'boolean', description: 'Whether the value is fixed.' },
    required: { control: 'boolean', description: 'Whether the form needs a value.' },
  },
};
export default meta;
type Story = StoryObj;

const frameworks = html`
  <shadcn-combobox-item value="next.js" keywords="react">Next.js</shadcn-combobox-item>
  <shadcn-combobox-item value="sveltekit">SvelteKit</shadcn-combobox-item>
  <shadcn-combobox-item value="nuxt.js" keywords="vue">Nuxt.js</shadcn-combobox-item>
  <shadcn-combobox-item value="remix" disabled>Remix (unavailable)</shadcn-combobox-item>
  <shadcn-combobox-item value="astro">Astro</shadcn-combobox-item>
`;

const content = (items: unknown) => html`
  <shadcn-combobox-content>
    <shadcn-combobox-empty>No framework found.</shadcn-combobox-empty>
    <shadcn-combobox-list>${items}</shadcn-combobox-list>
  </shadcn-combobox-content>
`;

const render = (args: Record<string, unknown>) => html`
  <shadcn-combobox
    aria-label="Framework"
    .value=${String(args.value ?? '')}
    placeholder=${String(args.placeholder ?? 'Select a framework')}
    ?disabled=${args.disabled}
    ?readonly=${args.readonly}
    ?required=${args.required}
  >
    <shadcn-combobox-input show-clear></shadcn-combobox-input>
    ${content(frameworks)}
  </shadcn-combobox>
`;

export const Default: Story = { args: { value: '', placeholder: 'Select a framework' }, render };
export const WithValue: Story = { args: { value: 'sveltekit' }, render };
export const Disabled: Story = { args: { disabled: true }, render };
export const ReadOnly: Story = { args: { value: 'astro', readonly: true }, render };

export const Multiple: Story = {
  render: () => html`
    <shadcn-combobox multiple placeholder="Add a framework">
      <shadcn-combobox-chips>
        <shadcn-combobox-chips-input aria-label="Frameworks"></shadcn-combobox-chips-input>
      </shadcn-combobox-chips>
      ${content(frameworks)}
    </shadcn-combobox>
  `,
};

export const Popup: Story = {
  render: () => html`
    <shadcn-combobox placeholder="Select a framework">
      <shadcn-combobox-trigger aria-label="Framework"></shadcn-combobox-trigger>
      <shadcn-combobox-content>
        <shadcn-combobox-input aria-label="Search frameworks" show-trigger="false"></shadcn-combobox-input>
        <shadcn-combobox-empty>No framework found.</shadcn-combobox-empty>
        <shadcn-combobox-list>${frameworks}</shadcn-combobox-list>
      </shadcn-combobox-content>
    </shadcn-combobox>
  `,
};

export const FreeText: Story = {
  render: () => html`
    <shadcn-combobox aria-label="Framework" allow-custom-value placeholder="Choose or type a framework">
      <shadcn-combobox-input></shadcn-combobox-input>
      <shadcn-combobox-content>${frameworks}</shadcn-combobox-content>
    </shadcn-combobox>
  `,
};
