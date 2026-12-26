/**
 * The one menu engine of Dropdown Menu, Context Menu and Menubar: the element
 * that holds the open state, its trigger, the content with its keys and pointer
 * rules, and submenus. `menu-items.ts` has the parts inside the content.
 *
 * A component registers a subclass of each under its own tag, sets `menuName`
 * on the root and documents the events named after it. Where it differs:
 *
 * - `anchor` on the content can be a point, for a context menu. Call
 *   `requestUpdate()` on the content after moving it.
 * - `openMenu()` opens a root from anywhere, and `arrowPast()` on the root gets
 *   the inline arrows a menu has no use for, for a menubar. A menu opened by
 *   hover returns focus to where it was, so a menubar also overrides
 *   `focusTargets()` to return to its trigger.
 */
import { html, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { isRtl } from './direction.js';
import { FloatingContent } from './floating-content.js';
import { floatingStyles, type Align, type Point, type Side } from './floating.js';
import { closestOfType, deepActiveElement, flatContains, flatDescendants, focusFirstAvailable } from './focus.js';
import { MenuItemElement, MenuSubTrigger } from './menu-items.js';
import { headingTo } from './menu-pointer.js';
import { menuSurfaceStyles, submenuSurfaceStyles } from './menu-styles.js';
import { Typeahead } from './menu-typeahead.js';
import { NamingController } from './naming.js';
import { OverlayRoot, type OpenChangeReason, type TriggerElement } from './overlay-root.js';
import { OverlayTrigger } from './overlay-trigger.js';
import { showTouchPress } from './touch-press.js';

/** What takes focus when a menu opens. `none` leaves it where it is. */
export type MenuFocus = 'first' | 'last' | 'menu' | 'none';

/** How long the pointer rests on a submenu trigger before the submenu opens. */
const hoverDelay = 100;

/** How long a pointer heading for a submenu may rest on another item. */
const graceTime = 300;

const textInputs = ['text', 'search', 'email', 'url', 'tel', 'password', 'number'];

function isTextField(element: unknown): element is HTMLElement {
  if (element instanceof HTMLInputElement) return textInputs.includes(element.type);
  return element instanceof HTMLTextAreaElement || (element instanceof HTMLElement && element.isContentEditable);
}

export abstract class MenuRoot extends OverlayRoot {
  /** What its events are named after, such as `dropdown-menu`. */
  abstract readonly menuName: string;

  /** @internal What takes focus when the content next opens. */
  focusIntent: MenuFocus = 'menu';

  /** What `focusIntent` goes back to once closed. */
  protected get restingFocus(): MenuFocus {
    return 'menu';
  }

  protected get openChangeEvent(): string {
    return `${this.menuName}-open-change`;
  }

  /** The menu this one is a submenu of. */
  get parentMenu(): MenuContent | undefined {
    return undefined;
  }

  /** The outermost menu: itself, unless it is a submenu. */
  get top(): MenuRoot {
    return this.parentMenu?.root?.top ?? this;
  }

  get content(): MenuContent | undefined {
    return this.contentElement as MenuContent | undefined;
  }

  /** Opens it as a user action and says what takes focus. When open already, only focus moves. */
  openMenu(
    focus: MenuFocus,
    { trigger = this.triggers[0], reason = 'trigger-press' }: { trigger?: TriggerElement; reason?: OpenChangeReason } = {},
  ): void {
    if (this.open) {
      this.content?.focusWhenReady(focus);
      return;
    }
    this.focusIntent = focus;
    if (trigger && reason === 'trigger-press') this.pressTrigger(trigger, true);
    else this.requestOpenChange(true, reason);
  }

  /**
   * Closes every level of the menu and hands focus back, for a chosen item or
   * Tab. Returns `false` if the page refused.
   */
  closeAll(reason: OpenChangeReason): boolean {
    const { top } = this;
    if (!top.requestOpenChange(false, reason)) return false;
    top.content?.leave(reason);
    return true;
  }

  /** An inline arrow the menu had no use for: 1 towards inline end, -1 towards start. */
  arrowPast(_step: 1 | -1): void {}

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!this.open) this.focusIntent = this.restingFocus;
    // The parts read the state from here.
    this.triggers.forEach((trigger) => (trigger as Partial<FloatingContent>).requestUpdate?.());
    this.content?.requestUpdate();
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/** A submenu. It hangs from an item of the menu around it. */
export abstract class MenuSubRoot extends MenuRoot {
  /** @internal */
  override focusIntent: MenuFocus = 'none';

  protected override get restingFocus(): MenuFocus {
    return 'none';
  }

  get menuName(): string {
    const { top } = this;
    return top === this ? 'menu' : top.menuName;
  }

  override get parentMenu(): MenuContent | undefined {
    return closestOfType(this, MenuContent);
  }

  protected override get openChangeEvent(): string {
    return `${this.menuName}-sub-open-change`;
  }

  override focusTargets(): (Element | undefined)[] {
    return [this.triggers[0]?.control];
  }

  protected override willUpdate(changed: PropertyValues): void {
    // It has nowhere to show without the menu it hangs from.
    if (this.open && !this.parentMenu?.root?.open) this.open = false;
    super.willUpdate(changed);
  }
}

/** Opens its menu: on press, and with Down or Up at the first or last item. */
export abstract class MenuTrigger extends OverlayTrigger {
  protected override readonly popupRole = 'menu';

  protected get root(): MenuRoot | undefined {
    return closestOfType(this, MenuRoot);
  }

  constructor() {
    super();
    this.addEventListener('keydown', this.openByArrow);
  }

  protected override press(event: Event): void {
    const root = this.root;
    if (!root) return;
    // A click from a pointer counts its presses; one from a key or a script does not.
    if (root.open) root.pressTrigger(this, false);
    else root.openMenu((event as MouseEvent).detail ? 'menu' : 'first', { trigger: this });
  }

  private openByArrow = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (this.inactive || !event.composedPath().includes(this.control)) return;
    event.preventDefault();
    this.root?.openMenu(event.key === 'ArrowDown' ? 'first' : 'last', { trigger: this });
  };
}

export const menuContentStyles = [floatingStyles, menuSurfaceStyles];

/**
 * The floating list of items. It moves focus between them by key and pointer,
 * only while focus is in this menu and not in one of its submenus.
 */
export abstract class MenuContent extends FloatingContent {
  static override styles: CSSResultGroup = menuContentStyles;

  // Declared again, here and on the submenu, so the manifest has these defaults.
  /** How the menu lines up along that side. `start` and `end` follow the text direction. */
  @property({ type: String }) override align: Align = 'start';

  /** @internal A long menu stays with its trigger, and scrolls. */
  override get mayGoBeside(): boolean {
    return false;
  }

  protected override readonly surfaceRole = 'menu';

  private readonly typeahead = new Typeahead();
  private pointer?: Point;
  private spaceItem?: MenuItemElement;
  private lastFocused?: Element;
  private hoverTimer?: number;
  private hoverTarget?: MenuSubTrigger;
  private graceTimer?: number;
  private pendingOpen?: boolean;
  private removals?: MutationObserver;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.surface,
      labelledBy: () => [this.labelSource],
    });
    // On the element, which everything slotted and the surface's own events reach.
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('keyup', this.handleKeyUp);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('pointermove', this.handlePointerMove);
    this.addEventListener('pointerleave', this.handlePointerLeave);
    showTouchPress(this, this.touchedItem, (item) => {
      item.control.focus({ preventScroll: true });
      return () => {
        if (this.root?.open && this.focusedItem === item) this.surface?.focus({ preventScroll: true });
      };
    });
  }

  /** The element that holds the open state. */
  get root(): MenuRoot | undefined {
    return closestOfType(this, MenuRoot);
  }

  /**
   * Deprecated: set `open` on the menu itself.
   * @deprecated Set `open` on the menu itself.
   */
  @property({ type: Boolean })
  get open(): boolean {
    return this.root?.open ?? this.pendingOpen ?? false;
  }

  set open(value: boolean) {
    const root = this.root;
    if (root) root.open = value;
    else this.pendingOpen = value;
  }

  /** The element that names the menu. */
  protected get labelSource(): Element | undefined {
    return this.root?.triggers[0]?.control;
  }

  protected override get takesFocus(): boolean {
    return true;
  }

  protected override get dismissOnFocusOut(): boolean {
    return true;
  }

  /** Where the panel is on screen. */
  get panelBox(): DOMRect | undefined {
    return this.surface?.getBoundingClientRect();
  }

  // --- Items and focus -----------------------------------------------------

  /** What the arrow keys stop on: items and text fields of this menu, not of submenus. */
  private get stops(): HTMLElement[] {
    return flatDescendants(this, (element) => element instanceof MenuContent).filter(
      (element): element is HTMLElement =>
        (element instanceof MenuItemElement || isTextField(element)) && element.checkVisibility(),
    );
  }

  /** The items of this menu that are shown, in order. */
  get items(): MenuItemElement[] {
    return this.stops.filter((element) => element instanceof MenuItemElement);
  }

  private get focusedItem(): MenuItemElement | undefined {
    const active = deepActiveElement();
    const item = active && closestOfType(active, MenuItemElement);
    return item && closestOfType(item, MenuContent) === this ? item : undefined;
  }

  /** Whether someone is typing in a text field of this menu. */
  private get typingInField(): boolean {
    const active = deepActiveElement();
    return isTextField(active) && flatContains(this, active);
  }

  private focusStop(stop: HTMLElement | undefined): void {
    const surface = this.surface;
    if (!stop || !surface) return;
    const target = stop instanceof MenuItemElement ? stop.control : stop;
    target.focus({ preventScroll: true });
    // Scrolls the menu only; the page stays where it is.
    const box = surface.getBoundingClientRect();
    const at = target.getBoundingClientRect();
    const room = parseFloat(getComputedStyle(surface).paddingBlockStart);
    if (at.top < box.top + room) surface.scrollTop -= box.top + room - at.top;
    else if (at.bottom > box.bottom - room) surface.scrollTop += at.bottom - (box.bottom - room);
  }

  private move(step: 1 | -1): void {
    const stops = this.stops;
    const active = deepActiveElement();
    const index = stops.findIndex((stop) => flatContains(stop, active));
    const next = index < 0 ? (step > 0 ? 0 : -1) : index + step;
    this.focusStop(stops[(next + stops.length) % stops.length]);
  }

  /** Focuses the first item. */
  focusFirst(): void {
    this.focusStop(this.items[0]);
    // A label above the first item stays in view.
    if (this.surface) this.surface.scrollTop = 0;
  }

  /** Focuses the last item. */
  focusLast(): void {
    const items = this.items;
    this.focusStop(items[items.length - 1]);
  }

  /** Focuses the item after the focused one, going round. */
  focusNext(): void {
    this.move(1);
  }

  /** Focuses the item before the focused one, going round. */
  focusPrevious(): void {
    this.move(-1);
  }

  /** @deprecated Call `click()` on the item. */
  activateFocused(): void {
    this.focusedItem?.click();
  }

  /** Moves focus now, or once the menu is on screen. */
  focusWhenReady(focus: MenuFocus): void {
    if (focus === 'none') return;
    const surface = this.surface;
    if (surface?.matches(':popover-open') && surface.hasAttribute('data-positioned')) this.focusAt(focus);
    else if (this.root) this.root.focusIntent = focus;
  }

  private focusAt(focus: MenuFocus): void {
    if (focus === 'first') this.focusFirst();
    else if (focus === 'last') this.focusLast();
    else this.surface?.focus({ preventScroll: true });
  }

  protected override takeFocus(surface: HTMLElement): void {
    const focus = this.root?.focusIntent ?? 'none';
    if (focus === 'none') return;
    const wanted = flatDescendants(this).find(
      (element) => element.hasAttribute('autofocus') && element.checkVisibility(),
    );
    (wanted as HTMLElement | undefined)?.focus({ preventScroll: true });
    if (wanted && flatContains(wanted, deepActiveElement())) return;
    surface.focus({ preventScroll: true });
    this.focusAt(focus);
  }

  /** Hands focus back after closing, without waiting for the next render. */
  leave(reason: OpenChangeReason): void {
    // Tab goes on from the trigger, however the menu was opened.
    if (reason === 'focus-out') focusFirstAvailable(this.root?.focusTargets(null) ?? [], { preventScroll: true });
    else this.returnFocus(reason);
  }

  // --- Keys ----------------------------------------------------------------

  /** Whether the event comes from this menu and not from a submenu of it. */
  private isOwn(event: Event): boolean {
    return event.composedPath().find((node) => node instanceof MenuContent) === this;
  }

  private itemIn(event: Event): MenuItemElement | undefined {
    return event.composedPath().find((node) => node instanceof MenuItemElement);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const root = this.root;
    if (!root?.open || event.defaultPrevented || event.isComposing || !this.isOwn(event)) return;
    const target = event.composedPath()[0];
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    const item = this.itemIn(event);
    // Anything else in the menu, such as a text field or a slider, keeps its keys.
    const onMenu = item !== undefined || target === this.surface;

    // Tab leaves from anywhere. Up and Down also leave a field of one line.
    if (event.key === 'Tab') {
      if (!modified && !root.closeAll('focus-out')) event.preventDefault();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (modified || !(onMenu || (target instanceof HTMLInputElement && isTextField(target)))) return;
      event.preventDefault();
      this.move(event.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    // Escape is the layer stack's.
    if (!onMenu || event.key === 'Escape') return;

    switch (event.key) {
      case 'Home':
      case 'End':
        if (modified) return;
        event.preventDefault();
        if (event.key === 'Home') this.focusFirst();
        else this.focusLast();
        return;
      case 'ArrowLeft':
      case 'ArrowRight':
        if (modified) return;
        event.preventDefault();
        this.stepInline((event.key === 'ArrowRight') !== isRtl(this.surface!) ? 1 : -1, item);
        return;
      case 'Enter':
        if (!item) return;
        // A link opens itself, with whatever modifiers were held.
        if (item.isLink && !event.repeat) return;
        event.preventDefault();
        if (!event.repeat) item.click();
        return;
    }

    if (modified && !event.getModifierState('AltGraph')) return;
    if (event.key === ' ' && !this.typeahead.typing) {
      // Space chooses on release, as on a native button.
      event.preventDefault();
      if (!event.repeat) this.spaceItem = item;
      return;
    }
    if ([...event.key].length !== 1) return;
    event.preventDefault();
    this.focusStop(this.typeahead.find(event.key, this.items, this.focusedItem));
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    if (event.key !== ' ' || !this.isOwn(event)) return;
    const item = this.spaceItem;
    this.spaceItem = undefined;
    if (!item || item !== this.itemIn(event)) return;
    event.preventDefault();
    item.click();
  };

  private stepInline(step: 1 | -1, item: MenuItemElement | undefined): void {
    const root = this.root!;
    if (step > 0 && item instanceof MenuSubTrigger) {
      if (!item.disabled) item.subRoot?.openMenu('first', { trigger: item });
    } else if (step < 0 && root instanceof MenuSubRoot) {
      if (root.requestOpenChange(false, 'close-press')) this.returnFocus('close-press');
    } else {
      root.top.arrowPast(step);
    }
  }

  // --- Submenus and the pointer --------------------------------------------

  private handleFocusIn = (event: FocusEvent): void => {
    if (!this.isOwn(event)) return;
    const target = event.composedPath()[0] as Element;
    const item = this.itemIn(event);
    this.surface?.toggleAttribute('data-typing', isTextField(target));
    this.lastFocused = item ?? target;
    if (item) this.closeSubmenus(item);
  };

  private closeSubmenus(except: MenuItemElement): void {
    for (const item of this.items) {
      if (item === except || !(item instanceof MenuSubTrigger) || !item.subRoot?.open) continue;
      item.subRoot.requestOpenChange(false, 'focus-out');
    }
  }

  /** The item a finger may light up. Someone typing in the menu keeps focus, and the keyboard with it. */
  private touchedItem = (event: PointerEvent): MenuItemElement | undefined =>
    this.root?.open && this.isOwn(event) && !this.typingInField ? this.itemIn(event) : undefined;

  private handlePointerMove = (event: PointerEvent): void => {
    // Touch has no hover: a finger that moves opens and highlights nothing.
    if (event.pointerType === 'touch' || !this.root?.open) return;
    const previous = this.pointer;
    const point = { x: event.clientX, y: event.clientY };
    this.pointer = point;
    // Over a submenu: whatever this menu was about to do no longer applies.
    if (!this.isOwn(event)) return this.stopWaiting();
    if (previous && previous.x === point.x && previous.y === point.y) return;

    const item = this.itemIn(event);
    window.clearTimeout(this.graceTimer);
    const open = this.items.find((each) => each instanceof MenuSubTrigger && each.subRoot?.open === true);
    const box = (open as MenuSubTrigger | undefined)?.subRoot?.content?.panelBox;
    if (previous && box && item !== open && headingTo(previous, point, box)) {
      this.cancelHoverOpen();
      this.graceTimer = window.setTimeout(() => this.hover(item), graceTime);
      return;
    }
    this.hover(item);
  };

  private handlePointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    this.stopWaiting();
    this.pointer = undefined;
    if (this.root?.open && this.focusedItem) this.surface?.focus({ preventScroll: true });
  };

  /** The pointer is on `item`, or on no item. */
  private hover(item: MenuItemElement | undefined): void {
    if (!this.root?.open) return;
    if (!this.typingInField) {
      const focused = this.focusedItem;
      if (item && item !== focused) item.control.focus({ preventScroll: true });
      else if (!item && focused) this.surface?.focus({ preventScroll: true });
    } else if (item) {
      this.closeSubmenus(item);
    }
    this.hoverOpen(item instanceof MenuSubTrigger && !item.disabled ? item : undefined);
  }

  private hoverOpen(trigger: MenuSubTrigger | undefined): void {
    if (trigger && trigger === this.hoverTarget) return;
    this.cancelHoverOpen();
    if (!trigger || trigger.subRoot?.open) return;
    this.hoverTarget = trigger;
    this.hoverTimer = window.setTimeout(() => {
      this.hoverTarget = undefined;
      trigger.subRoot?.openMenu('none', { trigger, reason: 'trigger-hover' });
    }, hoverDelay);
  }

  private cancelHoverOpen(): void {
    window.clearTimeout(this.hoverTimer);
    this.hoverTarget = undefined;
  }

  private stopWaiting(): void {
    window.clearTimeout(this.graceTimer);
    this.cancelHoverOpen();
  }

  // --- Lifecycle -----------------------------------------------------------

  /** An item that had focus went away: focus stays in the menu. */
  private keepFocus(): void {
    const last = this.lastFocused;
    if (!this.root?.open || !last || last.checkVisibility()) return;
    const active = deepActiveElement();
    if (active === document.body || flatContains(last, active)) this.surface?.focus({ preventScroll: true });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.removals ??= new MutationObserver(() => this.keepFocus());
    this.removals.observe(this, { subtree: true, childList: true, attributeFilter: ['hidden'] });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removals?.disconnect();
    this.stopWaiting();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.pendingOpen !== undefined && this.root) {
      this.root.open = this.pendingOpen;
      this.pendingOpen = undefined;
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const open = this.root?.open === true;
    if (!open) {
      this.stopWaiting();
      this.typeahead.reset();
      this.pointer = this.spaceItem = this.lastFocused = undefined;
      this.surface?.removeAttribute('data-typing');
    }
    // A closing menu is still on screen, and nothing in it should take focus.
    if (this.surface) this.surface.inert = !open;
  }
}

/** The content of a submenu: it opens beside its trigger, towards inline end. */
export abstract class MenuSubContent extends MenuContent {
  static override styles: CSSResultGroup = [...menuContentStyles, submenuSurfaceStyles];

  /** The side of the sub trigger to open on. It flips when there is no room. */
  @property({ type: String }) override side: Side = 'inline-end';

  /** Distance from the sub trigger in pixels. */
  @property({ type: Number, attribute: 'side-offset' }) override sideOffset = 0;

  /** Shift along the side in pixels. */
  @property({ type: Number, attribute: 'align-offset' }) override alignOffset = -3;

  /** @internal Under its trigger, on a screen too narrow for the two side by side. */
  override get mayGoBeside(): boolean {
    return true;
  }

  protected override get dismissOnFocusOut(): boolean {
    // Focus on another item of the parent is the parent's to judge.
    return false;
  }

  protected override get labelSource(): Element | undefined {
    // The item itself: a reference cannot reach into its shadow root.
    return this.root?.triggers[0];
  }
}
