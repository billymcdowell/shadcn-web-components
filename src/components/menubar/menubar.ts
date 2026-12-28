/**
 * Menubar: the menu engine of `_internal/menu.ts` under its own tags, plus the
 * bar itself. The bar holds the one Tab stop, the arrows between triggers and
 * the move from one open menu to the next. Everything inside a menu lives in the
 * engine.
 */
import { css, html, LitElement, nothing, type CSSResultGroup, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import type { Align } from '../_internal/floating.js';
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
import { menuCheckableStyles, menuItemStyles, menuLabelStyles } from '../_internal/menu-styles.js';
import { Typeahead } from '../_internal/menu-typeahead.js';
import { NamingController } from '../_internal/naming.js';
import type { OpenChangeDetail, OpenChangeReason, TriggerElement } from '../_internal/overlay-root.js';

export type { CheckedChangeDetail, MenuItemVariant, OpenChangeDetail, OpenChangeReason, ValueChangeDetail };

/**
 * A row of menus that stays on screen, as in a desktop application. It is one
 * Tab stop: Left and Right move between the triggers, Home and End jump, and
 * typing a letter goes to the trigger that starts with it. Down, Enter and Space
 * open a menu at its first item and Up at its last.
 *
 * While a menu is open, Left and Right open the menu beside it, and so does the
 * pointer on another trigger. A submenu takes the arrows first. All of it
 * follows the text direction. Name the bar with `aria-label`.
 *
 * @element shadcn-menubar
 *
 * @slot - `shadcn-menubar-menu` elements.
 *
 * @csspart menubar - The bar. Style this, not the element.
 */
@customElement('shadcn-menubar')
export class Menubar extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .menubar {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--spacing-0-5);
      height: var(--spacing-8);
      padding: 3px;
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
    }
  `;

  private readonly typeahead = new Typeahead();
  private current?: MenubarTrigger;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="menubar"]') });
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('focusin', this.handleFocusIn);
  }

  /** Its triggers in order, without those of a menubar inside it. */
  private get triggers(): MenubarTrigger[] {
    return flatDescendants(this, (element) => element instanceof Menubar).filter(
      (element): element is MenubarTrigger => element instanceof MenubarTrigger && element.checkVisibility(),
    );
  }

  private get openMenu(): MenubarMenu | undefined {
    return this.triggers.map((trigger) => trigger.menu).find((menu) => menu?.open);
  }

  /** Leaves exactly one trigger in the Tab order: the last one focused, or the first. */
  syncTabStops(): void {
    const triggers = this.triggers;
    const stop = this.current && triggers.includes(this.current) ? this.current : triggers[0];
    for (const trigger of triggers) trigger.tabStop = trigger === stop;
  }

  /**
   * Moves focus to `trigger`, and the open menu with it if there is one. Nothing
   * moves if the page refuses to close the open menu.
   */
  private moveTo(trigger: MenubarTrigger, focus: MenuFocus, reason: OpenChangeReason): void {
    const open = this.openMenu;
    const menu = trigger.menu;
    if (open && open !== menu && !open.requestOpenChange(false, 'focus-out')) return;
    // Before the next menu opens, so that focus is never left in the closing one.
    trigger.focus();
    if (open && menu && !trigger.disabled) menu.openMenu(focus, { trigger, reason });
  }

  private step(from: MenubarTrigger, step: 1 | -1): MenubarTrigger {
    const triggers = this.triggers;
    return triggers[(triggers.indexOf(from) + step + triggers.length) % triggers.length];
  }

  /** An inline arrow that the menu of `menu` had no use for. */
  arrowFrom(menu: MenubarMenu, step: 1 | -1): void {
    const from = this.triggers.find((trigger) => trigger.menu === menu);
    if (from) this.moveTo(this.step(from, step), 'first', 'trigger-press');
  }

  /** The pointer is on `trigger`. It only matters while another menu is open. */
  hover(trigger: MenubarTrigger): void {
    const open = this.openMenu;
    if (!open || open === trigger.menu || trigger.disabled) return;
    this.moveTo(trigger, 'menu', 'trigger-hover');
  }

  /** Closes all but `menu`, for a script that opened it. */
  closeOthers(menu: MenubarMenu): void {
    for (const { menu: other } of this.triggers) {
      if (!other || other === menu || !other.open) continue;
      const held = flatContains(other, deepActiveElement());
      other.open = false;
      // Or the closing menu hands focus to its own trigger, which closes the new one.
      if (held) menu.triggers[0]?.control.focus();
    }
  }

  private handleFocusIn = (event: FocusEvent): void => {
    const trigger = event.composedPath().find((node) => node instanceof MenubarTrigger);
    if (!trigger || !this.triggers.includes(trigger)) return;
    this.current = trigger;
    this.syncTabStops();
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    // Keys from inside a menu are the engine's.
    const trigger = event.composedPath().find((node) => node instanceof MenubarTrigger);
    if (!trigger || !this.triggers.includes(trigger)) return;
    const open = this.openMenu ? 'none' : 'menu';
    const inline = (event.key === 'ArrowRight') !== isRtl(this) ? 1 : -1;

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
        this.moveTo(this.step(trigger, inline), open, 'trigger-press');
        break;
      case 'Home':
      case 'End':
        this.moveTo(this.triggers[event.key === 'Home' ? 0 : this.triggers.length - 1]!, open, 'trigger-press');
        break;
      case 'ArrowDown':
      case 'ArrowUp':
        if (!trigger.disabled) {
          trigger.menu?.openMenu(event.key === 'ArrowDown' ? 'first' : 'last', { trigger });
        }
        break;
      default: {
        if ([...event.key].length !== 1 || event.key === ' ') return;
        const found = this.typeahead.find(event.key, this.triggers, trigger);
        if (found) this.moveTo(found, open, 'trigger-press');
      }
    }
    event.preventDefault();
  };

  override render() {
    return html`<div part="menubar" class="menubar" role="menubar">
      <slot @slotchange=${() => this.syncTabStops()}></slot>
    </div>`;
  }
}

/**
 * One menu of the bar: a trigger and its content. It holds the open state.
 *
 * Setting `open` from a script fires nothing and closes the other menus. A user
 * action fires `menubar-open-change` first, on this element; `preventDefault()`
 * keeps the menu as it is.
 *
 * @element shadcn-menubar-menu
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} menubar-open-change - Before a user
 * action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press`, `trigger-hover`, `item-press`, `escape-key`,
 * `outside-press` or `focus-out`.
 * @fires menubar-menu-open - Deprecated: use `menubar-open-change`. It was
 * opened.
 */
@customElement('shadcn-menubar-menu')
export class MenubarMenu extends MenuRoot {
  readonly menuName = 'menubar';

  private get bar(): Menubar | undefined {
    return closestOfType(this, Menubar);
  }

  /**
   * Opens it as a user action and says what takes focus: `first` (the default),
   * `last`, `menu` or `none`. Calling it with no argument is deprecated: set
   * `open`.
   */
  override openMenu(
    focus: MenuFocus = 'first',
    options?: { trigger?: TriggerElement; reason?: OpenChangeReason },
  ): void {
    super.openMenu(focus, options);
  }

  /** @deprecated Set `open` to `false`. */
  closeMenu(returnFocus = true): void {
    if (!this.open) return;
    this.open = false;
    if (returnFocus) this.triggers[0]?.control.focus();
  }

  // Its trigger, however it was opened: a menu reached by hover or arrows too.
  override focusTargets(before: Element | null): (Element | null | undefined)[] {
    return [this.triggers[0]?.control, before === document.body ? null : before];
  }

  override arrowPast(step: 1 | -1): void {
    this.bar?.arrowFrom(this, step);
  }

  protected override openChangedByUser(open: boolean): void {
    // Deprecated.
    if (open) this.dispatchEvent(new CustomEvent('menubar-menu-open', { bubbles: true, composed: true }));
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('open') && this.open) this.bar?.closeOthers(this);
  }
}

/**
 * A menu's button in the bar.
 *
 * @element shadcn-menubar-trigger
 *
 * @slot - The label. Give a trigger that holds only an icon an `aria-label`.
 *
 * @csspart trigger - The button. Style this, not the element.
 */
@customElement('shadcn-menubar-trigger')
export class MenubarTrigger extends LitElement implements TriggerElement {
  static override styles = css`
    :host {
      display: flex;
      outline: none;
    }

    :host([hidden]) {
      display: none;
    }

    .trigger {
      display: flex;
      align-items: center;
      gap: var(--spacing-1-5);
      margin: 0;
      padding: 2px var(--spacing-1-5);
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      white-space: nowrap;
      -webkit-user-select: none;
      user-select: none;
      cursor: default;
      outline: none;
    }

    .trigger:hover,
    .trigger[aria-expanded='true'] {
      background: var(--muted);
    }

    .trigger:focus-visible {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      outline-offset: -2px;
      background: var(--muted);
      box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }

    .trigger[aria-disabled='true'] {
      opacity: 0.5;
    }

    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;
      pointer-events: none;
    }
  `;

  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  /** Opens nothing. The arrow keys still reach it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** @internal Whether Tab stops on it. The bar leaves this on for one trigger. */
  @state() tabStop = true;

  private registeredWith?: MenubarMenu;
  private inBar?: Menubar;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.trigger') });
    this.addEventListener('pointermove', (event) => {
      // Touch has no hover.
      if (event.pointerType !== 'touch') this.bar?.hover(this);
    });
  }

  /** The button in the shadow root. */
  get control(): HTMLElement {
    return this.renderRoot.querySelector<HTMLElement>('.trigger') ?? this;
  }

  /** The menu it opens. */
  get menu(): MenubarMenu | undefined {
    return closestOfType(this, MenubarMenu);
  }

  private get bar(): Menubar | undefined {
    return closestOfType(this, Menubar);
  }

  /** What typing a letter on the bar matches. */
  get textValue(): string {
    return (this.getAttribute('aria-label') ?? this.textContent ?? '').trim();
  }

  /** Presses it, as a pointer or the keyboard does. */
  override click(): void {
    const { control } = this;
    if (control === this) super.click();
    else control.click();
  }

  /** @deprecated Use `focus()`. */
  focusTrigger(): void {
    this.focus();
  }

  private press(event: MouseEvent): void {
    const menu = this.menu;
    if (!menu || this.disabled) return;
    // A click from a pointer counts its presses; one from a key or a script does not.
    const focus = event.detail ? 'menu' : 'first';
    if (!menu.open) menu.openMenu(focus, { trigger: this });
    // The pointer moved here to open it; the press that follows is not a request to close it.
    else if (menu.changeReason === 'trigger-hover') {
      menu.changeReason = 'trigger-press';
      menu.openMenu(focus);
    } else menu.pressTrigger(this, false);
  }

  private register(menu: MenubarMenu | undefined): void {
    if (menu === this.registeredWith) return;
    this.registeredWith?.removeTrigger(this);
    this.registeredWith = menu;
    menu?.addTrigger(this);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.register(undefined);
    this.inBar?.syncTabStops();
    this.inBar = undefined;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.register(this.menu);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.inBar !== this.bar) {
      this.inBar = this.bar;
      this.inBar?.syncTabStops();
    }
    const menu = this.menu;
    const open = menu?.open === true;
    // An id cannot be followed out of the shadow root; an element reference can.
    if ('ariaControlsElements' in Element.prototype) {
      this.control.ariaControlsElements = open && menu.content ? [menu.content] : null;
    }
    this.dataset.state = open ? 'open' : 'closed';
  }

  override render() {
    return html`<button
      part="trigger"
      class="trigger"
      type="button"
      role="menuitem"
      tabindex=${this.tabStop ? '0' : '-1'}
      aria-haspopup="menu"
      aria-expanded=${String(this.menu?.open === true)}
      aria-disabled=${this.disabled ? 'true' : nothing}
      @click=${this.press}
    >
      <slot></slot>
    </button>`;
  }
}

/**
 * The floating menu, below its trigger and named by it; an `aria-label` on this
 * element wins. It is in the browser's top layer, so no ancestor clips it, and
 * it scrolls when there is more than fits.
 *
 * `side` (default `bottom`), `align` (default `start`), `side-offset` (default
 * 8), `align-offset` (default -4) and `collision-padding` place it.
 *
 * @element shadcn-menubar-content
 *
 * @slot - Items, groups, labels, separators and submenus.
 *
 * @csspart content - The panel. Style this, not the element.
 *
 * @cssprop --available-width - Set on the panel: room to the viewport's edge.
 * @cssprop --available-height - Set on the panel: room to the viewport's edge.
 * @cssprop --anchor-width - Set on the panel: width of the trigger.
 * @cssprop --anchor-height - Set on the panel: height of the trigger.
 * @cssprop --transform-origin - Set on the panel: the point nearest the trigger.
 */
@customElement('shadcn-menubar-content')
export class MenubarContent extends MenuContent {
  static override styles: CSSResultGroup = [
    ...menuContentStyles,
    css`
      .surface {
        min-width: 9rem;
      }
    `,
  ];

  /** How the menu lines up with its trigger. `start` and `end` follow the text direction. */
  @property({ type: String }) override align: Align = 'start';

  /** Distance from the trigger in pixels. */
  @property({ type: Number, attribute: 'side-offset' }) override sideOffset = 8;

  /** Shift along the side in pixels. */
  @property({ type: Number, attribute: 'align-offset' }) override alignOffset = -4;

  // The trigger element, which a reference can reach; its button is in a shadow root.
  protected override get labelSource(): Element | undefined {
    return this.root?.triggers[0];
  }
}

/**
 * A set of related items, named by the `shadcn-menubar-label` in it.
 *
 * @element shadcn-menubar-group
 *
 * @slot - A label and items.
 */
@customElement('shadcn-menubar-group')
export class MenubarGroup extends MenuGroup {}

/**
 * A heading in the menu. Inside a group it names the group.
 *
 * @element shadcn-menubar-label
 *
 * @slot - Label text.
 *
 * @csspart label - The box around the text.
 */
@customElement('shadcn-menubar-label')
export class MenubarLabel extends MenuLabel {
  static override styles: CSSResultGroup = [
    menuLabelStyles,
    css`
      .label {
        color: inherit;
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }
    `,
  ];
}

/**
 * A command, or with `href` a link. Choosing it fires `menubar-select` and
 * closes the menu.
 *
 * @element shadcn-menubar-item
 *
 * @fires {CustomEvent} menubar-select - It was chosen. Cancelable:
 * `preventDefault()` keeps the menu open. It does not stop a link.
 * @fires select - Deprecated: use `menubar-select`.
 *
 * @slot - Text, with an optional icon before it and a
 * `shadcn-menubar-shortcut` after it.
 * @slot shortcut - Deprecated: use `shadcn-menubar-shortcut`.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-menubar-item')
export class MenubarItem extends MenuItem {}

/** Checkbox and radio items of a menubar have the check before the text. */
const checkAtStart = css`
  .item {
    padding-inline: var(--spacing-7) var(--spacing-1-5);
  }

  .indicator {
    inset-inline: var(--spacing-1-5) auto;
  }
`;

/**
 * An item that is on or off. It keeps the menu open unless `close-on-click` is
 * set.
 *
 * @element shadcn-menubar-checkbox-item
 *
 * @fires {CustomEvent<CheckedChangeDetail>} menubar-checked-change - Before a
 * user action changes it. Cancelable. Detail `{ checked }`.
 * @fires {CustomEvent} menubar-select - It was chosen. Cancelable.
 * @fires change - Deprecated: use `menubar-checked-change`. Does not bubble.
 * Detail `{ checked }`.
 *
 * @slot - Item text.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-menubar-checkbox-item')
export class MenubarCheckboxItem extends MenuCheckboxItem {
  static override styles: CSSResultGroup = [menuItemStyles, menuCheckableStyles, checkAtStart];
}

/**
 * Items of which one is chosen. `value` is the chosen item's.
 *
 * @element shadcn-menubar-radio-group
 *
 * @fires {CustomEvent<ValueChangeDetail>} menubar-value-change - Before a user
 * action changes it. Cancelable. Detail `{ value }`.
 *
 * @slot - A label and radio items.
 */
@customElement('shadcn-menubar-radio-group')
export class MenubarRadioGroup extends MenuRadioGroup {}

/**
 * One choice of a radio group. It keeps the menu open unless `close-on-click` is
 * set.
 *
 * @element shadcn-menubar-radio-item
 *
 * @fires {CustomEvent} menubar-select - It was chosen. Cancelable.
 *
 * @slot - Item text.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-menubar-radio-item')
export class MenubarRadioItem extends MenuRadioItem {
  static override styles: CSSResultGroup = [menuItemStyles, menuCheckableStyles, checkAtStart];
}

/**
 * A line between sets of items.
 *
 * @element shadcn-menubar-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-menubar-separator')
export class MenubarSeparator extends MenuSeparator {}

/**
 * The keys that run an item's action, shown at its end. It binds nothing.
 *
 * @element shadcn-menubar-shortcut
 *
 * @slot - The keys.
 *
 * @csspart shortcut - The text.
 */
@customElement('shadcn-menubar-shortcut')
export class MenubarShortcut extends MenuShortcut {}

/**
 * A submenu: put a `shadcn-menubar-sub-trigger` and a
 * `shadcn-menubar-sub-content` in it.
 *
 * @element shadcn-menubar-sub
 *
 * @fires {CustomEvent<OpenChangeDetail>} menubar-sub-open-change - Before a user
 * action opens or closes it. Cancelable unless the whole menu is closing. Detail
 * `{ open, reason }`; `reason` can also be `close-press` (the arrow key that goes
 * back).
 *
 * @slot - The sub trigger and the sub content.
 */
@customElement('shadcn-menubar-sub')
export class MenubarSub extends MenuSubRoot {}

/**
 * The item that opens a submenu: on press, on Enter, Space or the arrow towards
 * the submenu, and when the pointer rests on it.
 *
 * @element shadcn-menubar-sub-trigger
 *
 * @slot - Item text, with an optional icon before it.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-menubar-sub-trigger')
export class MenubarSubTrigger extends MenuSubTrigger {}

/**
 * The submenu's panel, named by the sub trigger. It opens towards inline end and
 * flips where there is no room. `side`, `align`, `side-offset` (default 0) and
 * `align-offset` (default -3) place it.
 *
 * @element shadcn-menubar-sub-content
 *
 * @slot - Items, groups, labels, separators and submenus.
 *
 * @csspart content - The panel.
 */
@customElement('shadcn-menubar-sub-content')
export class MenubarSubContent extends MenuSubContent {
  static override styles: CSSResultGroup = [
    MenuSubContent.styles,
    css`
      .surface {
        min-width: 8rem;
      }
    `,
  ];
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-menubar': Menubar;
    'shadcn-menubar-menu': MenubarMenu;
    'shadcn-menubar-trigger': MenubarTrigger;
    'shadcn-menubar-content': MenubarContent;
    'shadcn-menubar-group': MenubarGroup;
    'shadcn-menubar-label': MenubarLabel;
    'shadcn-menubar-item': MenubarItem;
    'shadcn-menubar-checkbox-item': MenubarCheckboxItem;
    'shadcn-menubar-radio-group': MenubarRadioGroup;
    'shadcn-menubar-radio-item': MenubarRadioItem;
    'shadcn-menubar-separator': MenubarSeparator;
    'shadcn-menubar-shortcut': MenubarShortcut;
    'shadcn-menubar-sub': MenubarSub;
    'shadcn-menubar-sub-trigger': MenubarSubTrigger;
    'shadcn-menubar-sub-content': MenubarSubContent;
  }
}
