import { ContextConsumer, ContextProvider } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import '../sheet/sheet.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { deepActiveElement, flatContains, flatParent, rendered } from '../_internal/focus.js';
import { NamingController } from '../_internal/naming.js';
import type { OpenChangeDetail } from '../_internal/overlay-root.js';
import type { Sheet } from '../sheet/sheet.js';
import { providerContext, sidebarContext, type SidebarState } from './context.js';
import type { SidebarProvider } from './provider.js';
// Defined before the sidebar, or the first render would not know its provider.
import './provider.js';

/** `inline-start` and `inline-end` follow the text direction. */
export type SidebarSide = 'left' | 'right' | 'inline-start' | 'inline-end';
export type SidebarVariant = 'sidebar' | 'floating' | 'inset';
export type SidebarCollapsible = 'offcanvas' | 'icon' | 'none';
export type SidebarLandmark = 'complementary' | 'navigation' | 'none';

/**
 * The column beside the page: header, content, footer and rail.
 *
 * In a `shadcn-sidebar-provider` it opens and closes as the provider says, and
 * on a narrow screen it is a sheet. The content is the same elements in both,
 * so typed text, open sections and scroll position stay when the window is
 * resized.
 *
 * Without a provider it is a plain column that `collapsed` narrows, as in 0.2.1.
 *
 * It is a `complementary` landmark named by `label`; `aria-label` or
 * `aria-labelledby` on the element rename it. Write it on the side it is on, so
 * that Tab goes through the page in the order it is seen.
 *
 * The element has `data-state`, `expanded` or `collapsed`; `data-collapsible`,
 * the kind of collapse while collapsed; and `data-mobile` while it is a sheet.
 *
 * @element shadcn-sidebar
 *
 * @slot - `shadcn-sidebar-header`, `-content`, `-footer` and anything else.
 * @slot rail - `shadcn-sidebar-rail`, which puts itself there.
 *
 * @csspart container - The full-height box at the edge. Not there without a
 * provider, with `collapsible="none"` or on a narrow screen. Move its `top` to
 * make room for a header of your own.
 * @csspart sidebar - The column itself, inside the container or the sheet.
 *
 * @cssprop --sidebar-width - Width when open: 16rem, or 250px without a provider.
 * @cssprop --sidebar-width-icon - Width of the rail of icons. 3rem.
 * @cssprop --sidebar-width-mobile - Width of the sheet. 18rem.
 * @cssprop --sidebar-collapsed-width - Width of a collapsed sidebar without a
 * provider. 64px.
 */
@customElement('shadcn-sidebar')
export class Sidebar extends LitElement {
  static override styles = css`
    :host {
      display: block;
      height: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .sidebar {
      display: flex;
      box-sizing: border-box;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      background: var(--sidebar);
      color: var(--sidebar-foreground);
      font-family: var(--font-sans);
    }

    .name {
      display: none;
    }

    /* Without a provider: as 0.2.1 had it. */
    :host([data-standalone]) .sidebar {
      width: var(--sidebar-width, 250px);
      border-inline-end: 1px solid var(--sidebar-border);
      transition: width var(--transition-normal);
    }

    :host([data-standalone][collapsed]) .sidebar {
      width: var(--sidebar-collapsed-width, 64px);
    }

    /*
     * In a provider the element is the room the sidebar takes in the row, and the
     * container is what is seen: fixed to the edge of the window.
     */
    :host(:not([data-standalone])) {
      --_width: var(--sidebar-width, 16rem);
      --_icon-width: var(--sidebar-width-icon, 3rem);
      flex-shrink: 0;
      order: -1;
      width: var(--_width);
      height: auto;
    }

    :host(:not([data-standalone]):is([side='right'], [side='inline-end'])) {
      order: 1;
    }

    :host(:not([data-standalone])[side='left']:dir(rtl)) {
      order: 1;
    }

    :host(:not([data-standalone])[side='right']:dir(rtl)) {
      order: -1;
    }

    :host([data-mobile]) {
      display: contents;
    }

    .container {
      position: fixed;
      z-index: 10;
      top: 0;
      bottom: 0;
      display: flex;
      box-sizing: border-box;
      width: var(--_width);
    }

    :host([data-contained]) .container {
      position: absolute;
    }

    :host([side='left']) .container {
      left: 0;
    }

    :host([side='right']) .container {
      right: 0;
    }

    :host([side='inline-start']) .container {
      inset-inline-start: 0;
    }

    :host([side='inline-end']) .container {
      inset-inline-end: 0;
    }

    :host([variant='sidebar'][side='left']) .container {
      border-right: 1px solid var(--sidebar-border);
    }

    :host([variant='sidebar'][side='right']) .container {
      border-left: 1px solid var(--sidebar-border);
    }

    :host([variant='sidebar'][side='inline-start']) .container {
      border-inline-end: 1px solid var(--sidebar-border);
    }

    :host([variant='sidebar'][side='inline-end']) .container {
      border-inline-start: 1px solid var(--sidebar-border);
    }

    :host(:is([variant='floating'], [variant='inset'])) .container {
      padding: var(--spacing-2);
    }

    :host([variant='floating']) .container .sidebar {
      border-radius: var(--radius-lg);
      box-shadow:
        0 0 0 1px var(--sidebar-border),
        var(--shadow-sm);
      /* Forced colours drop box shadows but paint this outline. */
      outline: 1px solid transparent;
    }

    /* Collapsed to icons. */
    :host([data-collapsible='icon']:not([data-standalone])),
    :host([data-collapsible='icon']) .container {
      width: var(--_icon-width);
    }

    :host([data-collapsible='icon']:not([data-standalone]):is([variant='floating'], [variant='inset'])) {
      width: calc(var(--_icon-width) + var(--spacing-4));
    }

    :host([data-collapsible='icon']:is([variant='floating'], [variant='inset'])) .container {
      width: calc(var(--_icon-width) + var(--spacing-4) + 2px);
    }

    /* Off canvas. */
    :host([data-collapsible='offcanvas']:not([data-standalone])) {
      width: 0;
    }

    :host([data-collapsible='offcanvas'][side='left']) .container {
      left: calc(var(--_width) * -1);
    }

    :host([data-collapsible='offcanvas'][side='right']) .container {
      right: calc(var(--_width) * -1);
    }

    :host([data-collapsible='offcanvas'][side='inline-start']) .container {
      inset-inline-start: calc(var(--_width) * -1);
    }

    :host([data-collapsible='offcanvas'][side='inline-end']) .container {
      inset-inline-end: calc(var(--_width) * -1);
    }

    :host([data-collapsible='offcanvas']:not([data-standalone])) .sidebar {
      visibility: hidden;
    }

    /* The rail straddles the inner edge. It is outside the column, which is inert when closed. */
    .rail {
      position: absolute;
      z-index: 20;
      top: 0;
      bottom: 0;
      width: var(--spacing-4);
      pointer-events: none;
      --_edge: calc(100% - var(--spacing-2));
    }

    :host([side='left']) .rail {
      left: var(--_edge);
    }

    :host([side='right']) .rail {
      right: var(--_edge);
    }

    :host([side='inline-start']) .rail {
      inset-inline-start: var(--_edge);
    }

    :host([side='inline-end']) .rail {
      inset-inline-end: var(--_edge);
    }

    /* Only once it has been drawn, so that nothing moves as the page loads. */
    :host([data-ready]:not([data-standalone])) {
      transition: width 200ms linear;
    }

    :host([data-ready]) .container {
      transition:
        left 200ms linear,
        right 200ms linear,
        inset-inline-start 200ms linear,
        inset-inline-end 200ms linear,
        width 200ms linear;
    }

    :host([data-ready][data-collapsible='offcanvas']) .container .sidebar {
      transition: visibility 0s 200ms;
    }

    shadcn-sheet-content::part(content) {
      gap: 0;
      width: var(--sidebar-width-mobile, 18rem);
      max-width: 100%;
      overflow: hidden;
      background: var(--sidebar);
      color: var(--sidebar-foreground);
      /* The text is the size it is in the column, so nothing moves between the two. */
      font-size: inherit;
      line-height: inherit;
    }

    @media (prefers-reduced-motion: reduce) {
      :host,
      .container,
      .container .sidebar,
      :host([data-standalone]) .sidebar {
        transition: none !important;
      }
    }
  `;

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label', 'aria-labelledby'];
  }

  /** Which edge it is on. */
  @property({ type: String, reflect: true }) side: SidebarSide = 'inline-start';

  /** `floating` is a card with room around it; `inset` puts the page in the card. */
  @property({ type: String, reflect: true }) variant: SidebarVariant = 'sidebar';

  /** What closing does: slide away, narrow to icons, or nothing. */
  @property({ type: String, reflect: true }) collapsible: SidebarCollapsible = 'offcanvas';

  /** Narrows a sidebar that has no provider. A provider's `open` replaces it. */
  @property({ type: Boolean, reflect: true }) collapsed = false;

  /** The kind of landmark it is. */
  @property({ type: String }) landmark: SidebarLandmark = 'complementary';

  /** What the landmark, and the sheet of a narrow screen, are called. */
  @property({ type: String }) label = 'Sidebar';

  private readonly consumer = new ContextConsumer(this, {
    context: providerContext,
    subscribe: true,
    callback: ({ provider }) => this.join(provider),
  });

  private readonly context = new ContextProvider(this, { context: sidebarContext });

  private joined?: SidebarProvider;
  /** What the provider and the inset last heard of its shape. */
  private shape = '';
  private refocus?: HTMLElement;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.sidebar[role]'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
  }

  private get provider(): SidebarProvider | undefined {
    return this.consumer.value?.provider;
  }

  /** Whether it is the sheet of a narrow screen. */
  private get mobile(): boolean {
    return this.collapsible !== 'none' && this.provider?.mobile === true;
  }

  private get expanded(): boolean {
    const { provider } = this;
    if (!provider) return !this.collapsed;
    return this.collapsible === 'none' || this.mobile || provider.open;
  }

  private join(provider: SidebarProvider): void {
    if (provider === this.joined) return;
    this.leave();
    this.joined = provider;
    provider.sidebars.add(this);
    provider.sidebarsChanged();
  }

  private leave(): void {
    this.shape = '';
    this.joined?.sidebars.delete(this);
    this.joined?.sidebarsChanged();
    this.joined = undefined;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.consumer.value) this.join(this.consumer.value.provider);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.leave();
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name === 'aria-label' || name === 'aria-labelledby') this.requestUpdate();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const { provider, mobile, expanded } = this;
    const standalone = !provider;
    const collapses = this.collapsible !== 'none' && !mobile && !expanded;
    const icons = collapses && (standalone || this.collapsible === 'icon');

    // Focus that the change is about to hide is moved somewhere afterwards.
    const focused = deepActiveElement();
    this.refocus =
      this.hasUpdated && focused !== this && flatContains(this, focused) ? (focused as HTMLElement) : undefined;

    this.toggleAttribute('data-standalone', standalone);
    this.toggleAttribute('data-mobile', mobile);
    this.toggleAttribute('data-contained', provider?.contained === true);
    this.dataset.state = expanded ? 'expanded' : 'collapsed';
    this.dataset.collapsible = icons ? 'icon' : collapses ? 'offcanvas' : '';

    const state: SidebarState = { sidebar: this, icons, side: this.physicalSide };
    this.context.setValue(state);
  }

  private get physicalSide(): 'left' | 'right' {
    if (this.side === 'left' || this.side === 'right') return this.side;
    return (this.side === 'inline-start') !== isRtl(this) ? 'left' : 'right';
  }

  protected override firstUpdated(): void {
    requestAnimationFrame(() => this.toggleAttribute('data-ready', true));
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    // Only for a change, or the two would render each other for ever.
    const shape = [this.variant, this.side, this.dataset.state, this.mobile].join(' ');
    if (shape !== this.shape) {
      this.shape = shape;
      this.joined?.sidebarsChanged();
    }

    const sheet = this.renderRoot.querySelector<Sheet>('shadcn-sheet');
    const trigger = this.provider?.lastTrigger ?? [...(this.provider?.triggers ?? [])][0];
    // Safari does not focus a button it clicks, so the sheet is told what to return to.
    if (sheet && trigger) sheet.addTrigger(trigger);

    if (this.refocus) void this.keepFocus(this.refocus);
  }

  /** After a change of shape: keeps focus where it was, or moves it off what is now hidden. */
  private async keepFocus(focused: HTMLElement): Promise<void> {
    await rendered(this);
    await new Promise(requestAnimationFrame);
    if (!focused.isConnected) return;

    const closed = this.dataset.collapsible === 'offcanvas';
    if (!closed && this.isShown(focused)) {
      const active = deepActiveElement();
      if (active === document.body) focused.focus({ preventScroll: true });
      return;
    }
    const active = deepActiveElement();
    if (active !== document.body && active !== focused) return;
    const triggers = [...(this.provider?.triggers ?? [])];
    triggers.find((trigger) => !flatContains(this, trigger) && this.isShown(trigger.control))?.control.focus();
  }

  private isShown(element: Element): boolean {
    for (let each: Node | null = element; each; each = flatParent(each)) {
      if (each instanceof Element && each.hasAttribute('inert')) return false;
    }
    return element.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true });
  }

  /** What the sheet is called, which is what the page called the sidebar. */
  private get sheetName(): string {
    const root = this.getRootNode() as Document | ShadowRoot;
    const ids = this.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
    const referred = ids.map((id) => root.getElementById(id)?.textContent ?? '').join(' ');
    return referred.trim() || this.getAttribute('aria-label') || this.label;
  }

  private onSheetOpenChange(event: CustomEvent<OpenChangeDetail>): void {
    // Not one from a sheet the page put in the sidebar.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    event.stopPropagation();
    const { open, reason } = event.detail;
    const why = reason === 'escape-key' || reason === 'outside-press' ? reason : 'trigger-press';
    this.provider?.requestOpenChange(open, why);
  }

  private renderColumn(inert = false) {
    const role = this.landmark === 'none' ? nothing : this.landmark;
    return html`<div part="sidebar" class="sidebar" role=${role} ?inert=${inert}><slot></slot></div>`;
  }

  override render() {
    const { provider } = this;
    const name = html`<span class="name">${this.label}</span>`;

    if (!provider || this.collapsible === 'none') return html`${name}${this.renderColumn()}`;

    if (this.mobile) {
      return html`${name}<shadcn-sheet .open=${provider.openMobile} @sheet-open-change=${this.onSheetOpenChange}>
          <shadcn-sheet-content
            side=${this.side}
            show-close-button="false"
            aria-label=${this.sheetName}
            >${this.renderColumn()}</shadcn-sheet-content
          >
        </shadcn-sheet>`;
    }

    return html`${name}
      <div part="container" class="container">
        ${this.renderColumn(!this.expanded && this.collapsible === 'offcanvas')}
        <div class="rail"><slot name="rail"></slot></div>
      </div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-sidebar': Sidebar;
  }
}
