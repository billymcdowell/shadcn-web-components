import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './input-group.js';

const meta: Meta = {
  title: 'Components/Input Group',
  component: 'shadcn-input-group',
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: 'An input or textarea with text, icons or buttons inside its border.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const searchIcon = html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <circle cx="11" cy="11" r="8" />
  <path d="m21 21-4.3-4.3" />
</svg>`;

export const Inline: Story = {
  render: () => html`
    <div style="display: grid; gap: 1rem; max-width: 24rem;">
      <shadcn-input-group>
        <shadcn-input-group-input aria-label="Search" placeholder="Search..."></shadcn-input-group-input>
        <shadcn-input-group-addon>${searchIcon}</shadcn-input-group-addon>
        <shadcn-input-group-addon align="inline-end">12 results</shadcn-input-group-addon>
      </shadcn-input-group>
      <shadcn-input-group>
        <shadcn-input-group-input aria-label="Website" placeholder="example.com"></shadcn-input-group-input>
        <shadcn-input-group-addon><shadcn-input-group-text>https://</shadcn-input-group-text></shadcn-input-group-addon>
        <shadcn-input-group-addon align="inline-end">
          <shadcn-input-group-button>Copy</shadcn-input-group-button>
        </shadcn-input-group-addon>
      </shadcn-input-group>
    </div>
  `,
};

export const Block: Story = {
  render: () => html`
    <div style="max-width: 24rem;">
      <shadcn-input-group>
        <shadcn-input-group-textarea aria-label="Message" placeholder="Ask, search or chat"></shadcn-input-group-textarea>
        <shadcn-input-group-addon align="block-end">
          <shadcn-input-group-text>52% used</shadcn-input-group-text>
          <shadcn-input-group-button variant="default" style="margin-inline-start: auto">
            Send
          </shadcn-input-group-button>
        </shadcn-input-group-addon>
      </shadcn-input-group>
    </div>
  `,
};

export const States: Story = {
  render: () => html`
    <div style="display: grid; gap: 1rem; max-width: 24rem;">
      <shadcn-input-group>
        <shadcn-input-group-input aria-label="Username" value="taken" aria-invalid="true"></shadcn-input-group-input>
        <shadcn-input-group-addon>@</shadcn-input-group-addon>
      </shadcn-input-group>
      <shadcn-input-group>
        <shadcn-input-group-input aria-label="Price" placeholder="Disabled" disabled></shadcn-input-group-input>
        <shadcn-input-group-addon>$</shadcn-input-group-addon>
      </shadcn-input-group>
    </div>
  `,
};

export const PrefixAndSuffixSlots: Story = {
  render: () => html`
    <div style="max-width: 24rem;">
      <shadcn-input-group>
        <span slot="prefix">https://</span>
        <shadcn-input-group-input aria-label="Domain" placeholder="example"></shadcn-input-group-input>
        <span slot="suffix">.com</span>
      </shadcn-input-group>
    </div>
  `,
};
