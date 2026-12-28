import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import '../button/button.js';
import '../dialog/dialog-parts.js';
import './command.js';

const meta: Meta = {
  title: 'Components/Command',
  component: 'shadcn-command',
  tags: ['autodocs'],
  argTypes: {
    value: { control: 'text', description: 'The search text.' },
    disableFilter: { control: 'boolean', description: 'Keeps every item, in its own order.' },
    loop: { control: 'boolean', description: 'Whether the arrows wrap.' },
  },
};
export default meta;
type Story = StoryObj;

const menu = html`
  <shadcn-command-input></shadcn-command-input>
  <shadcn-command-list>
    <shadcn-command-empty>No results found.</shadcn-command-empty>
    <shadcn-command-group heading="Suggestions">
      <shadcn-command-item value="calendar">Calendar</shadcn-command-item>
      <shadcn-command-item value="search emoji" keywords="smile face">Search Emoji</shadcn-command-item>
      <shadcn-command-item value="calculator" disabled>Calculator</shadcn-command-item>
    </shadcn-command-group>
    <shadcn-command-separator></shadcn-command-separator>
    <shadcn-command-group heading="Settings">
      <shadcn-command-item value="profile">Profile <shadcn-command-shortcut>⌘P</shadcn-command-shortcut></shadcn-command-item>
      <shadcn-command-item value="billing">Billing <shadcn-command-shortcut>⌘B</shadcn-command-shortcut></shadcn-command-item>
      <shadcn-command-item value="settings">Settings <shadcn-command-shortcut>⌘S</shadcn-command-shortcut></shadcn-command-item>
    </shadcn-command-group>
  </shadcn-command-list>
`;

const render = (args: { value?: string; disableFilter?: boolean; loop?: boolean }) => html`
  <shadcn-command
    .value=${args.value ?? ''}
    ?disable-filter=${args.disableFilter}
    ?loop=${args.loop}
    style="max-width: 24rem; height: auto; border: 1px solid var(--border); box-shadow: var(--shadow-md);"
    >${menu}</shadcn-command
  >
`;

export const Default: Story = { args: { value: '', disableFilter: false, loop: false }, render };
export const Empty: Story = { args: { value: 'No matching command' }, render };

export const Dialog: Story = {
  render: () => html`
    <shadcn-command-dialog>
      <shadcn-dialog-trigger slot="trigger">
        <shadcn-button variant="outline">Open command menu</shadcn-button>
      </shadcn-dialog-trigger>
      <shadcn-command>${menu}</shadcn-command>
    </shadcn-command-dialog>
  `,
};
