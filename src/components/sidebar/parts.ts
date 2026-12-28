/** Everything around the menu: the controls that toggle, the areas and the groups. */
import { ContextConsumer } from '@lit/context';
import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, query } from 'lit/decorators.js';
import '../button/button.js';
import { customElement, defineElements } from '../_internal/define.js';
import { panelLeftIcon } from '../_internal/icons.js';
import { closestOfType } from '../_internal/focus.js';
import { NamingController, ownPart } from '../_internal/naming.js';
import { TriggerController } from '../_internal/trigger.js';
import { Input } from '../input/input.js';
import { ActionElement, actionStyles } from './action.js';
import { providerContext, SidebarController } from './context.js';
import type { SidebarProvider, SidebarTriggerElement } from './provider.js';
import './provider.js';

const provided = (host: LitElement, callback?: (provider: SidebarProvider) => void) =>
  new ContextConsumer(host, {
    context: providerContext,
    subscribe: true,
    callback: ({ provider }) => callback?.(provider),
  });

/**
 * Opens and closes the sidebar of its provider. Empty, it is a ghost button with
 * a panel icon, named by `label`. Put your own control in it and that toggles
 * instead.
 *
 * @element shadcn-sidebar-trigger
 *
 * @slot - Your own control, such as a `shadcn-button`.
 *
 * @csspart button - The button drawn when the slot is empty.
 */
@customElement('shadcn-sidebar-trigger')
export class SidebarTrigger extends LitElement implements SidebarTriggerElement {
  static override styles = css`
    :host {
      display: inline-flex;
      flex-shrink: 0;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    /* Not the pressed look a ghost button takes from aria-expanded: an open sidebar is the usual state. */
    shadcn-button::part(button) {
      background-color: transparent;
    }

    @media (hover: hover) {
      shadcn-button::part(button):hover {
        background-color: light-dark(var(--muted), color-mix(in oklab, var(--muted) 50%, transparent));
      }
    }

    .icon {
      display: flex;
    }

    .icon:dir(rtl) svg {
      transform: scaleX(-1);
    }

    .name {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  /** What the button is called. */
  @property({ type: String }) label = 'Toggle Sidebar';

  private joined?: SidebarProvider;

  private readonly provider = provided(this, (provider) => this.join(provider));

  private readonly trigger = new TriggerController(this, {
    press: () => this.press(),
    aria: () => this.aria(),
    own: () => this.renderRoot.querySelector('shadcn-button'),
  });

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
  }

  /** The control that is pressed. */
  get control(): HTMLElement {
    return this.trigger.control;
  }

  private join(provider: SidebarProvider): void {
    if (provider === this.joined) return;
    this.leave();
    this.joined = provider;
    provider.triggers.add(this);
  }

  private leave(): void {
    this.joined?.triggers.delete(this);
    if (this.joined?.lastTrigger === this) this.joined.lastTrigger = undefined;
    this.joined = undefined;
  }

  private aria(): Record<string, string | null> {
    const provider = this.provider.value?.provider;
    if (!provider) return {};
    return {
      'aria-expanded': String(provider.mobile ? provider.openMobile : provider.open),
      'aria-haspopup': provider.mobile ? 'dialog' : null,
    };
  }

  private press(): void {
    const provider = this.provider.value?.provider;
    if (!provider) return;
    provider.lastTrigger = this;
    provider.requestToggle('trigger-press');
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const provider = this.provider.value?.provider;
    if (provider) this.join(provider);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.leave();
  }

  override render() {
    if (this.trigger.slottedControl) return html`<slot></slot>`;
    return html`<shadcn-button part="button" variant="ghost" size="icon-sm"
      ><span class="icon">${panelLeftIcon()}</span><span class="name">${this.label}</span></shadcn-button
    >`;
  }
}

/**
 * A thin strip along the inner edge of the sidebar that toggles it. It is for the
 * pointer: Tab passes it by. Write it as a child of `shadcn-sidebar`.
 *
 * @element shadcn-sidebar-rail
 *
 * @csspart rail - The button.
 */
@customElement('shadcn-sidebar-rail')
export class SidebarRail extends LitElement {
  static override styles = css`
    :host {
      display: block;
      height: 100%;
      pointer-events: auto;
    }

    :host([hidden]) {
      display: none;
    }

    button {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
    }

    button::after {
      content: '';
      position: absolute;
      inset-block: 0;
      left: calc(50% - 1px);
      width: 2px;
    }

    button:hover::after {
      background: var(--sidebar-border);
    }

    /* Closed, half of it is off the screen, and the line shows on the half that is left. */
    button[data-closed]:hover {
      background: var(--sidebar);
    }

    button[data-closed][data-side='left']::after {
      left: auto;
      right: 0;
    }

    button[data-closed][data-side='right']::after {
      left: 0;
    }

    button[data-cursor='w'] {
      cursor: w-resize;
    }

    button[data-cursor='e'] {
      cursor: e-resize;
    }
  `;

  /** What the button is called. */
  @property({ type: String }) label = 'Toggle Sidebar';

  private readonly provider = provided(this);
  private readonly sidebar = new SidebarController(this);

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.parentElement?.localName === 'shadcn-sidebar') this.slot = 'rail';
  }

  override render() {
    const provider = this.provider.value?.provider;
    if (!provider) return html``;
    // The arrow points the way the edge will go.
    const side = this.sidebar.state?.side ?? 'left';
    const cursor = (side === 'left') === provider.open ? 'w' : 'e';
    const closed = this.sidebar.state?.sidebar.dataset.collapsible === 'offcanvas';
    return html`<button
      part="rail"
      type="button"
      tabindex="-1"
      aria-label=${this.label}
      title=${this.label}
      data-cursor=${cursor}
      data-side=${side}
      ?data-closed=${closed}
      @click=${() => provider.requestToggle('trigger-press')}
    ></button>`;
  }
}

/**
 * The main area beside the sidebar. It is a `main` landmark, or a plain box when
 * it is inside another inset. With a `variant="inset"` sidebar it is a card.
 *
 * @element shadcn-sidebar-inset
 *
 * @slot - The page.
 *
 * @csspart inset - The box.
 */
@customElement('shadcn-sidebar-inset')
export class SidebarInset extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .inset {
      position: relative;
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background: var(--background);
    }

    /* In a box of the page it scrolls, as the page would. */
    :host([data-contained]) {
      min-height: 0;
    }

    :host([data-contained]) .inset {
      overflow: auto;
    }

    :host([data-inset]) .inset {
      margin: var(--spacing-2);
      border-radius: var(--radius-xl);
      box-shadow: var(--shadow-sm);
    }

    :host([data-flush~='left']) .inset {
      margin-left: 0;
    }

    :host([data-flush~='right']) .inset {
      margin-right: 0;
    }

    :host([data-flush~='inline-start']) .inset {
      margin-inline-start: 0;
    }

    :host([data-flush~='inline-end']) .inset {
      margin-inline-end: 0;
    }
  `;

  private readonly provider = provided(this);

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.inset') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const provider = this.provider.value?.provider;
    const sidebars = provider && !provider.mobile ? [...provider.sidebars] : [];
    const around = sidebars.filter((sidebar) => sidebar.variant === 'inset');
    // An open sidebar has its own room on that side.
    const flush = around.filter((sidebar) => sidebar.dataset.state !== 'collapsed').map((sidebar) => sidebar.side);
    this.toggleAttribute('data-inset', around.length > 0);
    this.toggleAttribute('data-contained', provider?.contained === true);
    if (flush.length) this.setAttribute('data-flush', flush.join(' '));
    else this.removeAttribute('data-flush');
  }

  override render() {
    const content = html`<slot></slot>`;
    return closestOfType(this, SidebarInset)
      ? html`<div part="inset" class="inset">${content}</div>`
      : html`<main part="inset" class="inset">${content}</main>`;
  }
}

/**
 * The search box or other field of a sidebar: a `shadcn-input` on the page's
 * background. It is hidden while the sidebar is a rail of icons.
 *
 * @element shadcn-sidebar-input
 *
 * @csspart input - The native input.
 */
@customElement('shadcn-sidebar-input')
export class SidebarInput extends Input {
  static override styles = css`
    ${Input.styles}

    :host([data-collapsible='icon']) {
      display: none;
    }

    input {
      background-color: var(--input-bg, var(--background));
    }
  `;

  constructor() {
    super();
    new SidebarController(this);
  }
}

const sectionStyles = css`
  :host {
    display: block;
    flex-shrink: 0;
  }

  :host([hidden]) {
    display: none;
  }

  .section {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    padding: var(--spacing-2);
  }
`;

/**
 * Stays at the top of the sidebar.
 *
 * @element shadcn-sidebar-header
 *
 * @slot - A logo, a switcher, a search field.
 *
 * @csspart header - The box inside.
 */
@customElement('shadcn-sidebar-header')
export class SidebarHeader extends LitElement {
  static override styles = sectionStyles;

  override render() {
    return html`<div part="header" class="section"><slot></slot></div>`;
  }
}

/**
 * Stays at the bottom of the sidebar.
 *
 * @element shadcn-sidebar-footer
 *
 * @slot - The account menu, for instance.
 *
 * @csspart footer - The box inside.
 */
@customElement('shadcn-sidebar-footer')
export class SidebarFooter extends LitElement {
  static override styles = sectionStyles;

  override render() {
    return html`<div part="footer" class="section"><slot></slot></div>`;
  }
}

/**
 * The middle of the sidebar, which takes the room left and scrolls. In the rail
 * of icons it does not scroll.
 *
 * @element shadcn-sidebar-content
 *
 * @slot - `shadcn-sidebar-group` elements.
 *
 * @csspart content - The column inside.
 */
@customElement('shadcn-sidebar-content')
export class SidebarContent extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: 1 1 auto;
      min-height: 0;
      overflow: auto;
      scrollbar-width: none;
    }

    :host([hidden]) {
      display: none;
    }

    :host([data-collapsible='icon']) {
      overflow: hidden;
    }

    .content {
      display: flex;
      flex-direction: column;
    }
  `;

  constructor() {
    super();
    new SidebarController(this);
  }

  override render() {
    return html`<div part="content" class="content"><slot></slot></div>`;
  }
}

/**
 * A line between parts of the sidebar.
 *
 * @element shadcn-sidebar-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-sidebar-separator')
export class SidebarSeparator extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex-shrink: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .separator {
      height: 1px;
      margin-inline: var(--spacing-2);
      background: var(--sidebar-border);
    }

    /* Forced colours drop the background, and the line with it. */
    @media (forced-colors: active) {
      .separator {
        background: CanvasText;
      }
    }
  `;

  override render() {
    return html`<div part="separator" class="separator" role="separator" aria-orientation="horizontal"></div>`;
  }
}

/**
 * A section of the content. Its `shadcn-sidebar-group-label` names it.
 *
 * @element shadcn-sidebar-group
 *
 * @slot - Label, action and content.
 *
 * @csspart group - The box inside.
 */
@customElement('shadcn-sidebar-group')
export class SidebarGroup extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex-shrink: 0;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      position: relative;
      display: flex;
      box-sizing: border-box;
      flex-direction: column;
      width: 100%;
      min-width: 0;
      padding: var(--spacing-2);
    }
  `;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('[role="group"]'),
      labelledBy: () => [this.heading],
    });
  }

  private get heading(): Element | undefined {
    return ownPart(this, 'shadcn-sidebar-group-label');
  }

  override render() {
    const named = this.heading || this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby');
    return html`<div part="group" class="group" role=${named ? 'group' : 'none'}>
      <slot @slotchange=${() => this.requestUpdate()}></slot>
    </div>`;
  }
}

/**
 * The heading of a group. To make the group collapse, put a
 * `shadcn-collapsible-trigger` in it. It fades out in the rail of icons.
 *
 * @element shadcn-sidebar-group-label
 *
 * @slot - Text, and icons.
 *
 * @csspart label - The row.
 */
@customElement('shadcn-sidebar-group-label')
export class SidebarGroupLabel extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex-shrink: 0;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .label {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      height: var(--spacing-8);
      padding-inline: var(--spacing-2);
      overflow: hidden;
      border-radius: var(--radius-md);
      color: color-mix(in oklab, var(--sidebar-foreground) 70%, transparent);
      font-size: var(--font-size-xs);
      font-weight: var(--font-medium);
      line-height: 1rem;
      white-space: nowrap;
      transition:
        margin 200ms linear,
        opacity 200ms linear;
    }

    /*
     * Hidden, not only faded, so that a trigger in it is out of the Tab order.
     * On the element, which names the group: a name is still read from a hidden
     * element, but not from hidden content inside a shown one.
     */
    :host([data-collapsible='icon']) {
      visibility: hidden;
      transition: visibility 0s 200ms;
    }

    :host([data-collapsible='icon']) .label {
      margin-top: calc(var(--spacing-8) * -1);
      opacity: 0;
      pointer-events: none;
    }

    ::slotted(svg) {
      flex-shrink: 0;
      width: 1rem;
      height: 1rem;
    }

    ::slotted(shadcn-collapsible-trigger) {
      flex: 1;
      align-self: stretch;
      align-items: center;
    }

    @media (prefers-reduced-motion: reduce) {
      .label,
      :host([data-collapsible='icon']) {
        transition: none;
      }
    }
  `;

  constructor() {
    super();
    new SidebarController(this);
  }

  override render() {
    return html`<div part="label" class="label"><slot></slot></div>`;
  }
}

/**
 * A button in the corner of a group, such as "Add project". Give it an
 * `aria-label`. Hidden in the rail of icons.
 *
 * @element shadcn-sidebar-group-action
 *
 * @fires {MouseEvent} click - The native event.
 *
 * @slot - An icon.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-sidebar-group-action')
export class SidebarGroupAction extends ActionElement {
  static override styles = [
    actionStyles,
    css`
      :host {
        inset-block-start: 0.875rem;
        inset-inline-end: var(--spacing-3);
      }
    `,
  ];

  @query('button') private button!: HTMLButtonElement | null;

  protected get control(): HTMLElement | null {
    return this.button;
  }
}

/**
 * What a group holds: a menu, or anything else.
 *
 * @element shadcn-sidebar-group-content
 *
 * @slot - The content of the group.
 */
@customElement('shadcn-sidebar-group-content')
export class SidebarGroupContent extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-sidebar-trigger': SidebarTrigger;
    'shadcn-sidebar-rail': SidebarRail;
    'shadcn-sidebar-inset': SidebarInset;
    'shadcn-sidebar-input': SidebarInput;
    'shadcn-sidebar-header': SidebarHeader;
    'shadcn-sidebar-footer': SidebarFooter;
    'shadcn-sidebar-content': SidebarContent;
    'shadcn-sidebar-separator': SidebarSeparator;
    'shadcn-sidebar-group': SidebarGroup;
    'shadcn-sidebar-group-label': SidebarGroupLabel;
    'shadcn-sidebar-group-action': SidebarGroupAction;
    'shadcn-sidebar-group-content': SidebarGroupContent;
  }
}
