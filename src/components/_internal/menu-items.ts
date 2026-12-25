/**
 * The parts inside a menu's content: items, groups, labels, separators and
 * shortcuts. A component registers a subclass of each under its own tag and
 * documents it; nothing here knows a tag name. Parts find their menu, group and
 * submenu by walking up to an element of the class, and events are named after
 * the menu's `menuName`.
 */
import { html, LitElement, nothing, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { offByDefault, onByDefault } from './boolean-converter.js';
import { closestOfType, flatDescendants } from './focus.js';
import { checkIcon, chevronRightIcon } from './icons.js';
import {
  menuCheckableStyles,
  menuGroupStyles,
  menuItemStyles,
  menuLabelStyles,
  menuSeparatorStyles,
  menuShortcutStyles,
} from './menu-styles.js';
import { MenuContent, MenuSubRoot } from './menu.js';
import { NamingController } from './naming.js';
import type { TriggerElement } from './overlay-root.js';

export type MenuItemVariant = 'default' | 'destructive';

/** The detail of `-checked-change`. Every menu shares these two declarations. */
export interface CheckedChangeDetail {
  checked: boolean;
}

/** The detail of `-value-change`. */
export interface ValueChangeDetail {
  value: string;
}

/** The text of `node` that type to find reads. */
function searchableText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (!(node instanceof Element) || node instanceof MenuShortcut) return '';
  if (node.matches('[slot="shortcut"], [aria-hidden="true"], [hidden], svg, style, script')) return '';
  let children: Node[] = [...(node.shadowRoot ?? node).childNodes];
  if (node instanceof HTMLSlotElement && node.assignedNodes().length) children = node.assignedNodes();
  return children.map(searchableText).join('');
}

/**
 * Anything in a menu that takes focus and can be chosen. The role and the focus
 * are on one element in the shadow root; `focus()` and `click()` on the host
 * reach it.
 */
export abstract class MenuItemElement extends LitElement {
  static override styles: CSSResultGroup = menuItemStyles;

  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  /** Cannot be chosen. The arrow keys still reach it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Lines its text up with items that have an icon. */
  @property({ type: Boolean, reflect: true }) inset = false;

  protected readonly itemRole: string = 'menuitem';

  constructor() {
    super();
    // A disabled native button gets no click; a press on the host must not either.
    this.addEventListener(
      'click',
      (event) => {
        if (this.disabled) event.stopImmediatePropagation();
      },
      true,
    );
    new NamingController(this, { target: () => this.renderRoot.querySelector('.item') });
  }

  /** The element in the shadow root that has the role and takes focus. */
  get control(): HTMLElement {
    return this.renderRoot.querySelector<HTMLElement>('.item') ?? this;
  }

  get isLink(): boolean {
    return false;
  }

  /** What type to find matches: its `aria-label`, or its text without icons and shortcut. */
  get textValue(): string {
    const text = this.getAttribute('aria-label') ?? [...this.childNodes].map(searchableText).join('');
    return text.replace(/\s+/g, ' ').trim();
  }

  /** The menu it is in. */
  protected get menu(): MenuContent | undefined {
    return closestOfType(this, MenuContent);
  }

  /** Chooses it, as a press does. Nothing happens while it is disabled. */
  override click(): void {
    if (this.disabled) return;
    const { control } = this;
    if (control === this) super.click();
    else control.click();
  }

  /** @deprecated Use `focus()`. */
  focusItem(): void {
    this.focus();
  }

  /** @deprecated Use `click()`. */
  activate(): void {
    this.click();
  }

  /** It was pressed, by pointer, key or script, and is enabled. */
  protected abstract choose(event: Event): void;

  /**
   * Fires `<menu>-select` and closes the whole menu, unless the event is
   * cancelled or `close` is off.
   */
  protected select(close: boolean): void {
    const root = this.menu?.root;
    if (!root) return;
    const event = new CustomEvent(`${root.menuName}-select`, { bubbles: true, composed: true, cancelable: true });
    this.dispatchEvent(event);
    this.afterSelect();
    if (close && !event.defaultPrevented) root.closeAll('item-press');
  }

  /** For the events of earlier versions, which come before the menu closes. */
  protected afterSelect(): void {}

  protected handleClick(event: Event): void {
    if (this.disabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    this.choose(event);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // It may have moved to another menu or group.
    this.requestUpdate();
  }

  /** The state of a checkbox or radio item. */
  protected get checkedState(): boolean | undefined {
    return undefined;
  }

  protected get itemClass(): string {
    return 'item';
  }

  protected renderContent(): unknown {
    return html`<slot></slot>`;
  }

  override render() {
    const checked = this.checkedState;
    // The keys are handled by the menu's content, for all its items together.
    // eslint-disable-next-line lit-a11y/click-events-have-key-events
    return html`<div
      part="item"
      class=${this.itemClass}
      role=${this.itemRole}
      tabindex="-1"
      aria-checked=${checked === undefined ? nothing : String(checked)}
      aria-disabled=${this.disabled ? 'true' : nothing}
      @click=${this.handleClick}
    >
      ${this.renderContent()}
    </div>`;
  }
}

/** An ordinary item: a command, or with `href` a link. */
export abstract class MenuItem extends MenuItemElement {
  /** `destructive` for an action that deletes or cannot be undone. */
  @property({ type: String }) variant: MenuItemVariant = 'default';

  /** Makes the item a link to this URL. */
  @property({ type: String }) href?: string;

  /** Where a link opens. */
  @property({ type: String }) target?: string;

  /** Relationship of a link to its target. */
  @property({ type: String }) rel?: string;

  /** Makes a link download its target, under this file name if not empty. */
  @property({ type: String }) download?: string;

  /** Whether choosing it closes the menu. Turn off with `close-on-click="false"`. */
  @property({ attribute: 'close-on-click', converter: onByDefault }) closeOnClick = true;

  // `!= null` because removing the attribute sets the property to null.
  override get isLink(): boolean {
    return this.href != null;
  }

  protected choose(): void {
    this.select(this.closeOnClick);
  }

  protected override afterSelect(): void {
    // Deprecated. Text fields fire a native event of this name, so the library never listens for it.
    this.dispatchEvent(new CustomEvent('select', { bubbles: true, composed: true }));
  }

  private shortcutSlotChanged(event: Event): void {
    const slot = event.currentTarget as HTMLSlotElement;
    slot.parentElement!.hidden = slot.assignedNodes({ flatten: true }).length === 0;
  }

  protected override get itemClass(): string {
    return this.variant === 'destructive' ? 'item destructive' : 'item';
  }

  protected override renderContent(): unknown {
    return html`<slot></slot
      ><span class="shortcut" hidden><slot name="shortcut" @slotchange=${this.shortcutSlotChanged}></slot></span>`;
  }

  override render() {
    if (!this.isLink) return super.render();
    return html`<a
      part="item"
      class=${this.itemClass}
      role="menuitem"
      tabindex="-1"
      href=${this.disabled ? nothing : this.href!}
      target=${this.target ?? nothing}
      rel=${this.rel ?? nothing}
      download=${this.download ?? nothing}
      aria-disabled=${this.disabled ? 'true' : nothing}
      @click=${this.handleClick}
      >${this.renderContent()}</a
    >`;
  }
}

/** The base of items with a check, which keep the menu open. */
export abstract class MenuCheckableItem extends MenuItemElement {
  static override styles: CSSResultGroup = [menuItemStyles, menuCheckableStyles];

  /** Whether choosing it closes the menu. It stays open unless this is set. */
  @property({ attribute: 'close-on-click', converter: offByDefault }) closeOnClick = false;

  protected override renderContent(): unknown {
    return html`<span class="indicator">${this.checkedState ? checkIcon() : nothing}</span><slot></slot>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.checkedState ? 'checked' : 'unchecked';
  }
}

export abstract class MenuCheckboxItem extends MenuCheckableItem {
  /** Whether it is checked. */
  @property({ type: Boolean, reflect: true }) checked = false;

  protected override readonly itemRole = 'menuitemcheckbox';

  protected override get checkedState(): boolean {
    return this.checked;
  }

  protected choose(): void {
    const root = this.menu?.root;
    const checked = !this.checked;
    const change = new CustomEvent(`${root?.menuName}-checked-change`, {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { checked },
    });
    if (!root || this.dispatchEvent(change)) {
      this.checked = checked;
      // Deprecated.
      this.dispatchEvent(new CustomEvent('change', { detail: { checked } }));
    }
    this.select(this.closeOnClick);
  }
}

export abstract class MenuRadioItem extends MenuCheckableItem {
  /** The value its group takes when it is chosen. */
  @property({ type: String }) value = '';

  protected override readonly itemRole = 'menuitemradio';

  private get group(): MenuRadioGroup | undefined {
    return closestOfType(this, MenuRadioGroup);
  }

  protected override get checkedState(): boolean {
    return this.group?.value === this.value;
  }

  protected choose(): void {
    this.group?.choose(this.value);
    this.select(this.closeOnClick);
  }
}

/** Opens the submenu it belongs to. It is an item of the menu around it. */
export abstract class MenuSubTrigger extends MenuItemElement implements TriggerElement {
  private registeredWith?: MenuSubRoot;

  /** The submenu. */
  get subRoot(): MenuSubRoot | undefined {
    return closestOfType(this, MenuSubRoot);
  }

  private register(root: MenuSubRoot | undefined): void {
    if (root === this.registeredWith) return;
    this.registeredWith?.removeTrigger(this);
    this.registeredWith = root;
    root?.addTrigger(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.register(undefined);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.register(this.subRoot);
  }

  protected choose(event: Event): void {
    // A pointer leaves focus here; the keyboard goes into the submenu.
    this.subRoot?.openMenu((event as MouseEvent).detail ? 'none' : 'first', { trigger: this });
  }

  protected override renderContent(): unknown {
    return html`<slot></slot><span class="chevron">${chevronRightIcon()}</span>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const root = this.subRoot;
    const open = root?.open === true;
    const { control } = this;
    control.setAttribute('aria-haspopup', 'menu');
    control.setAttribute('aria-expanded', String(open));
    // An id cannot be followed out of the shadow root; an element reference can.
    if ('ariaControlsElements' in Element.prototype) {
      control.ariaControlsElements = open && root.content ? [root.content] : null;
    }
    this.dataset.state = open ? 'open' : 'closed';
  }
}

/** A set of related items, named by the label inside it. */
export abstract class MenuGroup extends LitElement {
  static override styles: CSSResultGroup = menuGroupStyles;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('[role="group"]'),
      labelledBy: () => [
        flatDescendants(this).find(
          (element) => element instanceof MenuLabel && closestOfType(element, MenuGroup) === this,
        ),
      ],
    });
  }

  override render() {
    return html`<div role="group"><slot></slot></div>`;
  }
}

/** A group of which one radio item is chosen. */
export abstract class MenuRadioGroup extends MenuGroup {
  /** The value of the chosen item. */
  @property({ type: String }) value?: string;

  /** A radio item of this group was chosen. */
  choose(value: string): void {
    if (value === this.value) return;
    const root = closestOfType(this, MenuContent)?.root;
    const change = new CustomEvent(`${root?.menuName}-value-change`, {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { value },
    });
    if (!root || this.dispatchEvent(change)) this.value = value;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (!changed.has('value')) return;
    flatDescendants(this).forEach((element) => {
      if (element instanceof MenuRadioItem) element.requestUpdate();
    });
  }
}

export abstract class MenuLabel extends LitElement {
  static override styles: CSSResultGroup = menuLabelStyles;

  /** Lines its text up with items that have an icon. */
  @property({ type: Boolean, reflect: true }) inset = false;

  override render() {
    return html`<div part="label" class="label"><slot></slot></div>`;
  }
}

export abstract class MenuSeparator extends LitElement {
  static override styles: CSSResultGroup = menuSeparatorStyles;

  override render() {
    return html`<div part="separator" class="separator" role="separator"></div>`;
  }
}

/** The keys that run an item's action. It is text: it binds nothing. */
export abstract class MenuShortcut extends LitElement {
  static override styles: CSSResultGroup = menuShortcutStyles;

  override render() {
    return html`<span part="shortcut" class="shortcut"><slot></slot></span>`;
  }
}
