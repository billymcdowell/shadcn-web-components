import { html, type TemplateResult } from 'lit';
import { createToastManager } from '../../../src/index.js';
import { icon } from './icons.js';
import { card, money, months } from './shared.js';
import { baseStyles, styleTag } from './styles.js';

const cardStyles = `
.pv-wall { columns: 19rem; column-gap: var(--spacing-4); }
.pv-wall > * { display: block; break-inside: avoid; margin-block-end: var(--spacing-4); }
.pv-wall shadcn-chart { --chart-height: 10rem; }
.pv-wall shadcn-calendar { margin-inline: auto; }
.pv-pair { display: grid; grid-template-columns: 1fr 1fr; gap: var(--spacing-2); }
.pv-bars { display: flex; flex-wrap: wrap; align-items: center; gap: var(--spacing-2); }
.pv-choice-list { display: flex; flex-direction: column; gap: var(--spacing-2); width: 100%; }
/* A chosen card is tinted, and the muted text of the default theme falls under 4.5:1 on that tint. */
.pv-choice-list shadcn-field-description::part(description) { color: var(--foreground); }
.pv-option { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--spacing-3); }
.pv-option > :first-child { min-width: 0; }
.pv-members { display: flex; flex-direction: column; }
.pv-member { display: flex; align-items: center; gap: var(--spacing-3); padding-block: var(--spacing-2); }
.pv-member + .pv-member { border-block-start: 1px solid var(--border); }
.pv-code-lines { margin: 0; font-family: var(--font-mono); font-size: var(--font-size-xs); line-height: var(--leading-relaxed); }
.pv-shortcuts { display: grid; grid-template-columns: 1fr auto; gap: var(--spacing-2) var(--spacing-3); align-items: center; }
.pv-total { font-weight: var(--font-semibold); }
.pv-end { text-align: end; }
shadcn-table { font-variant-numeric: tabular-nums; }
.pv-nowrap { flex-wrap: nowrap; }
.pv-line { height: 1rem; }
.pv-short { width: 65%; }
`;

const revenue = {
  labels: months,
  datasets: [{ key: 'revenue', data: [18600, 30500, 23700, 27300, 20900, 34200] }],
};
const revenueConfig = { revenue: { label: 'Revenue', color: 'var(--chart-1)' } };

const visitors = {
  labels: months,
  datasets: [
    { key: 'desktop', data: [186, 305, 237, 273, 309, 414] },
    { key: 'mobile', data: [80, 200, 120, 190, 130, 240] },
  ],
};
const visitorConfig = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
};
const visitorOptions = { scales: { y: { stacked: true } } };

const sources = {
  labels: ['search', 'direct', 'social', 'email', 'referral'],
  datasets: [{ label: 'Visits', data: [4120, 2780, 1860, 1240, 870] }],
};
const sourceConfig = {
  search: { label: 'Search' },
  direct: { label: 'Direct' },
  social: { label: 'Social' },
  email: { label: 'Email' },
  referral: { label: 'Referral' },
};

const toasts = createToastManager();

const showLimit = (event: Event) => {
  const slider = event.currentTarget as HTMLElement & { value: number };
  const output = slider.closest('shadcn-card')?.querySelector('output');
  if (output) output.textContent = `$${(Number(slider.value) * 100).toLocaleString('en-US')}`;
};

const publish = () => {
  const id = toasts('Release 2.4.0 published', {
    description: 'It is live for everyone in about a minute.',
    actionProps: { children: 'Undo', onClick: () => toasts.close(id) },
  });
};

const revenueCard = () =>
  card(
    'Revenue',
    html`<div class="pv-stack">
      <div class="pv-between">
        <span class="pv-figure">${money.format(155200).slice(0, -3)}</span>
        <shadcn-badge variant="secondary">+12.4%</shadcn-badge>
      </div>
      <shadcn-chart type="bar" aria-label="Revenue by month" .data=${revenue} .config=${revenueConfig}>
        <shadcn-chart-legend hidden></shadcn-chart-legend>
      </shadcn-chart>
    </div>`,
    { description: 'January to June', footer: html`<span class="pv-muted">Up on the previous six months.</span>` },
  );

const buttonsCard = () =>
  card(
    'Actions',
    html`<div class="pv-stack">
      <div class="pv-bars">
        <shadcn-button>Save changes</shadcn-button>
        <shadcn-button variant="secondary">Secondary</shadcn-button>
        <shadcn-button variant="outline">Outline</shadcn-button>
        <shadcn-button variant="ghost">Ghost</shadcn-button>
        <shadcn-button variant="link">Link</shadcn-button>
        <shadcn-button variant="destructive">Delete</shadcn-button>
        <shadcn-button disabled>Disabled</shadcn-button>
      </div>
      <div class="pv-bars">
        <shadcn-button size="xs" variant="outline">Extra small</shadcn-button>
        <shadcn-button size="sm" variant="outline">Small</shadcn-button>
        <shadcn-button variant="outline">Default</shadcn-button>
        <shadcn-button size="lg" variant="outline">Large</shadcn-button>
      </div>
      <div class="pv-bars">
        <shadcn-button size="icon-xs" variant="secondary" aria-label="Add, extra small">${icon('plus')}</shadcn-button>
        <shadcn-button size="icon-sm" variant="secondary" aria-label="Add, small">${icon('plus')}</shadcn-button>
        <shadcn-button size="icon" variant="secondary" aria-label="Add">${icon('plus')}</shadcn-button>
        <shadcn-button size="icon-lg" variant="secondary" aria-label="Add, large">${icon('plus')}</shadcn-button>
        <shadcn-button variant="outline">${icon('download', 'inline-start')}Export</shadcn-button>
        <shadcn-button>Continue${icon('arrowRight', 'inline-end')}</shadcn-button>
      </div>
      <shadcn-button-group aria-label="Range">
        <shadcn-button variant="outline">Day</shadcn-button>
        <shadcn-button variant="outline">Week</shadcn-button>
        <shadcn-button variant="outline">Month</shadcn-button>
      </shadcn-button-group>
    </div>`,
    { description: 'Every variant and size' },
  );

const signInCard = () =>
  card(
    'Sign in',
    html`<form class="pv-stack" @submit=${(event: Event) => event.preventDefault()}>
      <shadcn-field label="Email">
        <shadcn-input type="email" name="email" value="maya@fieldnote.example" autocomplete="email"></shadcn-input>
      </shadcn-field>
      <shadcn-field data-invalid="true">
        <shadcn-field-label>Password</shadcn-field-label>
        <shadcn-input type="password" name="password" value="hunter2" aria-invalid="true" autocomplete="current-password"></shadcn-input>
        <shadcn-field-error>Use at least 12 characters.</shadcn-field-error>
      </shadcn-field>
      <shadcn-checkbox name="remember" checked>Keep me signed in</shadcn-checkbox>
      <shadcn-button type="submit">Sign in</shadcn-button>
      <shadcn-button variant="outline" type="button">Continue with single sign-on</shadcn-button>
    </form>`,
    {
      description: 'Use your work email.',
      action: html`<shadcn-button variant="link" size="sm">Create account</shadcn-button>`,
    },
  );

const projectCard = () =>
  card(
    'Project settings',
    html`<div class="pv-stack">
      <shadcn-field label="Project name">
        <shadcn-input name="name" value="Harbor redesign"></shadcn-input>
      </shadcn-field>
      <shadcn-field label="Address">
        <shadcn-input-group>
          <shadcn-input-group-addon><shadcn-input-group-text>https://</shadcn-input-group-text></shadcn-input-group-addon>
          <shadcn-input-group-input aria-label="Address" value="harbor"></shadcn-input-group-input>
          <shadcn-input-group-addon align="inline-end"><shadcn-input-group-text>.example.app</shadcn-input-group-text></shadcn-input-group-addon>
        </shadcn-input-group>
      </shadcn-field>
      <shadcn-field label="Description" helper="Shown on the project page." data-invalid="true">
        <shadcn-textarea name="description" value="Too short" aria-invalid="true"></shadcn-textarea>
      </shadcn-field>
      <shadcn-field label="Owner">
        <shadcn-input value="Maya Ortiz" disabled></shadcn-input>
      </shadcn-field>
    </div>`,
    { description: 'Names and addresses.' },
  );

const assignCard = () =>
  card(
    'Assign issue',
    html`<div class="pv-stack">
      <shadcn-field label="Status">
        <shadcn-select value="progress" aria-label="Status">
          <shadcn-select-trigger></shadcn-select-trigger>
          <shadcn-select-content>
            <shadcn-select-group>
              <shadcn-select-label>Status</shadcn-select-label>
              <shadcn-select-item value="backlog">Backlog</shadcn-select-item>
              <shadcn-select-item value="progress">In progress</shadcn-select-item>
              <shadcn-select-item value="review">In review</shadcn-select-item>
              <shadcn-select-item value="done">Done</shadcn-select-item>
            </shadcn-select-group>
          </shadcn-select-content>
        </shadcn-select>
      </shadcn-field>
      <shadcn-field label="Assignee">
        <shadcn-combobox placeholder="Search people" aria-label="Assignee">
          <shadcn-combobox-input show-clear></shadcn-combobox-input>
          <shadcn-combobox-content>
            <shadcn-combobox-empty>No one found.</shadcn-combobox-empty>
            <shadcn-combobox-list>
              <shadcn-combobox-item value="maya">Maya Ortiz</shadcn-combobox-item>
              <shadcn-combobox-item value="jonas">Jonas Held</shadcn-combobox-item>
              <shadcn-combobox-item value="priya">Priya Raman</shadcn-combobox-item>
              <shadcn-combobox-item value="tomas" disabled>Tomas Beck (away)</shadcn-combobox-item>
            </shadcn-combobox-list>
          </shadcn-combobox-content>
        </shadcn-combobox>
      </shadcn-field>
      <shadcn-field label="Labels">
        <shadcn-combobox multiple placeholder="Add a label">
          <shadcn-combobox-chips>
            <shadcn-combobox-chips-input aria-label="Labels"></shadcn-combobox-chips-input>
          </shadcn-combobox-chips>
          <shadcn-combobox-content>
            <shadcn-combobox-empty>No label found.</shadcn-combobox-empty>
            <shadcn-combobox-list>
              <shadcn-combobox-item value="bug">bug</shadcn-combobox-item>
              <shadcn-combobox-item value="design">design</shadcn-combobox-item>
              <shadcn-combobox-item value="docs">docs</shadcn-combobox-item>
            </shadcn-combobox-list>
          </shadcn-combobox-content>
        </shadcn-combobox>
      </shadcn-field>
    </div>`,
    { description: 'Pick a status, a person and labels.' },
  );

const budgetCard = () =>
  card(
    'Budget alert',
    html`<div class="pv-stack">
      <div class="pv-between">
        <shadcn-label for="pv-budget">Monthly limit</shadcn-label>
        <output class="pv-figure" for="pv-budget">$2,500</output>
      </div>
      <shadcn-slider id="pv-budget" value="25" aria-label="Monthly limit" @input=${showLimit}></shadcn-slider>
      <div class="pv-between pv-muted pv-small pv-nums"><span>$0</span><span>$10,000</span></div>
      <shadcn-slider value="30,70" step="5" thumb-labels="Lowest alert, Highest alert" aria-label="Alert range"></shadcn-slider>
      <shadcn-switch checked>Email me at 80% of the limit</shadcn-switch>
    </div>`,
    {
      description: 'Get a warning before you overspend.',
      footer: html`<shadcn-button class="pv-full">Save limit</shadcn-button>`,
    },
  );

const notificationsCard = () =>
  card(
    'Notifications',
    html`<div class="pv-stack">
      <div class="pv-option">
        <div><div class="pv-strong">Comments</div><div class="pv-muted">When someone replies to you.</div></div>
        <shadcn-switch checked aria-label="Comments"></shadcn-switch>
      </div>
      <div class="pv-option">
        <div><div class="pv-strong">Deploys</div><div class="pv-muted">When a release finishes.</div></div>
        <shadcn-switch aria-label="Deploys"></shadcn-switch>
      </div>
      <div class="pv-option">
        <div><div class="pv-strong">Billing</div><div class="pv-muted">Managed by your admin.</div></div>
        <shadcn-switch checked disabled aria-label="Billing"></shadcn-switch>
      </div>
      <shadcn-separator></shadcn-separator>
      <shadcn-checkbox indeterminate>Weekly digest topics</shadcn-checkbox>
      <div class="pv-stack pv-stack-tight">
        <shadcn-checkbox checked>Product news</shadcn-checkbox>
        <shadcn-checkbox>Security notices</shadcn-checkbox>
        <shadcn-checkbox aria-invalid="true">Accept the terms</shadcn-checkbox>
      </div>
    </div>`,
    { description: 'Choose what reaches your inbox.' },
  );

const planCard = () =>
  card(
    'Choose a plan',
    html`<div class="pv-stack">
      <shadcn-toggle-group value="monthly" aria-label="Billing period" variant="outline" class="pv-full">
        <shadcn-toggle-group-item value="monthly">Monthly</shadcn-toggle-group-item>
        <shadcn-toggle-group-item value="yearly">Yearly</shadcn-toggle-group-item>
      </shadcn-toggle-group>
      <shadcn-radio-group name="plan" value="team" aria-label="Plan" class="pv-choice-list">
        ${[
          ['solo', 'Solo', 'One seat, all features.', '$9'],
          ['team', 'Team', 'Up to 20 seats and roles.', '$24'],
          ['scale', 'Scale', 'Unlimited seats and audit logs.', '$79'],
        ].map(
          ([value, name, text, price]) => html`<shadcn-field-label>
            <shadcn-field orientation="horizontal">
              <shadcn-field-content>
                <shadcn-field-title>${name}<span class="pv-nums"> ${price}</span></shadcn-field-title>
                <shadcn-field-description>${text}</shadcn-field-description>
              </shadcn-field-content>
              <shadcn-radio value=${value}></shadcn-radio>
            </shadcn-field>
          </shadcn-field-label>`,
        )}
      </shadcn-radio-group>
    </div>`,
    { description: 'Change it whenever you like.', footer: html`<shadcn-button class="pv-full">Continue</shadcn-button>` },
  );

const reportsCard = () =>
  card(
    'Reports',
    html`<shadcn-tabs value="overview">
      <shadcn-tabs-list aria-label="Report">
        <shadcn-tabs-trigger value="overview">Overview</shadcn-tabs-trigger>
        <shadcn-tabs-trigger value="exports">Exports</shadcn-tabs-trigger>
        <shadcn-tabs-trigger value="archive" disabled>Archive</shadcn-tabs-trigger>
      </shadcn-tabs-list>
      <shadcn-tabs-content value="overview">
        <div class="pv-pair">
          <div class="pv-tile"><span class="pv-eyebrow">Active</span><span class="pv-figure">1,284</span><span class="pv-muted pv-small">+38 this week</span></div>
          <div class="pv-tile"><span class="pv-eyebrow">Churned</span><span class="pv-figure">23</span><span class="pv-muted pv-small">-4 this week</span></div>
        </div>
      </shadcn-tabs-content>
      <shadcn-tabs-content value="exports">
        <p class="pv-muted">Scheduled exports run every Monday at 06:00.</p>
      </shadcn-tabs-content>
    </shadcn-tabs>`,
    {
      description: 'Pick a view.',
      action: html`<shadcn-toggle-group type="multiple" variant="outline" size="sm" spacing="0" aria-label="Series">
        <shadcn-toggle-group-item value="new" aria-label="New users">${icon('userPlus')}</shadcn-toggle-group-item>
        <shadcn-toggle-group-item value="paid" aria-label="Paid users">${icon('card')}</shadcn-toggle-group-item>
      </shadcn-toggle-group>`,
    },
  );

const calendarCard = () =>
  card(
    'Schedule a call',
    html`<div class="pv-stack">
      <shadcn-calendar value="2026-06-18" month="2026-06" aria-label="Call date"></shadcn-calendar>
    </div>`,
    {
      description: 'Thursday, June 18',
      footer: html`<div class="pv-between pv-full"><span class="pv-muted pv-nums">10:30 to 11:00</span><shadcn-button size="sm">Book</shadcn-button></div>`,
    },
  );

const visitorsCard = () =>
  card(
    'Visitors',
    html`<shadcn-chart type="area" grid="dashed" aria-label="Visitors by device" .data=${visitors} .config=${visitorConfig} .options=${visitorOptions}>
      <shadcn-chart-tooltip indicator="dot"></shadcn-chart-tooltip>
      <shadcn-chart-legend vertical-align="top"></shadcn-chart-legend>
    </shadcn-chart>`,
    { description: 'Desktop and mobile, by month.' },
  );

const sourcesCard = () =>
  card(
    'Traffic sources',
    html`<shadcn-chart type="doughnut" aria-label="Visits by source" .data=${sources} .config=${sourceConfig}>
      <shadcn-chart-legend></shadcn-chart-legend>
    </shadcn-chart>`,
    { description: 'Where visits came from this month.' },
  );

const usageCard = () =>
  card(
    'Storage',
    html`<div class="pv-stack">
      <div class="pv-figure">72.4 <span class="pv-muted pv-small">of 100 GB</span></div>
      <shadcn-progress value="72" value-text="72 percent used">
        <shadcn-progress-label>Used</shadcn-progress-label>
        <shadcn-progress-value></shadcn-progress-value>
      </shadcn-progress>
      <shadcn-progress value="3" max="10" value-text="3 of 10 files">
        <shadcn-progress-label>Importing</shadcn-progress-label>
        <shadcn-progress-value></shadcn-progress-value>
      </shadcn-progress>
      <shadcn-progress indeterminate aria-label="Syncing"></shadcn-progress>
    </div>`,
    { description: 'Counts photos, files and backups.' },
  );

const invoices = [
  ['INV-1041', 'Paid', 'secondary', 'Card', 250],
  ['INV-1042', 'Pending', 'outline', 'Transfer', 150],
  ['INV-1043', 'Overdue', 'destructive', 'Card', 350],
  ['INV-1044', 'Paid', 'secondary', 'Transfer', 450],
] as const;

const invoicesCard = () =>
  card(
    'Invoices',
    html`<shadcn-table>
      <shadcn-table-header>
        <shadcn-table-row>
          <shadcn-table-head>Invoice</shadcn-table-head>
          <shadcn-table-head>Status</shadcn-table-head>
          <shadcn-table-head class="pv-end">Amount</shadcn-table-head>
        </shadcn-table-row>
      </shadcn-table-header>
      <shadcn-table-body>
        ${invoices.map(
          ([id, status, variant, , amount], row) => html`<shadcn-table-row ?selected=${row === 1}>
            <shadcn-table-cell>${id}</shadcn-table-cell>
            <shadcn-table-cell><shadcn-badge variant=${variant}>${status}</shadcn-badge></shadcn-table-cell>
            <shadcn-table-cell class="pv-end">${money.format(amount)}</shadcn-table-cell>
          </shadcn-table-row>`,
        )}
      </shadcn-table-body>
      <shadcn-table-footer>
        <shadcn-table-row>
          <shadcn-table-cell colspan="2">Total</shadcn-table-cell>
          <shadcn-table-cell class="pv-end">${money.format(1200)}</shadcn-table-cell>
        </shadcn-table-row>
      </shadcn-table-footer>
    </shadcn-table>`,
    { description: 'The last four.' },
  );

const members = [
  ['MO', 'Maya Ortiz', 'maya@fieldnote.example', 'Owner'],
  ['JH', 'Jonas Held', 'jonas@fieldnote.example', 'Admin'],
  ['PR', 'Priya Raman', 'priya@fieldnote.example', 'Member'],
];

const teamCard = () =>
  card(
    'Team',
    html`<div class="pv-stack">
      <div class="pv-between">
        <shadcn-avatar-group aria-label="Team members">
          <shadcn-avatar><shadcn-avatar-fallback>M</shadcn-avatar-fallback></shadcn-avatar>
          <shadcn-avatar><shadcn-avatar-fallback>J</shadcn-avatar-fallback></shadcn-avatar>
          <shadcn-avatar><shadcn-avatar-fallback>P</shadcn-avatar-fallback></shadcn-avatar>
          <shadcn-avatar-group-count>+5</shadcn-avatar-group-count>
        </shadcn-avatar-group>
        <shadcn-dialog>
          <shadcn-dialog-trigger><shadcn-button variant="outline" size="sm">${icon('userPlus', 'inline-start')}Invite</shadcn-button></shadcn-dialog-trigger>
          <shadcn-dialog-content>
            <shadcn-dialog-header>
              <shadcn-dialog-title>Invite people</shadcn-dialog-title>
              <shadcn-dialog-description>They get an email with a link to join this workspace.</shadcn-dialog-description>
            </shadcn-dialog-header>
            <shadcn-input type="email" aria-label="Email address" placeholder="name@company.example"></shadcn-input>
            <shadcn-dialog-footer>
              <shadcn-dialog-close><shadcn-button variant="outline">Cancel</shadcn-button></shadcn-dialog-close>
              <shadcn-button>Send invite</shadcn-button>
            </shadcn-dialog-footer>
          </shadcn-dialog-content>
        </shadcn-dialog>
      </div>
      <div class="pv-members">
        ${members.map(
          ([initials, name, email, role]) => html`<div class="pv-member">
            <shadcn-avatar size="sm"><shadcn-avatar-fallback>${initials}</shadcn-avatar-fallback></shadcn-avatar>
            <div class="pv-grow"><div class="pv-strong pv-truncate">${name}</div><div class="pv-muted pv-small pv-truncate">${email}</div></div>
            <shadcn-badge variant="outline">${role}</shadcn-badge>
          </div>`,
        )}
      </div>
    </div>`,
    { description: '8 people have access.' },
  );

const statusCard = () =>
  card(
    'Service status',
    html`<div class="pv-stack">
      <shadcn-alert role="status">
        ${icon('checkCircle')}
        <shadcn-alert-title>All systems operational</shadcn-alert-title>
        <shadcn-alert-description>The last incident ended 12 days ago.</shadcn-alert-description>
      </shadcn-alert>
      <shadcn-alert variant="destructive" role="status">
        ${icon('alert')}
        <shadcn-alert-title>Payment failed</shadcn-alert-title>
        <shadcn-alert-description>Update your card to keep the Team plan.</shadcn-alert-description>
      </shadcn-alert>
    </div>`,
    { description: 'Updated a minute ago.' },
  );

const emptyCard = () =>
  card(
    'Webhooks',
    html`<shadcn-empty>
      <shadcn-empty-header>
        <shadcn-empty-media variant="icon">${icon('bolt')}</shadcn-empty-media>
        <shadcn-empty-title>No webhooks yet</shadcn-empty-title>
        <shadcn-empty-description>Send events to your own server when something changes.</shadcn-empty-description>
      </shadcn-empty-header>
      <shadcn-empty-content><shadcn-button size="sm">Add webhook</shadcn-button></shadcn-empty-content>
    </shadcn-empty>`,
    { description: 'Notify other systems.' },
  );

const loadingCard = () =>
  card(
    'Latest activity',
    html`<div class="pv-stack" aria-busy="true">
      ${[100, 72, 88].map(
        () => html`<div class="pv-row pv-nowrap">
          <shadcn-skeleton variant="avatar"></shadcn-skeleton>
          <div class="pv-stack pv-stack-tight pv-grow"><shadcn-skeleton class="pv-line"></shadcn-skeleton><shadcn-skeleton class="pv-line pv-short"></shadcn-skeleton></div>
        </div>`,
      )}
    </div>`,
    { description: 'Loading' },
  );

const faqCard = () =>
  card(
    'Billing questions',
    html`<shadcn-accordion collapsible heading-level="3" value="invoices">
      <shadcn-accordion-item value="invoices">
        <shadcn-accordion-trigger>Where are my invoices?</shadcn-accordion-trigger>
        <shadcn-accordion-content>Every invoice is under Settings, then Billing. <a class="pv-link" href="#billing">Open billing</a>.</shadcn-accordion-content>
      </shadcn-accordion-item>
      <shadcn-accordion-item value="cancel">
        <shadcn-accordion-trigger>Can I cancel at any time?</shadcn-accordion-trigger>
        <shadcn-accordion-content>Yes. You keep access until the end of the period you paid for.</shadcn-accordion-content>
      </shadcn-accordion-item>
      <shadcn-accordion-item value="tax" disabled>
        <shadcn-accordion-trigger>Tax receipts (unavailable)</shadcn-accordion-trigger>
        <shadcn-accordion-content>Not offered yet.</shadcn-accordion-content>
      </shadcn-accordion-item>
    </shadcn-accordion>`,
    { description: 'Quick answers.' },
  );

const toolbarCard = () =>
  card(
    'Toolbar',
    html`<shadcn-tooltip-provider delay="200">
      <div class="pv-stack">
        <div class="pv-bars">
          ${(
            [
              ['star', 'Star this project'],
              ['share', 'Share'],
              ['copy', 'Copy link'],
              ['trash', 'Move to trash'],
            ] as const
          ).map(
            ([name, label]) => html`<shadcn-tooltip>
              <shadcn-tooltip-trigger><shadcn-button variant="outline" size="icon" aria-label=${label}>${icon(name)}</shadcn-button></shadcn-tooltip-trigger>
              <shadcn-tooltip-content>${label}</shadcn-tooltip-content>
            </shadcn-tooltip>`,
          )}
        </div>
        <div class="pv-bars">
          <shadcn-dropdown-menu>
            <shadcn-dropdown-menu-trigger><shadcn-button variant="outline">Options</shadcn-button></shadcn-dropdown-menu-trigger>
            <shadcn-dropdown-menu-content>
              <shadcn-dropdown-menu-group>
                <shadcn-dropdown-menu-label>Project</shadcn-dropdown-menu-label>
                <shadcn-dropdown-menu-item>Rename<shadcn-dropdown-menu-shortcut>F2</shadcn-dropdown-menu-shortcut></shadcn-dropdown-menu-item>
                <shadcn-dropdown-menu-item>Duplicate<shadcn-dropdown-menu-shortcut>Ctrl D</shadcn-dropdown-menu-shortcut></shadcn-dropdown-menu-item>
              </shadcn-dropdown-menu-group>
              <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
              <shadcn-dropdown-menu-checkbox-item checked>Show archived</shadcn-dropdown-menu-checkbox-item>
              <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
              <shadcn-dropdown-menu-item variant="destructive">Delete project</shadcn-dropdown-menu-item>
            </shadcn-dropdown-menu-content>
          </shadcn-dropdown-menu>
          <shadcn-popover>
            <shadcn-popover-trigger><shadcn-button variant="outline">Details</shadcn-button></shadcn-popover-trigger>
            <shadcn-popover-content align="start">
              <shadcn-popover-header>
                <shadcn-popover-title>Dimensions</shadcn-popover-title>
                <shadcn-popover-description>Set the size of the canvas.</shadcn-popover-description>
              </shadcn-popover-header>
              <shadcn-input aria-label="Width" value="1280"></shadcn-input>
              <shadcn-input aria-label="Height" value="720"></shadcn-input>
            </shadcn-popover-content>
          </shadcn-popover>
          <shadcn-hover-card>
            <shadcn-hover-card-trigger><a class="pv-link" href="#maya">@maya</a></shadcn-hover-card-trigger>
            <shadcn-hover-card-content>
              <div class="pv-strong">Maya Ortiz</div>
              <p class="pv-muted">Owns the Harbor redesign. Joined in March.</p>
            </shadcn-hover-card-content>
          </shadcn-hover-card>
        </div>
      </div>
    </shadcn-tooltip-provider>`,
    { description: 'Hover, focus or press.' },
  );

const shortcutsCard = () =>
  card(
    'Shortcuts',
    html`<div class="pv-stack">
      <div class="pv-shortcuts">
        <span>Command menu</span><shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>K</shadcn-kbd></shadcn-kbd-group>
        <span>New issue</span><shadcn-kbd>C</shadcn-kbd>
        <span>Toggle sidebar</span><shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>B</shadcn-kbd></shadcn-kbd-group>
      </div>
      <shadcn-code-block>
        <shadcn-code-block-header>
          <shadcn-code-block-title>Terminal</shadcn-code-block-title>
          <shadcn-code-block-actions><shadcn-code-block-copy-button></shadcn-code-block-copy-button></shadcn-code-block-actions>
        </shadcn-code-block-header>
        <shadcn-code-block-content><pre>npm install @fieldnote/cli
fieldnote init --team harbor</pre></shadcn-code-block-content>
      </shadcn-code-block>
      <p class="pv-muted">Run <code class="pv-mono">fieldnote sync</code> to pull the latest notes.</p>
    </div>`,
    { description: 'Keys and commands.' },
  );

const releaseCard = () =>
  card(
    'Release 2.4.0',
    html`<div class="pv-stack">
      <div class="pv-bars">
        <shadcn-badge>Latest</shadcn-badge>
        <shadcn-badge variant="secondary">${icon('check', 'inline-start')}Verified</shadcn-badge>
        <shadcn-badge variant="outline">Stable</shadcn-badge>
        <shadcn-badge variant="destructive">Breaking</shadcn-badge>
        <shadcn-badge variant="ghost">Draft</shadcn-badge>
        <shadcn-badge href="#changelog">Changelog${icon('arrowUpRight', 'inline-end')}</shadcn-badge>
      </div>
      <div class="pv-bars">
        <shadcn-badge variant="secondary"><shadcn-spinner decorative data-icon="inline-start"></shadcn-spinner>Building</shadcn-badge>
        <shadcn-spinner size="sm"></shadcn-spinner>
        <span class="pv-muted pv-nums">Step 3 of 5</span>
      </div>
      <shadcn-toaster position="bottom-right" .manager=${toasts}></shadcn-toaster>
    </div>`,
    {
      description: 'Ready to publish.',
      footer: html`<shadcn-button class="pv-full" @click=${publish}>Publish release</shadcn-button>`,
    },
  );

export function renderCards(): TemplateResult {
  return html`${styleTag(baseStyles + cardStyles)}
    <div class="pv pv-cards">
      <div class="pv-page">
        <div class="pv-wall">
          ${revenueCard()} ${buttonsCard()} ${signInCard()} ${assignCard()} ${budgetCard()} ${visitorsCard()}
          ${notificationsCard()} ${planCard()} ${invoicesCard()} ${calendarCard()} ${reportsCard()} ${sourcesCard()}
          ${teamCard()} ${usageCard()} ${projectCard()} ${statusCard()} ${emptyCard()} ${faqCard()} ${toolbarCard()}
          ${shortcutsCard()} ${releaseCard()} ${loadingCard()}
        </div>
      </div>
    </div>`;
}
