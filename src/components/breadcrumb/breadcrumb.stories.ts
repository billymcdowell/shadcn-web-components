import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../dropdown-menu/dropdown-menu.js';
import './breadcrumb.js';

const meta: Meta = {
  title: 'Components/Breadcrumb',
  component: 'shadcn-breadcrumb',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

const crumb = (text: string) =>
  html`<shadcn-breadcrumb-item><shadcn-breadcrumb-link href="#">${text}</shadcn-breadcrumb-link></shadcn-breadcrumb-item>
    <shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>`;

const page = (text: string) =>
  html`<shadcn-breadcrumb-item><shadcn-breadcrumb-page>${text}</shadcn-breadcrumb-page></shadcn-breadcrumb-item>`;

export const Default: Story = {
  render: () => html`
    <shadcn-breadcrumb>
      <shadcn-breadcrumb-list>${crumb('Home')}${crumb('Components')}${page('Breadcrumb')}</shadcn-breadcrumb-list>
    </shadcn-breadcrumb>
  `,
};

export const CustomSeparator: Story = {
  render: () => html`
    <shadcn-breadcrumb>
      <shadcn-breadcrumb-list>
        <shadcn-breadcrumb-item><shadcn-breadcrumb-link href="#">Home</shadcn-breadcrumb-link></shadcn-breadcrumb-item>
        <shadcn-breadcrumb-separator>/</shadcn-breadcrumb-separator>
        ${page('Settings')}
      </shadcn-breadcrumb-list>
    </shadcn-breadcrumb>
  `,
};

export const WithDropdown: Story = {
  render: () => html`
    <shadcn-breadcrumb>
      <shadcn-breadcrumb-list>
        ${crumb('Home')}
        <shadcn-breadcrumb-item>
          <shadcn-dropdown-menu>
            <shadcn-dropdown-menu-trigger>
              <shadcn-button variant="ghost" size="icon-xs" aria-label="Show hidden pages">
                <shadcn-breadcrumb-ellipsis></shadcn-breadcrumb-ellipsis>
              </shadcn-button>
            </shadcn-dropdown-menu-trigger>
            <shadcn-dropdown-menu-content>
              <shadcn-dropdown-menu-item>Documentation</shadcn-dropdown-menu-item>
              <shadcn-dropdown-menu-item>Themes</shadcn-dropdown-menu-item>
            </shadcn-dropdown-menu-content>
          </shadcn-dropdown-menu>
        </shadcn-breadcrumb-item>
        <shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>
        ${page('Breadcrumb')}
      </shadcn-breadcrumb-list>
    </shadcn-breadcrumb>
  `,
};
