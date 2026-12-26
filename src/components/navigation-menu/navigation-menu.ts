/**
 * Navigation Menu: site navigation as the WAI-ARIA disclosure pattern, not a
 * menu. A `nav` holds a list of links and of buttons that each show a panel.
 *
 * The menu holds `value`, the open item's, so that one panel is open at a time.
 * An item is the overlay root of its panel; the panel is floating content.
 */
import { css, html, LitElement, nothing, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { offByDefault } from '../_internal/boolean-converter.js';
import { isRtl } from '../_internal/direction.js';
import { FloatingContent } from '../_internal/floating-content.js';
import { FloatingController, floatingStyles, type Align, type Side } from '../_internal/floating.js';
import { closestOfType, deepActiveElement, flatContains, flatDescendants, tabbableElements } from '../_internal/focus.js';
import { chevronDownIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';
import { OverlayRoot, type OpenChangeReason, type TriggerElement } from '../_internal/overlay-root.js';
import { chosenStyle } from '../_internal/state-styles.js';

export type { OpenChangeReason };

export interface NavigationMenuValueChangeDetail {
  /** The value of the item whose panel opens, or an empty string when none does. */
  value: string;
  reason: OpenChangeReason;
}

/** How long a panel takes to move to the next one, as upstream. */
const morphTime = { duration: 350, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where a panel was, and which way the next one lies: 1 towards inline end. */
interface Handover {
  box: DOMRect;
  step: number;
}

let ids = 0;

/**
 * Site navigation: links, and buttons that show a panel of links. It is a `nav`
 * landmark named "Main"; say otherwise with `aria-label` or `label`.
 *
 * One panel is open at a time, the one whose item's `value` is the menu's. A
 * press opens and closes it, and so does the pointer: resting on a trigger for
 * `delay` opens, leaving the trigger and panel for `close-delay` closes, and
 * moving to another trigger switches at once. Keyboard and touch need no hover.
 *
 * Setting `value` from a script fires nothing. A user action fires
 * `navigation-menu-value-change` first; `preventDefault()` keeps things as they
 * are.
 *
 * Tab goes through the triggers, the links and an open panel. Left, Right, Home
 * and End move along the list, Down on a trigger goes into its panel, and Escape
 * closes the panel and returns to its trigger.
 *
 * @element shadcn-navigation-menu
 *
 * @slot - A `shadcn-navigation-menu-list`, and an optional
 * `shadcn-navigation-menu-indicator`.
 *
 * @fires {CustomEvent<NavigationMenuValueChangeDetail>} navigation-menu-value-change - Before
 * a user action opens, switches or closes a panel. Cancelable. Detail
 * `{ value, reason }`, where `reason` is `trigger-press`, `trigger-hover`,
 * `item-press`, `escape-key`, `outside-press` or `focus-out`.
 *
 * @csspart navigation-menu - The `nav`.
 */
@customElement('shadcn-navigation-menu')
export class NavigationMenu extends LitElement {
  static override styles = css`
    :host {
      display: block;
      max-width: max-content;
    }

    :host([hidden]) {
      display: none;
    }

    nav {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  `;

  private current = '';
  private hoverTimer?: number;
  private hovered?: NavigationMenuItem;
  private closeTimer?: number;

  /** @internal An item the pointer must not reopen until it comes again. */
  quiet?: NavigationMenuItem;

  /** How panels line up with their triggers. */
  @property({ type: String }) align: Align = 'start';

  /** How long the pointer rests on a trigger before its panel opens, in milliseconds. */
  @property({ type: Number }) delay = 50;

  /** How long after the pointer has left before the panel closes, in milliseconds. */
  @property({ type: Number, attribute: 'close-delay' }) closeDelay = 50;

  /** The name of the landmark, when it has no `aria-label`. */
  @property({ type: String }) label = 'Main';

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('nav'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
    this.addEventListener('keydown', this.handleKeyDown);
  }

  /** The `value` of the item whose panel is open. */
  @property({ type: String })
  get value(): string {
    return this.current;
  }

  set value(value: string) {
    const previous = this.current;
    const next = value ?? '';
    if (next === previous) return;
    this.handOver(previous, next);
    this.current = next;
    this.requestUpdate('value', previous);
    this.sync();
  }

  private get items(): NavigationMenuItem[] {
    return flatDescendants(this, (element) => element instanceof NavigationMenu).filter(
      (element) => element instanceof NavigationMenuItem,
    );
  }

  private get openItem(): NavigationMenuItem | undefined {
    return this.items.find((item) => item.key === this.current);
  }

  /** Opens the item with the value and closes the others. */
  private sync(): void {
    const items = this.items;
    // Closed first, so that the next panel is not taken to have opened from the last.
    for (const item of items) if (item.open && item.key !== this.current) item.open = false;
    for (const item of items) if (!item.open && item.key === this.current) item.open = true;
    this.placed();
  }

  /** @internal Something a user did. Returns whether the value changed. */
  request(value: string, reason: OpenChangeReason, { cancelable = true } = {}): boolean {
    this.stopTimers();
    if (value === this.current) return false;
    const event = new CustomEvent<NavigationMenuValueChangeDetail>('navigation-menu-value-change', {
      bubbles: true,
      composed: true,
      cancelable,
      detail: { value, reason },
    });
    if (!this.dispatchEvent(event)) return false;

    const from = this.openItem;
    this.value = value;
    const to = this.openItem;
    for (const item of [from, to]) if (item) item.changeReason = reason;
    return true;
  }

  /** When one panel takes another's place, the new one starts where the old one is. */
  private handOver(previous: string, next: string): void {
    const items = this.items;
    const from = items.find((item) => item.key === previous);
    const to = items.find((item) => item.key === next);
    const step = from && to ? Math.sign(items.indexOf(to) - items.indexOf(from)) : 0;
    const box = from?.content?.leaveForNext(Boolean(to));
    to?.content?.arrive(box ? { box, step } : undefined);
  }

  /** @internal A panel was opened, closed or placed: the indicator follows. */
  placed(): void {
    for (const element of flatDescendants(this)) {
      if (element instanceof NavigationMenuIndicator) element.requestUpdate();
    }
  }

  /** @internal The trigger of `item` was pressed. */
  press(item: NavigationMenuItem): void {
    if (!item.open) {
      this.request(item.key, 'trigger-press');
    } else if (item.changeReason === 'trigger-hover') {
      // The pointer moved here to open it; the press that follows is not a request to close it.
      item.changeReason = 'trigger-press';
      this.stopTimers();
    } else if (this.request('', 'trigger-press')) {
      this.quiet = item;
    }
  }

  /** @internal The pointer is on the trigger of `item`. */
  hover(item: NavigationMenuItem): void {
    window.clearTimeout(this.closeTimer);
    if (this.quiet === item || item.open) return;
    if (this.current) {
      this.request(item.key, 'trigger-hover');
    } else if (this.hovered !== item) {
      window.clearTimeout(this.hoverTimer);
      this.hovered = item;
      this.hoverTimer = window.setTimeout(() => this.request(item.key, 'trigger-hover'), this.delay);
    }
  }

  /** @internal The pointer is on the open panel. */
  stay(): void {
    window.clearTimeout(this.closeTimer);
  }

  /** @internal The pointer left a trigger or the panel. */
  leave(): void {
    this.stopTimers();
    if (!this.current) return;
    this.closeTimer = window.setTimeout(() => {
      const item = this.openItem;
      const active = deepActiveElement();
      // Not from under someone who is using it with the keyboard.
      if (item && active && flatContains(item, active) && active.matches(':focus-visible')) return;
      this.request('', 'trigger-hover');
    }, this.closeDelay);
  }

  private stopTimers(): void {
    window.clearTimeout(this.hoverTimer);
    window.clearTimeout(this.closeTimer);
    this.hovered = undefined;
  }

  /** The triggers and links of the list, not those in panels. */
  private get topControls(): (NavigationMenuTrigger | NavigationMenuLink)[] {
    return flatDescendants(this, (element) => element instanceof NavigationMenuContent).filter(
      (element): element is NavigationMenuTrigger | NavigationMenuLink =>
        (element instanceof NavigationMenuTrigger && !element.disabled) || element instanceof NavigationMenuLink,
    );
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const path = event.composedPath();
    const control = path.find(
      (node) => node instanceof NavigationMenuTrigger || node instanceof NavigationMenuLink,
    );
    // Anything else, such as a text field in a panel, keeps its keys.
    if (!control) return;
    const content = path.find((node) => node instanceof NavigationMenuContent);
    const moved = content ? this.moveInPanel(event.key, content) : this.moveAlong(event.key, control);
    if (moved) event.preventDefault();
  };

  private moveAlong(key: string, from: NavigationMenuTrigger | NavigationMenuLink): boolean {
    const controls = this.topControls;
    const index = controls.indexOf(from);
    const forwards = (key === 'ArrowRight') !== isRtl(this);
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      controls[index + (forwards ? 1 : -1)]?.focus();
    } else if (key === 'Home') {
      controls[0]?.focus();
    } else if (key === 'End') {
      controls[controls.length - 1]?.focus();
    } else if (key === 'ArrowDown' && from instanceof NavigationMenuTrigger) {
      const item = from.item;
      if (!item) return false;
      if (!item.open && !this.request(item.key, 'trigger-press')) return true;
      void item.content?.focusFirstLink();
    } else {
      return false;
    }
    return true;
  }

  private moveInPanel(key: string, content: NavigationMenuContent): boolean {
    const stops = tabbableElements(content);
    const active = deepActiveElement();
    const index = stops.findIndex((stop) => stop === active);
    if (key === 'ArrowDown') stops[Math.min(index + 1, stops.length - 1)]?.focus();
    else if (key === 'ArrowUp' && index > 0) stops[index - 1].focus();
    else if (key === 'ArrowUp') content.item?.trigger?.focus();
    else if (key === 'Home') stops[0]?.focus();
    else if (key === 'End') stops[stops.length - 1]?.focus();
    else return false;
    return true;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopTimers();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('align')) this.items.forEach((item) => item.content?.requestUpdate());
  }

  override render() {
    return html`<nav part="navigation-menu"><slot></slot></nav
      ><span class="name" hidden>${this.label}</span>`;
  }
}

/**
 * The row of items. It is a list.
 *
 * @element shadcn-navigation-menu-list
 *
 * @slot - `shadcn-navigation-menu-item` elements.
 *
 * @csspart list - The row.
 */
@customElement('shadcn-navigation-menu-list')
export class NavigationMenuList extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .list {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
    }
  `;

  override render() {
    return html`<div part="list" class="list" role="list"><slot></slot></div>`;
  }
}

/**
 * One entry of the list: a link, or a trigger and its content.
 *
 * @element shadcn-navigation-menu-item
 *
 * @slot - A `shadcn-navigation-menu-link`, or a trigger and a content.
 */
@customElement('shadcn-navigation-menu-item')
export class NavigationMenuItem extends OverlayRoot {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** What the menu's `value` is while this item's panel is open. One is made up if left out. */
  @property({ type: String }) value = '';

  private readonly madeUp = `navigation-menu-item-${(ids += 1)}`;

  // The menu announces changes, not the item.
  protected readonly openChangeEvent = 'navigation-menu-value-change';

  /** @internal */
  get key(): string {
    return this.value || this.madeUp;
  }

  private get menu(): NavigationMenu | undefined {
    return closestOfType(this, NavigationMenu);
  }

  /** @internal */
  get content(): NavigationMenuContent | undefined {
    return this.contentElement as NavigationMenuContent | undefined;
  }

  /** @internal */
  get trigger(): NavigationMenuTrigger | undefined {
    return this.triggers[0] as NavigationMenuTrigger | undefined;
  }

  /** Whether its panel is shown. */
  override get open(): boolean {
    return super.open;
  }

  override set open(open: boolean) {
    super.open = open;
    const menu = this.menu;
    if (!menu) return;
    if (open && menu.value !== this.key) menu.value = this.key;
    else if (!open && menu.value === this.key) menu.value = '';
  }

  override requestOpenChange(open: boolean, reason: OpenChangeReason, options?: { cancelable?: boolean }): boolean {
    if (open === this.open) return false;
    return this.menu?.request(open ? this.key : '', reason, options) ?? false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'listitem');
    if (this.menu?.value === this.key) this.open = true;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.triggers.forEach((trigger) => (trigger as NavigationMenuTrigger).requestUpdate());
    this.content?.requestUpdate();
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The button that shows and hides its item's panel.
 *
 * @element shadcn-navigation-menu-trigger
 *
 * @slot - The label.
 *
 * @csspart trigger - The button. Style this, not the element.
 */
@customElement('shadcn-navigation-menu-trigger')
export class NavigationMenuTrigger extends LitElement implements TriggerElement {
  static override styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
      outline: none;
    }

    :host([hidden]) {
      display: none;
    }

    .trigger {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: var(--spacing-9);
      margin: 0;
      padding: var(--spacing-1-5) var(--spacing-2-5);
      border: 0;
      border-radius: var(--radius-lg);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      white-space: nowrap;
      cursor: pointer;
      outline: none;
    }

    .trigger[aria-expanded='true'] {
      background: color-mix(in oklab, var(--muted) 50%, transparent);
    }

    .trigger:hover,
    .trigger:focus {
      background: var(--muted);
    }

    .trigger:focus-visible {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      outline-offset: -2px;
      box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .trigger:disabled {
      pointer-events: none;
      opacity: 0.5;
    }

    .chevron {
      display: flex;
      position: relative;
      top: 1px;
      margin-inline-start: var(--spacing-1);
      transition: rotate 0.3s;
    }

    .chevron svg {
      width: 0.75rem;
      height: 0.75rem;
    }

    .trigger[aria-expanded='true'] .chevron {
      rotate: 180deg;
    }

    @media (prefers-reduced-motion: reduce) {
      .chevron {
        transition: none;
      }
    }
  `;

  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  /** Opens nothing. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  private registeredWith?: NavigationMenuItem;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.trigger') });
    // Touch has no hover: a tap is a press and nothing else.
    this.addEventListener('pointerenter', (event) => {
      const menu = this.menu;
      if (event.pointerType !== 'touch' && menu && menu.quiet === this.item) menu.quiet = undefined;
    });
    this.addEventListener('pointermove', (event) => {
      const item = this.item;
      if (event.pointerType !== 'touch' && item && !this.disabled) this.menu?.hover(item);
    });
    this.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') this.menu?.leave();
    });
  }

  /** The button in the shadow root. */
  get control(): HTMLElement {
    return this.renderRoot.querySelector<HTMLElement>('.trigger') ?? this;
  }

  /** @internal */
  get item(): NavigationMenuItem | undefined {
    return closestOfType(this, NavigationMenuItem);
  }

  private get menu(): NavigationMenu | undefined {
    return closestOfType(this, NavigationMenu);
  }

  /** @deprecated Set `value` on the menu. */
  @property({ type: Boolean })
  get open(): boolean {
    return this.item?.open ?? false;
  }

  set open(open: boolean) {
    const item = this.item;
    if (item) item.open = open;
  }

  /** Presses it, as a pointer or the keyboard does. */
  override click(): void {
    const { control } = this;
    if (control === this) super.click();
    else control.click();
  }

  private press(): void {
    const item = this.item;
    if (item && !this.disabled) this.menu?.press(item);
  }

  private register(item: NavigationMenuItem | undefined): void {
    if (item === this.registeredWith) return;
    this.registeredWith?.removeTrigger(this);
    this.registeredWith = item;
    item?.addTrigger(this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.register(undefined);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.register(this.item);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const item = this.item;
    const open = item?.open === true;
    // An id cannot be followed out of the shadow root; an element reference can.
    if ('ariaControlsElements' in Element.prototype) {
      this.control.ariaControlsElements = open && item.content ? [item.content] : null;
    }
    this.dataset.state = open ? 'open' : 'closed';
  }

  override render() {
    return html`<button
      part="trigger"
      class="trigger"
      type="button"
      aria-expanded=${String(this.item?.open === true)}
      ?disabled=${this.disabled}
      @click=${this.press}
    >
      <slot></slot><span class="chevron">${chevronDownIcon()}</span>
    </button>`;
  }
}

/**
 * The panel of an item, below its trigger. It is in the browser's top layer, so
 * no ancestor clips it, it stays on screen, and it scrolls when there is more
 * than fits. When another item's panel takes its place, the new one moves and
 * resizes from where the old one was.
 *
 * `side` (default `bottom`), `align` (default the menu's), `side-offset` (default
 * 8), `align-offset` and `collision-padding` place it.
 *
 * @element shadcn-navigation-menu-content
 *
 * @slot - Links, and whatever lays them out. Set the width there.
 *
 * @csspart content - The panel. Style this, not the element.
 * @csspart viewport - The box inside the panel that scrolls.
 *
 * @cssprop --available-width - Set on the panel: room to the viewport's edge.
 * @cssprop --available-height - Set on the panel: room to the viewport's edge.
 * @cssprop --anchor-width - Set on the panel: width of the trigger.
 * @cssprop --anchor-height - Set on the panel: height of the trigger.
 * @cssprop --transform-origin - Set on the panel: the point nearest the trigger.
 */
@customElement('shadcn-navigation-menu-content')
export class NavigationMenuContent extends FloatingContent {
  static override styles: CSSResultGroup = [
    floatingStyles,
    css`
      :host {
        display: contents;
      }

      :host([hidden]) {
        display: none;
      }

      .surface {
        max-width: var(--available-width);
        border-radius: var(--radius-lg);
        background: var(--popover);
        color: var(--popover-foreground);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
        box-shadow:
          0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent),
          var(--shadow-sm);
      }

      /* Bridges the gap to the trigger, so that the pointer can cross it. */
      .surface::before {
        content: '';
        position: absolute;
        inset-inline: 0;
        top: -10px;
        height: 10px;
      }

      .surface[data-physical-side='top']::before {
        top: auto;
        bottom: -10px;
      }

      /* The panel that takes another's place does not fade or grow in. */
      .surface[data-instant][data-state] {
        animation: none;
      }

      .surface[data-morphing] {
        overflow: hidden;
      }

      .viewport {
        box-sizing: border-box;
        max-width: var(--available-width);
        max-height: var(--available-height);
        overflow: auto;
        overscroll-behavior: contain;
        padding: var(--spacing-1);
        border-radius: inherit;
      }
    `,
  ];

  /** The side of the trigger to open on. It flips when there is no room. */
  @property({ type: String }) override side: Side = 'bottom';

  /** How the panel lines up with its trigger. Left out, it follows the menu. */
  @property({ type: String }) override align: Align = 'start';

  /** Distance from the trigger in pixels. */
  @property({ type: Number, attribute: 'side-offset' }) override sideOffset = 8;

  private inherited: Align = 'start';
  private handover?: Handover;
  private wasOpen = false;

  /** @internal */
  get item(): NavigationMenuItem | undefined {
    return closestOfType(this, NavigationMenuItem);
  }

  private get menu(): NavigationMenu | undefined {
    return closestOfType(this, NavigationMenu);
  }

  protected get root(): NavigationMenuItem | undefined {
    return this.item;
  }

  protected override get dismissOnFocusOut(): boolean {
    return true;
  }

  /** @deprecated Set `value` on the menu. */
  @property({ type: Boolean })
  get open(): boolean {
    return this.item?.open ?? false;
  }

  set open(open: boolean) {
    const item = this.item;
    if (item) item.open = open;
  }

  protected override dismiss(reason: 'escape-key' | 'outside-press' | 'focus-out'): void {
    const item = this.item;
    const held = flatContains(this, deepActiveElement());
    if (!item?.requestOpenChange(false, reason) || reason !== 'escape-key') return;
    if (this.menu) this.menu.quiet = item;
    if (held) item.trigger?.focus();
  }

  /** @internal It is closing; `replaced` if another takes its place. Returns where it is. */
  leaveForNext(replaced: boolean): DOMRect | undefined {
    const surface = this.surface;
    if (!surface) return undefined;
    surface.toggleAttribute('data-instant', replaced);
    return replaced && surface.matches(':popover-open') ? surface.getBoundingClientRect() : undefined;
  }

  /** @internal It is about to open, from `handover` if it replaces another. */
  arrive(handover: Handover | undefined): void {
    this.handover = handover;
    this.surface?.toggleAttribute('data-instant', Boolean(handover));
  }

  /** Once the panel has been placed. */
  private positioned(surface: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      if (surface.hasAttribute('data-positioned')) return resolve();
      const observer = new MutationObserver(() => {
        if (!surface.hasAttribute('data-positioned')) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(surface, { attributeFilter: ['data-positioned'] });
    });
  }

  private async afterOpening(): Promise<void> {
    const surface = this.surface;
    if (!surface) return;
    const handover = this.handover;
    this.handover = undefined;
    await this.positioned(surface);
    if (!this.item?.open) return;
    this.menu?.placed();
    if (handover && !reducedMotion()) void this.morph(surface, handover);
  }

  /** Moves and resizes from the last panel's box, and slides the links in from its side. */
  private async morph(surface: HTMLElement, { box, step }: Handover): Promise<void> {
    const viewport = surface.querySelector<HTMLElement>('.viewport')!;
    const to = surface.getBoundingClientRect();
    const frame = ({ left, top, width, height }: DOMRect) => ({
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    const slide = (isRtl(surface) ? -step : step) * 50;
    surface.dataset.morphing = '';
    // The links keep their final width, or they would wrap on the way.
    const width = `${to.width}px`;
    viewport.animate(
      [
        { width, opacity: 0, translate: `${slide}% 0` },
        { width, opacity: 1, translate: '0 0' },
      ],
      morphTime,
    );
    await Promise.allSettled([surface.animate([frame(box), frame(to)], morphTime).finished]);
    delete surface.dataset.morphing;
  }

  /** @internal Focuses the first link, once the panel is on screen. */
  async focusFirstLink(): Promise<void> {
    await this.item?.updateComplete;
    await this.updateComplete;
    const surface = this.surface;
    if (!surface) return;
    await this.positioned(surface);
    tabbableElements(this)[0]?.focus();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('pointerenter', this.handlePointerEnter);
    this.addEventListener('pointerleave', this.handlePointerLeave);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener('pointerenter', this.handlePointerEnter);
    this.removeEventListener('pointerleave', this.handlePointerLeave);
  }

  private handlePointerEnter = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') this.menu?.stay();
  };

  private handlePointerLeave = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' && this.item?.open) this.menu?.leave();
  };

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const from = this.menu?.align ?? 'start';
    // Its own `align`, from the markup or a script, stays.
    if (this.align === this.inherited) this.align = from;
    this.inherited = from;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const open = this.item?.open === true;
    // A closing panel is still on screen, and nothing in it should take focus.
    if (this.surface) this.surface.inert = !open;
    if (open && !this.wasOpen) void this.afterOpening();
    this.wasOpen = open;
  }

  protected override renderSurface(): unknown {
    return html`<div part="viewport" class="viewport"><slot></slot></div>`;
  }
}

/**
 * A link, in a panel or directly in an item, where it looks like a trigger.
 *
 * @element shadcn-navigation-menu-link
 *
 * @slot - The link's content. It is laid out in a row.
 *
 * @csspart link - The `a`. Style this, not the element.
 */
@customElement('shadcn-navigation-menu-link')
export class NavigationMenuLink extends LitElement {
  static override styles = css`
    :host {
      display: block;
      outline: none;
    }

    :host([hidden]) {
      display: none;
    }

    .link {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      padding: var(--spacing-2);
      border-radius: var(--radius-md);
      color: inherit;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-decoration: none;
      outline: none;
    }

    :host([data-top]) .link {
      justify-content: center;
      height: var(--spacing-9);
      padding: var(--spacing-1-5) var(--spacing-2-5);
      border-radius: var(--radius-lg);
      font-weight: var(--font-medium);
      white-space: nowrap;
    }

    :host([active]) .link {
      background: color-mix(in oklab, var(--muted) 50%, transparent);
    }

    .link:hover,
    .link:focus {
      background: var(--muted);
    }

    .link:focus-visible {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      outline-offset: -2px;
      box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }

    ::slotted(svg) {
      flex-shrink: 0;
    }

    ::slotted(svg:not([class*='size-'])) {
      width: 1rem;
      height: 1rem;
    }

    @media (forced-colors: active) {
      :host([active]) .link {
        ${chosenStyle}
      }
    }
  `;

  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  /** Where it goes. */
  @property({ type: String }) href = '#';

  /** Where it opens. */
  @property({ type: String }) target?: string;

  /** Relationship to the target. */
  @property({ type: String }) rel?: string;

  /** Makes it download its target, under this file name if not empty. */
  @property({ type: String }) download?: string;

  /** It is the page being shown: sets `aria-current="page"`. */
  @property({ type: Boolean, reflect: true }) active = false;

  /** Whether pressing it closes the panel. */
  @property({ attribute: 'close-on-click', converter: offByDefault }) closeOnClick = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.link') });
  }

  /** Follows the link, as a pointer or the keyboard does. */
  override click(): void {
    const anchor = this.renderRoot.querySelector<HTMLElement>('.link');
    if (anchor) anchor.click();
    else super.click();
  }

  private pressed(): void {
    if (this.closeOnClick) closestOfType(this, NavigationMenu)?.request('', 'item-press');
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.toggleAttribute('data-top', !closestOfType(this, NavigationMenuContent));
  }

  override render() {
    // `!= null` because removing the attribute sets the property to null.
    return html`<a
      part="link"
      class="link"
      href=${this.href ?? nothing}
      target=${this.target ?? nothing}
      rel=${this.rel ?? nothing}
      download=${this.download ?? nothing}
      aria-current=${this.active ? 'page' : nothing}
      @click=${this.pressed}
      ><slot></slot
    ></a>`;
  }
}

/**
 * A small arrow under the trigger of the open panel, which moves from one to the
 * next. Put it in the menu, after the list.
 *
 * @element shadcn-navigation-menu-indicator
 *
 * @csspart indicator - The box that is placed against the trigger.
 * @csspart arrow - The arrow in it.
 */
@customElement('shadcn-navigation-menu-indicator')
export class NavigationMenuIndicator extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }

    :host([hidden]) {
      display: none;
    }

    .indicator {
      position: fixed;
      inset: auto;
      box-sizing: border-box;
      width: 1rem;
      height: 0.375rem;
      margin: 0;
      border: 0;
      padding: 0;
      overflow: hidden;
      background: transparent;
      pointer-events: none;
    }

    .indicator:not([data-positioned]) {
      visibility: hidden;
    }

    .indicator[data-moving] {
      transition:
        left 0.35s cubic-bezier(0.22, 1, 0.36, 1),
        top 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .arrow {
      position: absolute;
      top: calc(60% - 0.125rem);
      left: calc(50% - 0.25rem);
      width: 0.5rem;
      height: 0.5rem;
      rotate: 45deg;
      border-top-left-radius: 2px;
      background: var(--border);
      box-shadow: var(--shadow-md);
    }

    .indicator[data-physical-side='top'] .arrow {
      top: auto;
      bottom: calc(60% - 0.125rem);
      rotate: 225deg;
    }

    @media (prefers-reduced-motion: reduce) {
      .indicator[data-moving] {
        transition: none;
      }
    }
  `;

  private trigger?: HTMLElement;
  private side: Side = 'bottom';
  private frame?: number;

  private readonly floating = new FloatingController(this, {
    surface: () => this.renderRoot.querySelector<HTMLElement>('.indicator'),
    anchor: () => this.trigger,
    position: () => ({ side: this.side, align: 'center', sideOffset: 2, alignOffset: 0, collisionPadding: 0, mayGoBeside: true }),
    placed: () => this.placed(),
  });

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('aria-hidden', 'true');
  }

  /** It slides only once it has a place to slide from. */
  private placed(): void {
    const surface = this.renderRoot.querySelector<HTMLElement>('.indicator');
    this.frame ??= requestAnimationFrame(() => surface?.setAttribute('data-moving', ''));
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const menu = closestOfType(this, NavigationMenu);
    const item = menu
      ? flatDescendants(menu).find(
          (element): element is NavigationMenuItem => element instanceof NavigationMenuItem && element.key === menu.value,
        )
      : undefined;
    const panel = item?.content?.shadowRoot?.querySelector<HTMLElement>('.surface');
    if (item?.trigger && panel?.hasAttribute('data-positioned')) {
      this.trigger = item.trigger.control;
      this.side = panel.dataset.physicalSide as Side;
      if (this.floating.state === 'open') void this.floating.update();
      else void this.floating.show();
    } else if (!item && this.floating.state === 'open') {
      cancelAnimationFrame(this.frame!);
      this.frame = undefined;
      this.renderRoot.querySelector('.indicator')?.removeAttribute('data-moving');
      this.floating.stop();
    }
  }

  override render() {
    return html`<div part="indicator" class="indicator" popover="manual">
      <div part="arrow" class="arrow"></div>
    </div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-navigation-menu': NavigationMenu;
    'shadcn-navigation-menu-list': NavigationMenuList;
    'shadcn-navigation-menu-item': NavigationMenuItem;
    'shadcn-navigation-menu-trigger': NavigationMenuTrigger;
    'shadcn-navigation-menu-content': NavigationMenuContent;
    'shadcn-navigation-menu-link': NavigationMenuLink;
    'shadcn-navigation-menu-indicator': NavigationMenuIndicator;
  }
}
