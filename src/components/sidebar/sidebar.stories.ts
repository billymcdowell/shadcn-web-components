import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, svg } from 'lit';
import './index.js';
import '../collapsible/collapsible.js';
import '../dropdown-menu/dropdown-menu.js';

const meta: Meta = {
  title: 'Components/Sidebar',
  component: 'shadcn-sidebar',
  tags: ['autodocs'],
  argTypes: {
    side: { control: 'select', options: ['inline-start', 'inline-end', 'left', 'right'], description: 'Edge it is on.' },
    variant: { control: 'select', options: ['sidebar', 'floating', 'inset'], description: 'How it is drawn.' },
    collapsible: { control: 'select', options: ['offcanvas', 'icon', 'none'], description: 'What closing does.' },
    open: { control: 'boolean', description: 'Whether it is open (on the provider).' },
  },
  args: { side: 'inline-start', variant: 'sidebar', collapsible: 'icon', open: true },
};
export default meta;
type Story = StoryObj;

const paths = {
  home: svg`<path d="M3 11 12 3l9 8v10H3z" />`,
  inbox: svg`<path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5 5h14l3 7v7H2v-7z" />`,
  settings: svg`<circle cx="12" cy="12" r="3" /><path d="M12 3v3m0 12v3M3 12h3m12 0h3" />`,
  more: svg`<circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" />`,
};

const icon = (name: keyof typeof paths) =>
  html`<svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    ${paths[name]}
  </svg>`;

const column = html`
  <shadcn-sidebar-header>
    <shadcn-sidebar-input type="search" placeholder="Search" aria-label="Search"></shadcn-sidebar-input>
  </shadcn-sidebar-header>
  <shadcn-sidebar-content>
    <shadcn-sidebar-group>
      <shadcn-sidebar-group-label>Platform</shadcn-sidebar-group-label>
      <shadcn-sidebar-group-content>
        <shadcn-sidebar-menu>
          <shadcn-sidebar-menu-item>
            <shadcn-sidebar-menu-button active tooltip="Dashboard">
              ${icon('home')}<span>Dashboard</span>
            </shadcn-sidebar-menu-button>
          </shadcn-sidebar-menu-item>
          <shadcn-sidebar-menu-item>
            <shadcn-sidebar-menu-button tooltip="Inbox">${icon('inbox')}<span>Inbox</span></shadcn-sidebar-menu-button>
            <shadcn-sidebar-menu-badge>12</shadcn-sidebar-menu-badge>
          </shadcn-sidebar-menu-item>
          <shadcn-sidebar-menu-item>
            <shadcn-collapsible>
              <shadcn-collapsible-trigger>
                <shadcn-sidebar-menu-button tooltip="Settings">
                  ${icon('settings')}<span>Settings</span>
                </shadcn-sidebar-menu-button>
              </shadcn-collapsible-trigger>
              <shadcn-collapsible-content>
                <shadcn-sidebar-menu-sub>
                  <shadcn-sidebar-menu-sub-item>
                    <shadcn-sidebar-menu-sub-button href="#general">General</shadcn-sidebar-menu-sub-button>
                  </shadcn-sidebar-menu-sub-item>
                  <shadcn-sidebar-menu-sub-item>
                    <shadcn-sidebar-menu-sub-button href="#billing">Billing</shadcn-sidebar-menu-sub-button>
                  </shadcn-sidebar-menu-sub-item>
                </shadcn-sidebar-menu-sub>
              </shadcn-collapsible-content>
            </shadcn-collapsible>
          </shadcn-sidebar-menu-item>
        </shadcn-sidebar-menu>
      </shadcn-sidebar-group-content>
    </shadcn-sidebar-group>
    <shadcn-sidebar-separator></shadcn-sidebar-separator>
    <shadcn-sidebar-group>
      <shadcn-sidebar-group-label>Projects</shadcn-sidebar-group-label>
      <shadcn-sidebar-group-content>
        <shadcn-sidebar-menu>
          <shadcn-sidebar-menu-item>
            <shadcn-sidebar-menu-button tooltip="Design system">
              ${icon('home')}<span>Design system</span>
            </shadcn-sidebar-menu-button>
            <shadcn-dropdown-menu>
              <shadcn-dropdown-menu-trigger>
                <shadcn-sidebar-menu-action show-on-hover aria-label="Design system options">
                  ${icon('more')}
                </shadcn-sidebar-menu-action>
              </shadcn-dropdown-menu-trigger>
              <shadcn-dropdown-menu-content>
                <shadcn-dropdown-menu-item>Rename</shadcn-dropdown-menu-item>
                <shadcn-dropdown-menu-item variant="destructive">Delete</shadcn-dropdown-menu-item>
              </shadcn-dropdown-menu-content>
            </shadcn-dropdown-menu>
          </shadcn-sidebar-menu-item>
          <shadcn-sidebar-menu-item>
            <shadcn-sidebar-menu-skeleton show-icon></shadcn-sidebar-menu-skeleton>
          </shadcn-sidebar-menu-item>
        </shadcn-sidebar-menu>
      </shadcn-sidebar-group-content>
    </shadcn-sidebar-group>
  </shadcn-sidebar-content>
  <shadcn-sidebar-rail></shadcn-sidebar-rail>
`;

/** An app in a box, with the sidebar before or after the page as its side asks. */
const app = ({ side = 'inline-start', variant = 'sidebar', collapsible = 'icon', open = true }) => {
  const sidebar = html`<shadcn-sidebar side=${side} variant=${variant} collapsible=${collapsible}
    >${column}</shadcn-sidebar
  >`;
  const atEnd = side === 'inline-end' || side === 'right';
  return html`
    <div style="height: 32rem; border: 1px solid var(--border)">
      <shadcn-sidebar-provider contained .open=${open}>
        ${atEnd ? '' : sidebar}
        <shadcn-sidebar-inset>
          <div style="padding: 0.5rem"><shadcn-sidebar-trigger></shadcn-sidebar-trigger></div>
        </shadcn-sidebar-inset>
        ${atEnd ? sidebar : ''}
      </shadcn-sidebar-provider>
    </div>
  `;
};

export const Default: Story = { render: (args) => app(args) };

export const Offcanvas: Story = { render: () => app({ collapsible: 'offcanvas' }) };

export const CollapsedToIcons: Story = { render: () => app({ open: false }) };

export const Floating: Story = { render: () => app({ variant: 'floating' }) };

export const Inset: Story = { render: () => app({ variant: 'inset' }) };

export const AtTheEnd: Story = { render: () => app({ side: 'inline-end' }) };

export const WithoutAProvider: Story = {
  render: () => html`
    <div style="display: flex; height: 20rem; border: 1px solid var(--border)">
      <shadcn-sidebar>
        <nav aria-label="Primary" style="padding: 1rem"><a href="#dashboard">Dashboard</a></nav>
      </shadcn-sidebar>
      <div style="flex: 1; padding: 1rem">Page</div>
    </div>
  `,
};
