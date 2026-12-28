import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';

const meta: Meta = {
  title: 'Components/Navigation Menu',
  component: 'shadcn-navigation-menu',
  tags: ['autodocs'],
  argTypes: {
    align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
  },
  args: { align: 'start' },
  parameters: {
    docs: {
      description: {
        component: 'Site navigation: links, and buttons that show panels of links.',
      },
    },
  },
};

export default meta;
type Story = StoryObj;

const entry = (title: string, text: string) =>
  html`<shadcn-navigation-menu-link href="#${title.toLowerCase()}">
    <div>
      <div style="font-weight: var(--font-medium)">${title}</div>
      <div style="color: var(--muted-foreground)">${text}</div>
    </div>
  </shadcn-navigation-menu-link>`;

export const Default: Story = {
  render: (args) => html`
    <div style="min-height: 18rem; padding: 2rem;">
      <shadcn-navigation-menu align=${args.align}>
        <shadcn-navigation-menu-list>
          <shadcn-navigation-menu-item value="start">
            <shadcn-navigation-menu-trigger>Getting started</shadcn-navigation-menu-trigger>
            <shadcn-navigation-menu-content>
              <div style="width: 18rem">
                ${entry('Introduction', 'What the library is.')}
                ${entry('Installation', 'Add the package to your project.')}
              </div>
            </shadcn-navigation-menu-content>
          </shadcn-navigation-menu-item>
          <shadcn-navigation-menu-item value="components">
            <shadcn-navigation-menu-trigger>Components</shadcn-navigation-menu-trigger>
            <shadcn-navigation-menu-content>
              <div style="display: grid; grid-template-columns: 1fr 1fr; width: 28rem">
                ${entry('Alert Dialog', 'Interrupts with a decision.')}
                ${entry('Hover Card', 'A preview behind a link.')}
                ${entry('Progress', 'How far a task has got.')}
                ${entry('Tabs', 'Panels shown one at a time.')}
              </div>
            </shadcn-navigation-menu-content>
          </shadcn-navigation-menu-item>
          <shadcn-navigation-menu-item>
            <shadcn-navigation-menu-link href="#documentation" active>Documentation</shadcn-navigation-menu-link>
          </shadcn-navigation-menu-item>
        </shadcn-navigation-menu-list>
        <shadcn-navigation-menu-indicator></shadcn-navigation-menu-indicator>
      </shadcn-navigation-menu>
    </div>
  `,
};
