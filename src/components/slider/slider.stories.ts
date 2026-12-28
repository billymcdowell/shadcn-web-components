import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './slider.js';
import '../label/label.js';

const meta: Meta = {
  title: 'Components/Slider',
  component: 'shadcn-slider',
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text' },
    min: { control: 'number' },
    max: { control: 'number' },
    step: { control: 'number' },
    orientation: { control: 'radio', options: ['horizontal', 'vertical'] },
    disabled: { control: 'boolean' },
  },
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  args: { value: '50', min: 0, max: 100, step: 1, orientation: 'horizontal', disabled: false },
  render: (args) => html`
    <shadcn-slider
      aria-label="Volume"
      style=${args.orientation === 'vertical' ? '' : 'max-width: 20rem;'}
      value=${args.value}
      min=${args.min}
      max=${args.max}
      step=${args.step}
      orientation=${args.orientation}
      ?disabled=${args.disabled}
    ></shadcn-slider>
  `,
};

export const Range: Story = {
  render: () => html`
    <shadcn-slider
      style="max-width: 20rem;"
      value="25,75"
      step="5"
      aria-label="Price range"
      thumb-labels="Lowest price, Highest price"
    ></shadcn-slider>
  `,
};

export const Vertical: Story = {
  render: () => html`
    <div style="display: flex; gap: 2rem; height: 12rem;">
      <shadcn-slider orientation="vertical" value="60" aria-label="Bass"></shadcn-slider>
      <shadcn-slider orientation="vertical" value="20,70" aria-label="Range"></shadcn-slider>
    </div>
  `,
};

export const WithValue: Story = {
  render: () => html`
    <div style="display: grid; gap: 0.75rem; max-width: 20rem;">
      <div style="display: flex; justify-content: space-between;">
        <shadcn-label for="story-temperature">Temperature</shadcn-label>
        <output>0.3</output>
      </div>
      <shadcn-slider
        id="story-temperature"
        min="0"
        max="1"
        step="0.1"
        value="0.3"
        @input=${(event: Event) => {
          const slider = event.target as HTMLElement & { value: number };
          slider.parentElement!.querySelector('output')!.value = String(slider.value);
        }}
      ></shadcn-slider>
    </div>
  `,
};
