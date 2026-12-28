import { html, type TemplateResult } from 'lit';
import { ref } from 'lit/directives/ref.js';
import { icon, type IconName } from './icons.js';
import { money, months } from './shared.js';
import { baseStyles, styleTag } from './styles.js';

const dashboardStyles = `
.pv-dash-frame {
  height: 48rem; border: 1px solid var(--border); border-radius: var(--radius-xl);
  overflow: hidden; background: var(--background);
}
.pv-dash-frame shadcn-sidebar-provider { --sidebar-width: 14rem; }
.pv-dash-logo {
  display: grid; flex-shrink: 0; place-items: center; width: 2rem; height: 2rem;
  border-radius: var(--radius-md); background: var(--sidebar-primary); color: var(--sidebar-primary-foreground);
}
.pv-dash-logo .pv-icon { width: 1rem; height: 1rem; }
.pv-dash-team { display: grid; line-height: var(--leading-tight); min-width: 0; text-align: start; }
.pv-dash-team small { font-size: var(--font-size-xs); color: var(--muted-foreground); }
.pv-dash-bar {
  display: flex; align-items: center; gap: var(--spacing-2); min-width: 0;
  padding: var(--spacing-2) var(--spacing-3); border-block-end: 1px solid var(--border);
}
.pv-dash-bar shadcn-separator { align-self: center; flex-shrink: 0; height: 1rem; }
.pv-dash-bar shadcn-breadcrumb { min-width: 0; flex: 1; }
.pv-dash-scroll { position: relative; height: calc(100% - 3.25rem); overflow: auto; container: dash / inline-size; }
.pv-dash-body { display: flex; flex-direction: column; gap: var(--spacing-4); padding: var(--spacing-4); }
.pv-dash-title { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--spacing-3); }
.pv-dash-stats { display: grid; grid-template-columns: 1fr; gap: var(--spacing-3); }
.pv-dash-main { display: grid; grid-template-columns: 1fr; gap: var(--spacing-3); }
.pv-dash-chart { --chart-height: 14rem; }
.pv-dash-chartbox { display: block; }
/* The chart takes the height the sales list gives the card beside it. */
@container dash (min-width: 46rem) {
  .pv-dash-traffic::part(card) { height: 100%; }
  .pv-dash-traffic shadcn-card-content { flex: 1; min-height: 0; }
  .pv-dash-traffic shadcn-card-content::part(content) { display: flex; flex-direction: column; height: 100%; }
  .pv-dash-chartbox { position: relative; flex: 1; min-height: 14rem; container-type: size; }
  .pv-dash-chart { position: absolute; inset: 0; --chart-height: 100cqh; --chart-aspect-ratio: auto; }
}
.pv-sale { display: flex; align-items: center; gap: var(--spacing-3); padding-block: var(--spacing-2); }
.pv-sale + .pv-sale { border-block-start: 1px solid var(--border); }
.pv-sale-amount { font-weight: var(--font-medium); font-variant-numeric: tabular-nums; }
@container dash (min-width: 30rem) { .pv-dash-stats { grid-template-columns: repeat(2, 1fr); } }
@container dash (min-width: 46rem) { .pv-dash-stats { grid-template-columns: repeat(4, 1fr); } .pv-dash-main { grid-template-columns: 2fr 1fr; } .pv-dash-body { padding: var(--spacing-6); } }
`;

const traffic = {
  labels: months,
  datasets: [
    { key: 'organic', data: [186, 305, 237, 273, 309, 414] },
    { key: 'paid', data: [80, 200, 120, 190, 130, 240] },
    { key: 'referral', data: [40, 90, 70, 110, 95, 150] },
  ],
};
const trafficConfig = {
  organic: { label: 'Organic', color: 'var(--chart-1)' },
  paid: { label: 'Paid', color: 'var(--chart-2)' },
  referral: { label: 'Referral', color: 'var(--chart-3)' },
};
const trafficOptions = { scales: { y: { stacked: true } } };

const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

const stats = [
  ['Revenue', whole.format(45231), '+20.1%', 'up'],
  ['Signups', '+2,350', '+180.1%', 'up'],
  ['Orders', '12,234', '+19%', 'up'],
  ['Refunds', '573', '-4.2%', 'down'],
] as const;

const sales = [
  ['OM', 'Olivia Marsh', 'olivia@harbor.example', 1999],
  ['JL', 'Jackson Lee', 'jackson@harbor.example', 39],
  ['IN', 'Isabella Novak', 'isabella@harbor.example', 299],
  ['WK', 'William Kim', 'will@harbor.example', 99],
  ['SD', 'Sofia Davis', 'sofia@harbor.example', 39],
] as const;

const orders = [
  { id: 'ORD-7421', status: 'Paid', customer: 'Olivia Marsh', plan: 'Team', amount: 1999 },
  { id: 'ORD-7420', status: 'Pending', customer: 'Jackson Lee', plan: 'Solo', amount: 39 },
  { id: 'ORD-7419', status: 'Paid', customer: 'Isabella Novak', plan: 'Scale', amount: 299 },
  { id: 'ORD-7418', status: 'Failed', customer: 'William Kim', plan: 'Team', amount: 99 },
  { id: 'ORD-7417', status: 'Paid', customer: 'Sofia Davis', plan: 'Solo', amount: 39 },
  { id: 'ORD-7416', status: 'Refunded', customer: 'Noah Ferris', plan: 'Team', amount: 499 },
  { id: 'ORD-7415', status: 'Paid', customer: 'Amara Cole', plan: 'Scale', amount: 899 },
  { id: 'ORD-7414', status: 'Pending', customer: 'Ethan Brandt', plan: 'Solo', amount: 39 },
];
const statusVariants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  Paid: 'secondary',
  Pending: 'outline',
  Failed: 'destructive',
  Refunded: 'default',
};

interface Table extends HTMLElement {
  columns: unknown;
  data: unknown;
  rowActions: unknown;
  selectedRowIds: string[];
}

const setUpTable = (element?: Element) => {
  const table = element as Table | undefined;
  if (!table) return;
  table.columns = [
    { accessorKey: 'id', header: 'Order', sortable: true, hideable: false },
    { accessorKey: 'customer', header: 'Customer', sortable: true },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: (value: string) => html`<shadcn-badge variant=${statusVariants[value] ?? 'outline'}>${value}</shadcn-badge>`,
    },
    { accessorKey: 'plan', header: 'Plan' },
    { accessorKey: 'amount', header: 'Amount', sortable: true, align: 'end', cell: (value: number) => money.format(value) },
  ];
  table.data = orders;
  table.rowActions = [
    { id: 'copy', label: 'Copy order ID' },
    { id: 'view', label: 'View order', separator: true },
  ];
  table.selectedRowIds = ['ORD-7419'];
};

/** A narrow box has no room for the labels, so the sidebar starts as a rail of icons. */
const fitSidebar = (element?: Element) => {
  if (!element) return;
  const provider = element.querySelector<HTMLElement & { open: boolean }>('shadcn-sidebar-provider');
  let narrow: boolean | undefined;
  new ResizeObserver(([entry]) => {
    const now = entry.contentRect.width < 720;
    if (now === narrow || !provider) return;
    narrow = now;
    provider.open = !now;
  }).observe(element);
};

const navItem = (name: IconName, label: string, options: { active?: boolean; badge?: string } = {}) =>
  html`<shadcn-sidebar-menu-item>
    <shadcn-sidebar-menu-button ?active=${options.active} tooltip=${label}>${icon(name)}<span>${label}</span></shadcn-sidebar-menu-button>
    ${options.badge ? html`<shadcn-sidebar-menu-badge>${options.badge}</shadcn-sidebar-menu-badge>` : ''}
  </shadcn-sidebar-menu-item>`;

const sidebar = () => html`<shadcn-sidebar collapsible="icon" landmark="navigation" label="Main navigation">
  <shadcn-sidebar-header>
    <shadcn-sidebar-menu>
      <shadcn-sidebar-menu-item>
        <shadcn-dropdown-menu>
          <shadcn-dropdown-menu-trigger>
            <shadcn-sidebar-menu-button size="lg" tooltip="Switch workspace">
              <span class="pv-dash-logo">${icon('layers')}</span>
              <span class="pv-dash-team"><strong>Harbor</strong><small>Team plan</small></span>
            </shadcn-sidebar-menu-button>
          </shadcn-dropdown-menu-trigger>
          <shadcn-dropdown-menu-content>
            <shadcn-dropdown-menu-label>Workspaces</shadcn-dropdown-menu-label>
            <shadcn-dropdown-menu-item>Harbor</shadcn-dropdown-menu-item>
            <shadcn-dropdown-menu-item>Side projects</shadcn-dropdown-menu-item>
          </shadcn-dropdown-menu-content>
        </shadcn-dropdown-menu>
      </shadcn-sidebar-menu-item>
    </shadcn-sidebar-menu>
  </shadcn-sidebar-header>
  <shadcn-sidebar-content>
    <shadcn-sidebar-group>
      <shadcn-sidebar-group-label>Platform</shadcn-sidebar-group-label>
      <shadcn-sidebar-group-content>
        <shadcn-sidebar-menu>
          ${navItem('grid', 'Overview', { active: true })} ${navItem('inbox', 'Inbox', { badge: '12' })}
          ${navItem('chart', 'Reports')} ${navItem('card', 'Billing')}
        </shadcn-sidebar-menu>
      </shadcn-sidebar-group-content>
    </shadcn-sidebar-group>
    <shadcn-sidebar-group>
      <shadcn-sidebar-group-label>Projects</shadcn-sidebar-group-label>
      <shadcn-sidebar-group-content>
        <shadcn-sidebar-menu>
          ${navItem('folder', 'Harbor redesign')} ${navItem('folder', 'Mobile app')} ${navItem('folder', 'Help center')}
        </shadcn-sidebar-menu>
      </shadcn-sidebar-group-content>
    </shadcn-sidebar-group>
  </shadcn-sidebar-content>
  <shadcn-sidebar-footer>
    <shadcn-sidebar-menu>
      <shadcn-sidebar-menu-item>
        <shadcn-dropdown-menu>
          <shadcn-dropdown-menu-trigger>
            <shadcn-sidebar-menu-button size="lg" tooltip="Account">
              <shadcn-avatar size="sm"><shadcn-avatar-fallback>MO</shadcn-avatar-fallback></shadcn-avatar>
              <span class="pv-dash-team"><strong>Maya Ortiz</strong><small>maya@harbor.example</small></span>
            </shadcn-sidebar-menu-button>
          </shadcn-dropdown-menu-trigger>
          <shadcn-dropdown-menu-content>
            <shadcn-dropdown-menu-item>Account</shadcn-dropdown-menu-item>
            <shadcn-dropdown-menu-item>Billing</shadcn-dropdown-menu-item>
            <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
            <shadcn-dropdown-menu-item>Sign out</shadcn-dropdown-menu-item>
          </shadcn-dropdown-menu-content>
        </shadcn-dropdown-menu>
      </shadcn-sidebar-menu-item>
    </shadcn-sidebar-menu>
  </shadcn-sidebar-footer>
  <shadcn-sidebar-rail></shadcn-sidebar-rail>
</shadcn-sidebar>`;

const statCard = ([label, value, note, direction]: (typeof stats)[number]) => html`<shadcn-card class="pv-dash-stat" size="sm">
  <shadcn-card-header>
    <shadcn-card-description>${label}</shadcn-card-description>
    <shadcn-card-action><shadcn-badge variant=${direction === 'up' ? 'secondary' : 'outline'}>${note}</shadcn-badge></shadcn-card-action>
  </shadcn-card-header>
  <shadcn-card-content>
    <div class="pv-stack pv-stack-tight">
      <span class="pv-figure">${value}</span>
      <span class="pv-muted pv-small">Compared with last month</span>
    </div>
  </shadcn-card-content>
</shadcn-card>`;

const page = () => html`<div class="pv-dash-body">
  <div class="pv-dash-title">
    <div>
      <h1 class="pv-heading">Overview</h1>
      <span class="pv-muted">Sales and traffic for the last six months.</span>
    </div>
    <div class="pv-row">
      <shadcn-toggle-group value="6m" variant="outline" size="sm" aria-label="Period">
        <shadcn-toggle-group-item value="1m">1M</shadcn-toggle-group-item>
        <shadcn-toggle-group-item value="6m">6M</shadcn-toggle-group-item>
        <shadcn-toggle-group-item value="1y">1Y</shadcn-toggle-group-item>
      </shadcn-toggle-group>
      <shadcn-button size="sm">${icon('download', 'inline-start')}Export</shadcn-button>
    </div>
  </div>
  <div class="pv-dash-stats">${stats.map(statCard)}</div>
  <div class="pv-dash-main">
    <shadcn-card class="pv-dash-traffic">
      <shadcn-card-header>
        <shadcn-card-title>Traffic</shadcn-card-title>
        <shadcn-card-description>Visits by channel</shadcn-card-description>
      </shadcn-card-header>
      <shadcn-card-content>
        <div class="pv-dash-chartbox"><shadcn-chart class="pv-dash-chart" type="area" grid="dashed" aria-label="Visits by channel" .data=${traffic} .config=${trafficConfig} .options=${trafficOptions}>
          <shadcn-chart-legend vertical-align="top"></shadcn-chart-legend>
        </shadcn-chart></div>
      </shadcn-card-content>
    </shadcn-card>
    <shadcn-card>
      <shadcn-card-header>
        <shadcn-card-title>Recent sales</shadcn-card-title>
        <shadcn-card-description>265 sales this month</shadcn-card-description>
      </shadcn-card-header>
      <shadcn-card-content>
        ${sales.map(
          ([initials, name, email, amount]) => html`<div class="pv-sale">
            <shadcn-avatar size="sm"><shadcn-avatar-fallback>${initials}</shadcn-avatar-fallback></shadcn-avatar>
            <div class="pv-grow"><div class="pv-strong pv-truncate">${name}</div><div class="pv-muted pv-small pv-truncate">${email}</div></div>
            <span class="pv-sale-amount">+${money.format(amount)}</span>
          </div>`,
        )}
      </shadcn-card-content>
    </shadcn-card>
  </div>
  <shadcn-card>
    <shadcn-card-header>
      <shadcn-card-title>Orders</shadcn-card-title>
      <shadcn-card-description>The latest orders across all plans.</shadcn-card-description>
    </shadcn-card-header>
    <shadcn-card-content>
      <shadcn-data-table ${ref(setUpTable)} aria-label="Orders" page-size="5" selectable filter-placeholder="Filter orders"></shadcn-data-table>
    </shadcn-card-content>
  </shadcn-card>
</div>`;

export function renderDashboard(): TemplateResult {
  return html`${styleTag(baseStyles + dashboardStyles)}
    <div class="pv pv-dashboard">
      <div class="pv-page">
        <div class="pv-dash-frame" ${ref(fitSidebar)}>
          <shadcn-sidebar-provider contained mobile-breakpoint="0" shortcut="">
            ${sidebar()}
            <shadcn-sidebar-inset>
              <header class="pv-dash-bar">
                <shadcn-sidebar-trigger></shadcn-sidebar-trigger>
                <shadcn-separator orientation="vertical"></shadcn-separator>
                <shadcn-breadcrumb>
                  <shadcn-breadcrumb-list>
                    <shadcn-breadcrumb-item><shadcn-breadcrumb-link href="#harbor">Harbor</shadcn-breadcrumb-link></shadcn-breadcrumb-item>
                    <shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>
                    <shadcn-breadcrumb-item><shadcn-breadcrumb-page>Overview</shadcn-breadcrumb-page></shadcn-breadcrumb-item>
                  </shadcn-breadcrumb-list>
                </shadcn-breadcrumb>
                <shadcn-button variant="ghost" size="icon" aria-label="Notifications">${icon('bell')}</shadcn-button>
              </header>
              <div class="pv-dash-scroll">${page()}</div>
            </shadcn-sidebar-inset>
          </shadcn-sidebar-provider>
        </div>
      </div>
    </div>`;
}
