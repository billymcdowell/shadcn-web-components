import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './scroll-area.js';

const meta: Meta = {
  title: 'Components/Scroll Area',
  component: 'shadcn-scroll-area',
  tags: ['autodocs'],
  argTypes: {
    type: { control: 'select', options: ['auto', 'always', 'scroll', 'hover'] },
  },
  args: { type: 'auto' },
};

export default meta;
type Story = StoryObj;

const frame = 'border: 1px solid var(--border); border-radius: var(--radius-md); font-size: var(--font-size-sm)';
const tags = Array.from({ length: 50 }, (_, index) => `v1.2.0-beta.${50 - index}`);
const list = () => html`
  <div style="padding: 1rem">
    ${tags.map((tag) => html`<div style="padding-block: 0.375rem; border-bottom: 1px solid var(--border)">${tag}</div>`)}
  </div>
`;

export const Default: Story = {
  render: ({ type }) => html`
    <shadcn-scroll-area type=${type} style="height: 18rem; width: 12rem; ${frame}" aria-label="Versions">
      ${list()}
    </shadcn-scroll-area>
  `,
};

export const BothAxes: Story = {
  render: ({ type }) => html`
    <shadcn-scroll-area type=${type} style="height: 14rem; width: 20rem; ${frame}" aria-label="Wide table">
      <div style="width: 40rem; padding: 1rem">${tags.map((tag) => html`<div>${tag} — ${tag} — ${tag}</div>`)}</div>
      <shadcn-scroll-bar orientation="horizontal"></shadcn-scroll-bar>
    </shadcn-scroll-area>
  `,
};

export const WithFade: Story = {
  render: () => html`
    <shadcn-scroll-area scroll-fade style="height: 18rem; width: 12rem; ${frame}" aria-label="Versions">
      ${list()}
    </shadcn-scroll-area>
  `,
};

export const RightToLeft: Story = {
  render: () => html`
    <div dir="rtl">
      <shadcn-scroll-area style="height: 14rem; width: 20rem; ${frame}" aria-label="العلامات">
        <div style="width: 40rem; padding: 1rem">${tags.map((tag) => html`<div>العلامات <bdi>${tag}</bdi></div>`)}</div>
        <shadcn-scroll-bar orientation="horizontal"></shadcn-scroll-bar>
      </shadcn-scroll-area>
    </div>
  `,
};
