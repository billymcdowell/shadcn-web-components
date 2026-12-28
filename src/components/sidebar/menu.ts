/** The menu of a sidebar: a list of buttons and links, with what goes beside and under them. */
import { ContextConsumer, ContextProvider } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, query } from 'lit/decorators.js';
import '../tooltip/tooltip.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormElement } from '../_internal/form-element.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { mirrorAttribute } from '../_internal/naming.js';
import { chosenStyle } from '../_internal/state-styles.js';
import type { Tooltip } from '../tooltip/tooltip.js';
import { ActionElement, actionStyles } from './action.js';
import { menuItemContext, SidebarController, type MenuItemState } from './context.js';

export type SidebarMenuButtonVariant = 'default' | 'outline';
export type SidebarMenuButtonSize = 'default' | 'sm' | 'lg';
export type SidebarMenuSubButtonSize = 'sm' | 'md';

const listStyles = css`
  :host {
    display: block;
    min-width: 0;
  }

  :host([hidden]) {
    display: none;
  }
`;

/**
 * The list of items. A list to assistive technology, not a menu: arrow keys do
 * nothing special and Tab goes through it.
 *
 * @element shadcn-sidebar-menu
 *
 * @slot - `shadcn-sidebar-menu-item` elements.
 *
 * @csspart menu - The list.
 */
@customElement('shadcn-sidebar-menu')
export class SidebarMenu extends LitElement {
  static override styles = [
    listStyles,
    css`
      .menu {
        display: flex;
        flex-direction: column;
        width: 100%;
        min-width: 0;
      }
    `,
  ];

  override render() {
    return html`<div part="menu" class="menu" role="list"><slot></slot></div>`;
  }
}

/**
 * One row of a menu: a button, and beside it an action or a badge, and under it
 * a submenu.
 *
 * @element shadcn-sidebar-menu-item
 *
 * @slot - `shadcn-sidebar-menu-button`, `-action`, `-badge` and `-sub`.
 *
 * @csspart item - The list item.
 */
@customElement('shadcn-sidebar-menu-item')
export class SidebarMenuItem extends LitElement {
  /* The custom property reaches an action however deep its own wrappers are. */
  static override styles = [
    listStyles,
    css`
      .item {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
        --_action-opacity: 0;
      }

      :host(:hover) .item,
      :host(:focus-within) .item {
        --_action-opacity: 1;
      }
    `,
  ];

  private button?: SidebarMenuButton;
  private readonly actions = new Set<Element>();
  private hovered = false;
  private shown = '';

  private readonly context = new ContextProvider(this, {
    context: menuItemContext,
    initialValue: { item: this, size: 'default', hasAction: false, accented: false },
  });

  private get state(): MenuItemState {
    const { button } = this;
    return {
      item: this,
      size: button?.size ?? 'default',
      hasAction: this.actions.size > 0,
      accented: this.hovered || button?.active === true,
    };
  }

  /** @internal The button the other parts sit beside. */
  setButton(button: SidebarMenuButton): void {
    this.button = button;
    this.refresh();
  }

  /** @internal */
  removeButton(button: SidebarMenuButton): void {
    if (this.button !== button) return;
    this.button = undefined;
    this.hovered = false;
    this.refresh();
  }

  /** @internal */
  addAction(action: Element): void {
    this.actions.add(action);
    this.refresh();
  }

  /** @internal */
  removeAction(action: Element): void {
    this.actions.delete(action);
    this.refresh();
  }

  /** @internal */
  hover(over: boolean): void {
    this.hovered = over;
    this.refresh();
  }

  private describe({ size, hasAction, accented }: MenuItemState): string {
    return `${size} ${hasAction} ${accented}`;
  }

  /** Only for a change, or the button and the item would render each other for ever. */
  private refresh(): void {
    if (this.describe(this.state) !== this.shown) this.requestUpdate();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const state = this.state;
    this.shown = this.describe(state);
    this.context.setValue(state);
  }

  override render() {
    return html`<div part="item" class="item" role="listitem"><slot></slot></div>`;
  }
}

/** What the menu button and the submenu button share: a button, or with `href` a link. */
abstract class LinkButton extends FormElement {
  /** @internal A trigger around it takes the whole row too. */
  static readonly fillsRow = true;

  /** Marks where the user is. A link gets `aria-current="page"`. */
  @property({ type: Boolean, reflect: true }) active = false;

  /** Makes it a link to this URL. */
  @property({ type: String }) href?: string;

  /** Where a link opens. */
  @property({ type: String }) target?: string;

  /** Relationship of a link to its target. */
  @property({ type: String }) rel?: string;

  /** Makes a link download its target, under this file name if not empty. */
  @property({ type: String }) download?: string;

  @query('.control') private element!: HTMLElement | null;

  protected get control(): HTMLElement | null {
    return this.element;
  }

  protected renderControl(classes: string) {
    const content = html`<slot></slot>`;
    // `== null` because removing the attribute sets the property to null.
    if (this.href == null) {
      return html`<button part="button" class="control ${classes}" type="button" ?disabled=${this.isDisabled}>
        ${content}
      </button>`;
    }
    return html`<a
      part="button"
      class="control ${classes}"
      href=${this.isDisabled ? nothing : this.href}
      target=${this.target ?? nothing}
      rel=${this.rel ?? nothing}
      download=${this.download ?? nothing}
      role=${this.isDisabled ? 'link' : nothing}
      aria-disabled=${this.isDisabled ? 'true' : nothing}
      aria-current=${this.active ? 'page' : nothing}
      >${content}</a
    >`;
  }
}

const linkButtonStyles = css`
  :host {
    display: flex;
    min-width: 0;
  }

  :host([hidden]) {
    display: none;
  }

  .control {
    box-sizing: border-box;
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--spacing-2);
    width: 100%;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--sidebar-foreground);
    font-family: var(--font-sans);
    text-align: start;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    outline: none;
  }

  .control:active {
    background: var(--sidebar-accent);
    color: var(--sidebar-accent-foreground);
  }

  @media (hover: hover) {
    .control:hover {
      background: var(--sidebar-accent);
      color: var(--sidebar-accent-foreground);
    }
  }

  .control:focus-visible {
    /* Forced colours drop box shadows but paint this outline. */
    outline: 2px solid transparent;
    outline-offset: -2px;
    box-shadow: 0 0 0 2px var(--sidebar-ring);
  }

  .control:disabled,
  .control[aria-disabled='true'] {
    cursor: default;
    opacity: 0.5;
    pointer-events: none;
  }

  ::slotted(svg) {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
  }

  ::slotted(span:last-child) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

/**
 * The button or, with `href`, the link of a menu item. Put an icon first and the
 * label in a `span`, which is cut short when there is no room.
 *
 * In the rail of icons it shrinks to the icon, keeps its whole name, and shows
 * `tooltip`. It can be the control of a dropdown menu or collapsible trigger.
 *
 * @element shadcn-sidebar-menu-button
 *
 * @fires {MouseEvent} click - The native event.
 *
 * @slot - Icon and label.
 *
 * @csspart button - The native button, or the link.
 */
@customElement('shadcn-sidebar-menu-button')
export class SidebarMenuButton extends LinkButton {
  static override styles = [
    linkButtonStyles,
    css`
      shadcn-tooltip-trigger {
        display: flex;
        flex: 1;
        min-width: 0;
      }

      .control {
        height: var(--spacing-8);
        padding: var(--spacing-2);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      .sm {
        height: var(--spacing-7);
        font-size: var(--font-size-xs);
        line-height: 1rem;
      }

      .lg {
        height: var(--spacing-12);
      }

      .outline {
        background: var(--background);
        box-shadow: 0 0 0 1px var(--sidebar-border);
        /* Forced colours drop box shadows but paint this outline. */
        outline: 1px solid transparent;
        outline-offset: -1px;
      }

      @media (hover: hover) {
        .outline:hover {
          box-shadow: 0 0 0 1px var(--sidebar-accent);
        }
      }

      .outline:focus-visible {
        box-shadow: 0 0 0 2px var(--sidebar-ring);
      }

      .control[aria-expanded='true']:hover {
        background: var(--sidebar-accent);
        color: var(--sidebar-accent-foreground);
      }

      :host([active]) .control {
        background: var(--sidebar-accent);
        color: var(--sidebar-accent-foreground);
        font-weight: var(--font-medium);
      }

      /* Room for the action in the corner. */
      .has-action {
        padding-inline-end: var(--spacing-8);
      }

      :host([data-collapsible='icon']),
      :host([data-collapsible='icon']) .control {
        width: var(--spacing-8);
      }

      :host([data-collapsible='icon']) .control {
        height: var(--spacing-8);
        padding: var(--spacing-2);
      }

      :host([data-collapsible='icon']) .lg {
        padding: 0;
      }

      @media (forced-colors: active) {
        :host([active]) .control {
          ${chosenStyle}
        }
      }
    `,
  ];

  /** `outline` draws a ring around it. */
  @property({ type: String }) variant: SidebarMenuButtonVariant = 'default';

  /** Its height. `lg` has room for an avatar and two lines. */
  @property({ type: String, reflect: true }) size: SidebarMenuButtonSize = 'default';

  /** Shown beside it, and only while the sidebar is a rail of icons. */
  @property({ type: String }) tooltip = '';

  private readonly sidebar = new SidebarController(this);
  private joined?: SidebarMenuItem;

  private readonly item = new ContextConsumer(this, {
    context: menuItemContext,
    subscribe: true,
    callback: ({ item }) => {
      this.joined = item;
      item.setButton(this);
    },
  });

  constructor() {
    super();
    this.addEventListener('pointerenter', () => this.joined?.hover(true));
    this.addEventListener('pointerleave', () => this.joined?.hover(false));
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.item.value) this.joined = this.item.value.item;
    this.joined?.setButton(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.joined?.removeButton(this);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.joined?.setButton(this);
    const tooltip = this.renderRoot.querySelector<Tooltip>('shadcn-tooltip');
    if (tooltip && !this.sidebar.state?.icons) tooltip.open = false;
  }

  override render() {
    const icons = this.sidebar.state?.icons === true;
    const action = this.item.value?.hasAction && !icons ? 'has-action' : '';
    const control = this.renderControl(`${this.variant} ${this.size} ${action}`);
    if (!this.tooltip) return control;

    // The same tree open and collapsed, so that the button keeps focus between them.
    return html`<shadcn-tooltip .delay=${0} @tooltip-open-change=${(event: Event) => event.stopPropagation()}>
      <shadcn-tooltip-trigger ?disabled=${!icons}>${control}</shadcn-tooltip-trigger>
      ${icons
        ? html`<shadcn-tooltip-content side=${this.sidebar.state?.side === 'right' ? 'left' : 'right'}
            >${this.tooltip}</shadcn-tooltip-content
          >`
        : nothing}
    </shadcn-tooltip>`;
  }
}

/** Marks an element in the corner of a row with the row's height and colour. */
function mirrorRow(host: HTMLElement, state: MenuItemState | undefined): void {
  mirrorAttribute(host, 'data-size', state?.size ?? null);
  mirrorAttribute(host, 'data-accented', state?.accented ? '' : null);
}

/* Centred on the button beside it, whose height depends on its size. */
const rowStyles = css`
  :host {
    inset-block-start: 0.375rem;
    inset-inline-end: var(--spacing-1);
  }

  :host([data-size='sm']) {
    inset-block-start: 0.25rem;
  }

  :host([data-size='lg']) {
    inset-block-start: 0.875rem;
  }
`;

/**
 * A small button at the end of a menu item, such as "More". Give it an
 * `aria-label`. It can be the control of a dropdown menu trigger. Hidden in the
 * rail of icons.
 *
 * @element shadcn-sidebar-menu-action
 *
 * @fires {MouseEvent} click - The native event.
 *
 * @slot - An icon.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-sidebar-menu-action')
export class SidebarMenuAction extends ActionElement {
  static override styles = [
    actionStyles,
    rowStyles,
    css`
      :host([data-accented]) button {
        color: var(--sidebar-accent-foreground);
      }

      /* Where there is a pointer to hover with. A finger always sees it. */
      @media (hover: hover) and (min-width: 768px) {
        :host([show-on-hover]) {
          opacity: var(--_action-opacity, 0);
        }

        :host([show-on-hover][aria-expanded='true']) {
          opacity: 1;
        }
      }
    `,
  ];

  /** Shows it only when the item is hovered or has focus, or its menu is open. */
  @property({ type: Boolean, attribute: 'show-on-hover', reflect: true }) showOnHover = false;

  @query('button') private button!: HTMLButtonElement | null;

  private joined?: SidebarMenuItem;

  private readonly item = new ContextConsumer(this, {
    context: menuItemContext,
    subscribe: true,
    callback: ({ item }) => {
      this.joined = item;
      item.addAction(this);
    },
  });

  protected get control(): HTMLElement | null {
    return this.button;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.item.value) this.joined = this.item.value.item;
    this.joined?.addAction(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.joined?.removeAction(this);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    mirrorRow(this, this.item.value);
  }
}

/**
 * A count at the end of a menu item. It is read after the item's button, and
 * takes no presses. Hidden in the rail of icons.
 *
 * @element shadcn-sidebar-menu-badge
 *
 * @slot - A number or a short word.
 *
 * @csspart badge - The box.
 */
@customElement('shadcn-sidebar-menu-badge')
export class SidebarMenuBadge extends LitElement {
  static override styles = [
    rowStyles,
    css`
      :host {
        position: absolute;
        display: flex;
        pointer-events: none;
      }

      :host([hidden]),
      :host([data-collapsible='icon']) {
        display: none;
      }

      .badge {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-width: var(--spacing-5);
        height: var(--spacing-5);
        padding-inline: var(--spacing-1);
        border-radius: var(--radius-md);
        color: var(--sidebar-foreground);
        font-size: var(--font-size-xs);
        font-weight: var(--font-medium);
        font-variant-numeric: tabular-nums;
        line-height: 1rem;
        -webkit-user-select: none;
        user-select: none;
      }

      :host([data-accented]) .badge {
        color: var(--sidebar-accent-foreground);
      }
    `,
  ];

  private readonly item = new ContextConsumer(this, { context: menuItemContext, subscribe: true });

  constructor() {
    super();
    new SidebarController(this);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    mirrorRow(this, this.item.value);
  }

  override render() {
    return html`<div part="badge" class="badge"><slot></slot></div>`;
  }
}

/**
 * The shape of a menu item that is still loading. It is hidden from assistive
 * technology: say that the menu is loading with `aria-busy` or a live region.
 *
 * @element shadcn-sidebar-menu-skeleton
 *
 * @csspart icon - The square shown by `show-icon`.
 * @csspart text - The bar, between half and nine tenths of the row.
 */
@customElement('shadcn-sidebar-menu-skeleton')
export class SidebarMenuSkeleton extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .row {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      height: var(--spacing-8);
      padding-inline: var(--spacing-2);
    }

    .icon,
    .text {
      border-radius: var(--radius-md);
      background: var(--muted);
      animation: shadcn-sidebar-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    }

    .icon {
      flex-shrink: 0;
      width: 1rem;
      height: 1rem;
    }

    .text {
      flex: 1;
      height: 1rem;
    }

    :host([data-collapsible='icon']) .text {
      display: none;
    }

    @keyframes shadcn-sidebar-pulse {
      50% {
        opacity: 0.5;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .icon,
      .text {
        animation: none;
      }
    }
  `;

  /** Draws a square where the icon will be. */
  @property({ type: Boolean, attribute: 'show-icon' }) showIcon = false;

  // Rows of one width look like a table, not like names.
  private readonly width = `${Math.floor(Math.random() * 40) + 50}%`;

  constructor() {
    super();
    new SidebarController(this);
  }

  override render() {
    return html`<div class="row" aria-hidden="true">
      ${this.showIcon ? html`<div part="icon" class="icon"></div>` : nothing}
      <div part="text" class="text" style=${inlineStyle({ 'max-width': this.width })}></div>
    </div>`;
  }
}

/**
 * A list under a menu item, with a line down its side. Hidden in the rail of
 * icons. To make it open and close, put it in a `shadcn-collapsible-content`.
 *
 * @element shadcn-sidebar-menu-sub
 *
 * @slot - `shadcn-sidebar-menu-sub-item` elements.
 *
 * @csspart menu-sub - The list.
 */
@customElement('shadcn-sidebar-menu-sub')
export class SidebarMenuSub extends LitElement {
  static override styles = [
    listStyles,
    css`
      :host([data-collapsible='icon']) {
        display: none;
      }

      .sub {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-1);
        min-width: 0;
        margin-inline: var(--spacing-3-5);
        padding: var(--spacing-0-5) var(--spacing-2-5);
        border-inline-start: 1px solid var(--sidebar-border);
      }
    `,
  ];

  constructor() {
    super();
    new SidebarController(this);
  }

  override render() {
    return html`<div part="menu-sub" class="sub" role="list"><slot></slot></div>`;
  }
}

/**
 * One row of a submenu.
 *
 * @element shadcn-sidebar-menu-sub-item
 *
 * @slot - A `shadcn-sidebar-menu-sub-button`.
 *
 * @csspart item - The list item.
 */
@customElement('shadcn-sidebar-menu-sub-item')
export class SidebarMenuSubItem extends LitElement {
  static override styles = [
    listStyles,
    css`
      .item {
        position: relative;
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
    `,
  ];

  override render() {
    return html`<div part="item" class="item" role="listitem"><slot></slot></div>`;
  }
}

/**
 * The link, or without `href` the button, of a submenu item.
 *
 * @element shadcn-sidebar-menu-sub-button
 *
 * @fires {MouseEvent} click - The native event.
 *
 * @slot - Label, and perhaps an icon before it.
 *
 * @csspart button - The native button, or the link.
 */
@customElement('shadcn-sidebar-menu-sub-button')
export class SidebarMenuSubButton extends LinkButton {
  static override styles = [
    linkButtonStyles,
    css`
      :host([data-collapsible='icon']) {
        display: none;
      }

      .control {
        height: var(--spacing-7);
        padding: 0 var(--spacing-2);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      .sm {
        font-size: var(--font-size-xs);
        line-height: 1rem;
      }

      :host([active]) .control {
        background: var(--sidebar-accent);
        color: var(--sidebar-accent-foreground);
      }

      ::slotted(svg) {
        color: var(--sidebar-accent-foreground);
      }

      @media (forced-colors: active) {
        :host([active]) .control {
          ${chosenStyle}
        }

        ::slotted(svg) {
          color: inherit;
        }
      }
    `,
  ];

  /** The size of its text. */
  @property({ type: String }) size: SidebarMenuSubButtonSize = 'md';

  constructor() {
    super();
    new SidebarController(this);
  }

  override render() {
    return this.renderControl(this.size);
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-sidebar-menu': SidebarMenu;
    'shadcn-sidebar-menu-item': SidebarMenuItem;
    'shadcn-sidebar-menu-button': SidebarMenuButton;
    'shadcn-sidebar-menu-action': SidebarMenuAction;
    'shadcn-sidebar-menu-badge': SidebarMenuBadge;
    'shadcn-sidebar-menu-skeleton': SidebarMenuSkeleton;
    'shadcn-sidebar-menu-sub': SidebarMenuSub;
    'shadcn-sidebar-menu-sub-item': SidebarMenuSubItem;
    'shadcn-sidebar-menu-sub-button': SidebarMenuSubButton;
  }
}
