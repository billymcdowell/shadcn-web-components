import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../label/label.js';
import './native-select.js';

const meta: Meta = {
  title: 'Components/Native Select',
  component: 'shadcn-native-select',
  tags: ['autodocs'],
  argTypes: {
    size: { control: 'inline-radio', options: ['default', 'sm'], description: 'Size of the select' },
    disabled: { control: 'boolean', description: 'Whether the select is disabled' },
    required: { control: 'boolean', description: 'Whether the form needs a value' },
  },
  parameters: {
    docs: {
      description: {
        component: 'A native select with the library’s look. Its options are plain `<option>` and `<optgroup>` children.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { size: 'default' },
  render: (args) => html`
    <shadcn-native-select
      aria-label="Option"
      size=${args.size}
      ?disabled=${args.disabled}
      ?required=${args.required}
    >
      <option value="">Select an option</option>
      <option value="1">Option 1</option>
      <option value="2">Option 2</option>
    </shadcn-native-select>
  `,
};

export const WithGroups: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.5rem; justify-items: start;">
      <shadcn-label for="story-food">Choose a food</shadcn-label>
      <shadcn-native-select id="story-food">
        <option value="">Select a food</option>
        <optgroup label="Fruit">
          <option value="apple">Apple</option>
          <option value="banana">Banana</option>
        </optgroup>
        <optgroup label="Vegetables">
          <option value="carrot">Carrot</option>
          <option value="spinach">Spinach</option>
        </optgroup>
      </shadcn-native-select>
    </div>
  `,
};

export const Small: Story = {
  render: () => html`
    <shadcn-native-select aria-label="Rows per page" size="sm">
      <option>10</option>
      <option>25</option>
    </shadcn-native-select>
  `,
};

export const InAForm: Story = {
  render: () => html`
    <form
      style="display: grid; gap: 0.5rem; justify-items: start;"
      @submit=${(event: SubmitEvent) => event.preventDefault()}
    >
      <shadcn-label for="story-language">Language</shadcn-label>
      <shadcn-native-select id="story-language" name="language" required>
        <option value="">Choose a language</option>
        <option value="en">English</option>
        <option value="es">Spanish</option>
      </shadcn-native-select>
      <button type="submit">Save</button>
    </form>
  `,
};
