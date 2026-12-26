/**
 * Context Menu: the menu engine of `_internal/menu.ts` under its own tags. It
 * has no trigger control, so this file adds what opens it (right click, the menu
 * key and a long press) and the point it opens at. Everything else about the
 * menu lives in the engine.
 */
import { css, html, LitElement, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import type { Align, Point, Side } from '../_internal/floating.js';
import { closestOfType, deepActiveElement, flatContains, flatDescendants } from '../_internal/focus.js';
import {
  MenuCheckboxItem,
  MenuGroup,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubTrigger,
  type CheckedChangeDetail,
  type MenuItemVariant,
  type ValueChangeDetail,
} from '../_internal/menu-items.js';
import { MenuContent, menuContentStyles, MenuRoot, MenuSubContent, MenuSubRoot, type MenuFocus } from '../_internal/menu.js';
import type { OpenChangeDetail, OpenChangeReason } from '../_internal/overlay-root.js';

export type { CheckedChangeDetail, MenuItemVariant, OpenChangeDetail, OpenChangeReason, ValueChangeDetail };

/** How long a finger rests before the menu opens, in milliseconds. */
const longPressDelay = 500;

/** How long after a finger lifts Safari may still send its mouse events and click, in milliseconds. */
const liftDelay = 500;

/** How far a resting finger may drift, in pixels. */
const longPressSlop = 10;

const centre = (element: Element): Point => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

const isMenuKey = (event: KeyboardEvent): boolean =>
  event.key === 'ContextMenu' ||
  (event.key === 'F10' && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey);

/**
 * Holds the open state of a menu that opens over an area: on a right click, with
 * the menu key or Shift+F10 on something focused inside it, and by a long press
 * on touch. It has no box of its own.
 *
 * The area is its `shadcn-context-menu-trigger`. Without one, everything in the
 * element but the menu opens it.
 *
 * The browser's own menu stays away over the area and over the menu. It does
 * appear over content that stops its `contextmenu` event from bubbling, such as
 * a text field that should keep copy and paste, and when
 * `context-menu-open-change` is refused.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `context-menu-open-change` first, on this element; `preventDefault()` keeps
 * the menu as it is.
 *
 * The menu is not modal: the page still scrolls, and the menu stays where it
 * opened.
 *
 * @element shadcn-context-menu
 *
 * @slot - The trigger area and the content.
 * @slot menu - Deprecated: put the content in the default slot.
 *
 * @fires {CustomEvent<OpenChangeDetail>} context-menu-open-change - Before a
 * user action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press`, `item-press`, `escape-key`, `outside-press` or
 * `focus-out`.
 */
@customElement('shadcn-context-menu')
export class ContextMenu extends MenuRoot {
  readonly menuName = 'context-menu';

  /** @internal Where the menu opens, in the viewport. */
  point?: Point;

  private returnTo: Element[] = [];
  private focusedAtPress: Element | null = null;
  private pressPoint?: Point;
  private pressTimer?: number;
  /** A long press opened the menu, and what follows the finger's lift is not over. */
  private lifting = false;
  private liftTimer?: number;

  constructor() {
    super();
    this.addEventListener('contextmenu', this.handleContextMenu);
    this.addEventListener('keydown', this.handleMenuKey);
    this.addEventListener('pointerdown', this.handlePointerDown);
    this.addEventListener('pointermove', this.handlePointerMove);
    this.addEventListener('pointerup', this.handlePointerUp);
    this.addEventListener('pointercancel', this.endPress);
    this.addEventListener('mousedown', this.handleMouseDown, true);
    this.addEventListener('click', this.handleClick, true);
  }

  /** Where focus was before the menu opened. */
  override focusTargets(before: Element | null): (Element | null | undefined)[] {
    return [...this.returnTo, before === document.body ? null : before];
  }

  /** Whether the event comes from this menu's content, submenus included. */
  private inMenu(path: EventTarget[]): boolean {
    return path.find((node) => node instanceof MenuContent)?.root?.top === this;
  }

  /** Whether the event comes from the part of the page that opens the menu. */
  private inArea(path: EventTarget[]): boolean {
    const areas = flatDescendants(this, (element) => element instanceof ContextMenu).filter(
      (element) => element instanceof ContextMenuTrigger,
    );
    if (!areas.length) return !this.inMenu(path);
    return areas.some((area) => !area.disabled && path.includes(area));
  }

  /** Focus that is somewhere worth returning to. */
  private outsideFocus(): Element | null {
    const active = deepActiveElement();
    if (!active || active === document.body) return null;
    return this.content && flatContains(this.content, active) ? null : active;
  }

  /** Opens at `point`, or moves there. Returns whether it is open. */
  private openAt(point: Point, focus: MenuFocus): boolean {
    if (!this.open) {
      const active = this.outsideFocus();
      // A press on something focusable moves focus there; anywhere else it takes focus away.
      const pressed = active && flatContains(this, active);
      this.returnTo = [pressed ? null : this.focusedAtPress, active].filter((element) => element !== null);
    }
    this.point = point;
    this.openMenu(focus);
    this.content?.requestUpdate();
    return this.open;
  }

  private handleContextMenu = (event: MouseEvent): void => {
    this.cancelLongPress();
    const path = event.composedPath();
    // Over the menu itself there is nothing to ask the browser for.
    if (this.inMenu(path)) {
      event.preventDefault();
      return;
    }
    // Something inside has taken it, such as another context menu.
    if (event.defaultPrevented || !this.inArea(path)) return;
    // An empty pointer type is the keyboard's. Safari sends a `MouseEvent`, which has none.
    const byKey = (event as Partial<PointerEvent>).pointerType === '';
    if (this.openAt({ x: event.clientX, y: event.clientY }, byKey ? 'first' : 'menu')) event.preventDefault();
  };

  private handleMenuKey = (event: KeyboardEvent): void => {
    // A long press that no click followed must not swallow one from the keyboard.
    this.endPress();
    if (!isMenuKey(event)) return;
    const path = event.composedPath();
    if (this.inMenu(path)) {
      event.preventDefault();
      return;
    }
    if (event.defaultPrevented || !this.inArea(path)) return;
    // Preventing the key also keeps the browser from following it with its own menu.
    if (this.openAt(centre(path[0] as Element), 'first')) event.preventDefault();
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.endPress();
    const path = event.composedPath();
    if (this.inMenu(path)) return;
    this.focusedAtPress = this.outsideFocus();
    // Browsers send `contextmenu` for a mouse. Safari on iOS sends none for a finger.
    if (event.pointerType === 'mouse' || !event.isPrimary || this.open || !this.inArea(path)) return;
    const point = { x: event.clientX, y: event.clientY };
    this.pressPoint = point;
    this.pressTimer = window.setTimeout(() => {
      this.pressPoint = undefined;
      this.lifting = this.openAt(point, 'menu');
    }, longPressDelay);
  };

  private handlePointerMove = (event: PointerEvent): void => {
    const from = this.pressPoint;
    if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > longPressSlop) this.cancelLongPress();
  };

  private cancelLongPress = (): void => {
    window.clearTimeout(this.pressTimer);
    this.pressPoint = undefined;
  };

  private handlePointerUp = (): void => {
    this.cancelLongPress();
    if (this.lifting) this.liftTimer = window.setTimeout(this.endPress, liftDelay);
  };

  private endPress = (): void => {
    this.cancelLongPress();
    window.clearTimeout(this.liftTimer);
    this.lifting = false;
  };

  /** Safari sends this after the lift. It would move focus from the menu to the area. */
  private handleMouseDown = (event: Event): void => {
    if (this.lifting) event.preventDefault();
  };

  /** The finger that opened the menu must not also press what it lifts from, in the area or in the menu. */
  private handleClick = (event: Event): void => {
    if (!this.lifting) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  /** The finger that opened the menu must not close it either, by where its lift puts focus. */
  override requestOpenChange(
    open: boolean,
    reason: OpenChangeReason,
    options?: Parameters<MenuRoot['requestOpenChange']>[2],
  ): boolean {
    if (!open && reason === 'focus-out' && this.lifting) return false;
    return super.requestOpenChange(open, reason, options);
  }

  /** Somewhere to open when a script did not say: the middle of the area. */
  private areaPoint(): Point {
    const area = flatDescendants(this).find(
      (element) => !(element instanceof MenuContent) && element.getClientRects().length > 0,
    );
    return area ? centre(area) : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.endPress();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!changed.has('open')) return;
    if (this.open) {
      // A script opened it: what had focus then is where it goes back to.
      if (!this.changeReason) this.returnTo = [];
      this.point ??= this.areaPoint();
    } else if (changed.get('open')) {
      this.endPress();
      this.point = undefined;
    }
  }

  override render() {
    return html`<slot></slot><slot name="menu"></slot>`;
  }
}

/**
 * The area that opens the menu. Give it, or something in it, `tabindex="0"` so
 * that keyboard users can reach the menu. A right click selects no text in it.
 *
 * @element shadcn-context-menu-trigger
 *
 * @slot - The area's content.
 */
@customElement('shadcn-context-menu-trigger')
export class ContextMenuTrigger extends LitElement {
  static override styles = css`
    :host {
      display: block;
      -webkit-touch-callout: none;
      -webkit-user-select: none;
      user-select: none;
    }

    :host([hidden]) {
      display: none;
    }

    :host([disabled]) {
      -webkit-touch-callout: default;
      -webkit-user-select: auto;
      user-select: auto;
    }
  `;

  /** Opens nothing, and leaves the browser's own menu. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The floating menu. It is in the browser's top layer, so no ancestor clips it,
 * it stays on screen, and it scrolls when there is more than fits.
 *
 * It is named "Context menu"; say what it is for with `aria-label` or `label`.
 * `side` (default `inline-end`), `align` (default `start`), `side-offset`
 * (default 0), `align-offset` (default 4) and `collision-padding` place it
 * against the point it opened at.
 *
 * @element shadcn-context-menu-content
 *
 * @slot - Items, groups, labels, separators and submenus.
 *
 * @csspart content - The panel. Style this, not the element.
 *
 * @cssprop --available-width - Set on the panel: room to the viewport's edge.
 * @cssprop --available-height - Set on the panel: room to the viewport's edge.
 * @cssprop --transform-origin - Set on the panel: the point nearest the pointer.
 */
@customElement('shadcn-context-menu-content')
export class ContextMenuContent extends MenuContent {
  static override styles: CSSResultGroup = [
    ...menuContentStyles,
    css`
      .surface {
        min-width: 9rem;
      }
    `,
  ];

  /** The side of the pointer to open on. It flips when there is no room. */
  @property({ type: String }) override side: Side = 'inline-end';

  /** How the menu lines up along that side. */
  @property({ type: String }) override align: Align = 'start';

  /** Distance from the pointer in pixels. */
  @property({ type: Number, attribute: 'side-offset' }) override sideOffset = 0;

  /** Shift along the side in pixels. */
  @property({ type: Number, attribute: 'align-offset' }) override alignOffset = 4;

  /** The menu's name, when it has no `aria-label`. */
  @property({ type: String }) label = 'Context menu';

  private get menu(): ContextMenu | undefined {
    return closestOfType(this, ContextMenu);
  }

  /** Where it opens from the left of the viewport, for a script that sets `open`. */
  @property({ type: Number })
  get x(): number {
    return this.menu?.point?.x ?? 0;
  }

  set x(x: number) {
    this.moveTo({ x, y: this.y });
  }

  /** Where it opens from the top of the viewport. */
  @property({ type: Number })
  get y(): number {
    return this.menu?.point?.y ?? 0;
  }

  set y(y: number) {
    this.moveTo({ x: this.x, y });
  }

  private moveTo(point: Point): void {
    const menu = this.menu;
    if (!menu) return;
    menu.point = point;
    this.requestUpdate();
  }

  protected override get anchor(): Point | null {
    return this.menu?.point ?? null;
  }

  // There is no trigger control to take a name from.
  protected override get labelSource(): Element | undefined {
    return this.renderRoot.querySelector('.name') ?? undefined;
  }

  override render() {
    return html`${super.render()}<span class="name" hidden>${this.label}</span>`;
  }
}

/**
 * A set of related items, named by the `shadcn-context-menu-label` in it.
 *
 * @element shadcn-context-menu-group
 *
 * @slot - A label and items.
 */
@customElement('shadcn-context-menu-group')
export class ContextMenuGroup extends MenuGroup {}

/**
 * A heading in the menu. Inside a group it names the group.
 *
 * @element shadcn-context-menu-label
 *
 * @slot - Label text.
 *
 * @csspart label - The box around the text.
 */
@customElement('shadcn-context-menu-label')
export class ContextMenuLabel extends MenuLabel {}

/**
 * A command, or with `href` a link. Choosing it fires `context-menu-select` and
 * closes the menu.
 *
 * @element shadcn-context-menu-item
 *
 * @fires {CustomEvent} context-menu-select - It was chosen. Cancelable:
 * `preventDefault()` keeps the menu open. It does not stop a link.
 * @fires select - Deprecated: use `context-menu-select`.
 *
 * @slot - Text, with an optional icon before it and a
 * `shadcn-context-menu-shortcut` after it.
 * @slot shortcut - Deprecated: use `shadcn-context-menu-shortcut`.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-context-menu-item')
export class ContextMenuItem extends MenuItem {}

/**
 * An item that is on or off. It keeps the menu open unless `close-on-click` is
 * set.
 *
 * @element shadcn-context-menu-checkbox-item
 *
 * @fires {CustomEvent<CheckedChangeDetail>} context-menu-checked-change -
 * Before a user action changes it. Cancelable. Detail `{ checked }`.
 * @fires {CustomEvent} context-menu-select - It was chosen. Cancelable.
 * @fires change - Deprecated: use `context-menu-checked-change`. Does not
 * bubble. Detail `{ checked }`.
 *
 * @slot - Item text.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-context-menu-checkbox-item')
export class ContextMenuCheckboxItem extends MenuCheckboxItem {}

/**
 * Items of which one is chosen. `value` is the chosen item's.
 *
 * @element shadcn-context-menu-radio-group
 *
 * @fires {CustomEvent<ValueChangeDetail>} context-menu-value-change - Before a
 * user action changes it. Cancelable. Detail `{ value }`.
 *
 * @slot - A label and radio items.
 */
@customElement('shadcn-context-menu-radio-group')
export class ContextMenuRadioGroup extends MenuRadioGroup {}

/**
 * One choice of a radio group. It keeps the menu open unless `close-on-click` is
 * set.
 *
 * @element shadcn-context-menu-radio-item
 *
 * @fires {CustomEvent} context-menu-select - It was chosen. Cancelable.
 *
 * @slot - Item text.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-context-menu-radio-item')
export class ContextMenuRadioItem extends MenuRadioItem {}

/**
 * A line between sets of items.
 *
 * @element shadcn-context-menu-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-context-menu-separator')
export class ContextMenuSeparator extends MenuSeparator {}

/**
 * The keys that run an item's action, shown at its end. It binds nothing.
 *
 * @element shadcn-context-menu-shortcut
 *
 * @slot - The keys.
 *
 * @csspart shortcut - The text.
 */
@customElement('shadcn-context-menu-shortcut')
export class ContextMenuShortcut extends MenuShortcut {}

/**
 * A submenu: put a `shadcn-context-menu-sub-trigger` and a
 * `shadcn-context-menu-sub-content` in it.
 *
 * @element shadcn-context-menu-sub
 *
 * @fires {CustomEvent<OpenChangeDetail>} context-menu-sub-open-change - Before
 * a user action opens or closes it. Cancelable unless the whole menu is closing.
 * Detail `{ open, reason }`; `reason` can also be `trigger-hover` or
 * `close-press` (the arrow key that goes back).
 *
 * @slot - The sub trigger and the sub content.
 */
@customElement('shadcn-context-menu-sub')
export class ContextMenuSub extends MenuSubRoot {}

/**
 * The item that opens a submenu: on press, on Enter, Space or the arrow towards
 * the submenu, and when the pointer rests on it.
 *
 * @element shadcn-context-menu-sub-trigger
 *
 * @slot - Item text, with an optional icon before it.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-context-menu-sub-trigger')
export class ContextMenuSubTrigger extends MenuSubTrigger {}

/**
 * The submenu's panel, named by the sub trigger. It opens towards inline end and
 * flips where there is no room. `side`, `align`, `side-offset` (default 0) and
 * `align-offset` (default 4) place it.
 *
 * @element shadcn-context-menu-sub-content
 *
 * @slot - Items, groups, labels, separators and submenus.
 *
 * @csspart content - The panel.
 */
@customElement('shadcn-context-menu-sub-content')
export class ContextMenuSubContent extends MenuSubContent {
  static override styles: CSSResultGroup = [
    MenuSubContent.styles,
    css`
      .surface {
        min-width: 9rem;
      }
    `,
  ];

  /** Shift along the side in pixels. */
  @property({ type: Number, attribute: 'align-offset' }) override alignOffset = 4;
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-context-menu': ContextMenu;
    'shadcn-context-menu-trigger': ContextMenuTrigger;
    'shadcn-context-menu-content': ContextMenuContent;
    'shadcn-context-menu-group': ContextMenuGroup;
    'shadcn-context-menu-label': ContextMenuLabel;
    'shadcn-context-menu-item': ContextMenuItem;
    'shadcn-context-menu-checkbox-item': ContextMenuCheckboxItem;
    'shadcn-context-menu-radio-group': ContextMenuRadioGroup;
    'shadcn-context-menu-radio-item': ContextMenuRadioItem;
    'shadcn-context-menu-separator': ContextMenuSeparator;
    'shadcn-context-menu-shortcut': ContextMenuShortcut;
    'shadcn-context-menu-sub': ContextMenuSub;
    'shadcn-context-menu-sub-trigger': ContextMenuSubTrigger;
    'shadcn-context-menu-sub-content': ContextMenuSubContent;
  }
}
