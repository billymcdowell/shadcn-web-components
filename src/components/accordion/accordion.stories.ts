import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './accordion.js';

const meta: Meta = {
  title: 'Components/Accordion',
  component: 'shadcn-accordion',
  tags: ['autodocs'],
  argTypes: {
    type: { control: 'radio', options: ['single', 'multiple'] },
    collapsible: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: { type: 'single', collapsible: true, disabled: false },
};

export default meta;
type Story = StoryObj;

const items = [
  ['shipping', 'What are your shipping options?', 'Standard shipping takes 5 to 7 business days, express 2 to 3.'],
  ['returns', 'What is your return policy?', 'Unused items can be returned within 30 days of purchase.'],
  ['warranty', 'Do you offer a warranty?', 'Every product has a one year warranty against defects.'],
];

export const Default: Story = {
  render: ({ type, collapsible, disabled }) => html`
    <shadcn-accordion
      type=${type}
      ?collapsible=${collapsible}
      ?disabled=${disabled}
      value="shipping"
      style="max-width: 32rem"
    >
      ${items.map(
        ([value, title, body]) => html`
          <shadcn-accordion-item value=${value}>
            <shadcn-accordion-trigger>${title}</shadcn-accordion-trigger>
            <shadcn-accordion-content>${body}</shadcn-accordion-content>
          </shadcn-accordion-item>
        `,
      )}
    </shadcn-accordion>
  `,
};

export const Multiple: Story = {
  ...Default,
  args: { type: 'multiple' },
};
