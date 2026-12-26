import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { closestOfType, flatDescendants, rendered, tabbableElements } from '../_internal/focus.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { chosenStyle, focusStyle } from '../_internal/state-styles.js';

export type TabsOrientation = 'horizontal' | 'vertical';
export type TabsActivationMode = 'automatic' | 'manual';
export type TabsListVariant = 'default' | 'line';

export interface TabsValueChangeDetail {
  value: string;
}

/**
 * Panels of which one is shown at a time, chosen by its tab. Give a tab and its
 * panel the same `value`. With no `value`, the first tab that is not disabled is
 * selected.
 *
 * Setting `value` from a script fires nothing. A user's choice fires
 * `tabs-value-change` first, and `preventDefault()` keeps the selection. The
 * event bubbles, so check `event.target` when tabs are nested.
 *
 * The list is one Tab stop. The arrow keys that run along it, Home and End move
 * between tabs, following the text direction, and select the tab they reach.
 * With `activation-mode="manual"` they only move, and Enter or Space selects.
 *
 * The element has `data-orientation` and `data-activation-direction`: `left`,
 * `right`, `up`, `down` or `none`, from the tab selected before to this one.
 *
 * @element shadcn-tabs
 *
 * @slot - A `shadcn-tabs-list` and `shadcn-tabs-content` elements.
 *
 * @fires {CustomEvent<TabsValueChangeDetail>} tabs-value-change - Before a user
 * changes the selection. Cancelable. Detail `{ value }`.
 * @fires {CustomEvent<TabsValueChangeDetail>} tabs-change - Deprecated: use
 * `tabs-value-change`. After the change.
 */
@customElement('shadcn-tabs')
export class Tabs extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
    }

    :host([orientation='vertical']) {
      flex-direction: row;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** The `value` of the selected tab. */
  @property({ type: String, reflect: true }) value = '';

  /** Whether the tabs run across, above the panel, or down, beside it. */
  @property({ type: String, reflect: true }) orientation: TabsOrientation = 'horizontal';

  /** Whether the arrow keys select the tab they reach, or Enter and Space do. */
  @property({ type: String, attribute: 'activation-mode' }) activationMode: TabsActivationMode = 'automatic';

  private observer?: MutationObserver;
  private focused?: TabsTrigger;
  private selected?: TabsTrigger;
  private direction = 'none';

  constructor() {
    super();
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('focusout', this.handleFocusOut);
  }

  /** The tabs and panels of this one, not those of tabs nested in it. */
  private get parts(): Element[] {
    return flatDescendants(
      this,
      (element) => element instanceof Tabs || element.parentElement instanceof TabsContent,
    ).filter((element) => closestOfType(element, Tabs) === this);
  }

  private get triggers(): TabsTrigger[] {
    return this.parts.filter((part) => part instanceof TabsTrigger);
  }

  /** @internal A user chose a tab. */
  select(trigger: TabsTrigger): void {
    const { value } = trigger;
    if (trigger.disabled || value === this.value) return;
    const init = { bubbles: true, composed: true, detail: { value } };
    const event = new CustomEvent<TabsValueChangeDetail>('tabs-value-change', { ...init, cancelable: true });
    if (!this.dispatchEvent(event)) return;
    this.value = value;
    this.dispatchEvent(new CustomEvent<TabsValueChangeDetail>('tabs-change', init));
  }

  /** Gives every part its state. */
  private sync(): void {
    const parts = this.parts;
    const triggers = parts.filter((part) => part instanceof TabsTrigger);
    const contents = parts.filter((part) => part instanceof TabsContent);
    const enabled = triggers.filter((trigger) => !trigger.disabled);

    let selected = triggers.find((trigger) => trigger.value === this.value);
    // The selected tab was taken away, or none was ever named.
    const lost = this.selected && !triggers.includes(this.selected) && this.selected.value === this.value;
    if (!selected && (!this.value || lost) && enabled.length) {
      selected = enabled[0];
      this.value = selected.value;
    }
    const changed = selected !== this.selected;
    if (changed) this.moved(this.selected, selected);
    this.selected = selected;

    const stop =
      enabled.find((trigger) => trigger === this.focused) ??
      enabled.find((trigger) => trigger === selected) ??
      enabled[0];

    for (const part of parts) {
      if (part instanceof TabsList) part.orientation = this.orientation;
    }
    for (const trigger of triggers) {
      const list = closestOfType(trigger, TabsList);
      trigger.active = trigger === selected;
      trigger.tabStop = trigger === stop;
      trigger.orientation = this.orientation;
      trigger.variant = list?.variant ?? 'default';
      trigger.controls = contents.find((content) => content.value === trigger.value);
    }
    for (const content of contents) {
      content.active = content.value === this.value;
      content.trigger = triggers.find((trigger) => trigger.value === content.value);
      content.dataset.orientation = this.orientation;
      content.dataset.activationDirection = this.direction;
    }
    this.dataset.activationDirection = this.direction;
    // Not from `value` changing: the first tabs are only found once their list has rendered.
    if (changed) void this.reveal();
  }

  private moved(from: TabsTrigger | undefined, to: TabsTrigger | undefined): void {
    this.direction = 'none';
    if (!from?.isConnected || !to) return;
    const [before, after] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
    const across = this.orientation === 'horizontal';
    const step = across ? after.x - before.x : after.y - before.y;
    if (step > 0) this.direction = across ? 'right' : 'down';
    else if (step < 0) this.direction = across ? 'left' : 'up';
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new MutationObserver(() => this.requestUpdate());
    this.observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['value', 'disabled', 'variant'],
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.orientation = this.orientation;
    this.sync();
  }

  /** Scrolls a list that does not fit until the selected tab shows. */
  private async reveal(): Promise<void> {
    const trigger = this.selected;
    if (!trigger) return;
    await rendered(this);
    closestOfType(trigger, TabsList)?.reveal(trigger);
  }

  override render() {
    return html`<slot @slotchange=${() => this.requestUpdate()}></slot>`;
  }

  private handleFocusIn = (event: FocusEvent): void => {
    const path = event.composedPath();
    const trigger = this.triggers.find((each) => path.includes(each));
    if (!trigger) return;
    this.focused = trigger;
    this.sync();
  };

  private handleFocusOut = (): void => {
    if (!this.focused) return;
    this.focused = undefined;
    // Moving to another tab brings `focusin` straight after this.
    queueMicrotask(() => this.sync());
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const path = event.composedPath();
    const triggers = this.triggers;
    const from = triggers.find((trigger) => path.includes(trigger));
    if (!from) return;
    const enabled = triggers.filter((trigger) => trigger === from || !trigger.disabled);
    const index = enabled.indexOf(from);

    let [forward, back] = ['ArrowRight', 'ArrowLeft'];
    if (this.orientation === 'vertical') [forward, back] = ['ArrowDown', 'ArrowUp'];
    else if (isRtl(from)) [forward, back] = [back, forward];

    let to: number;
    if (event.key === forward) to = (index + 1) % enabled.length;
    else if (event.key === back) to = (index - 1 + enabled.length) % enabled.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = enabled.length - 1;
    else return;
    event.preventDefault();
    enabled[to].focus();
    from.dispatchEvent(new CustomEvent('tab-navigate', { bubbles: true, composed: true, detail: { key: event.key } }));
    if (this.activationMode === 'automatic') this.select(enabled[to]);
  };
}

/**
 * The row or column of tabs. Name it with `aria-label` or `aria-labelledby`.
 * One that does not fit scrolls.
 *
 * The element has `data-orientation` and `data-variant`.
 *
 * @element shadcn-tabs-list
 *
 * @slot - `shadcn-tabs-trigger` elements.
 *
 * @csspart list - The element with the `tablist` role.
 */
@customElement('shadcn-tabs-list')
export class TabsList extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      align-self: flex-start;
      min-width: 0;
      max-width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    /* Focus rings and the line of the line variant are inside the padding, or scrolling would cut them off. */
    .list {
      box-sizing: border-box;
      display: flex;
      flex: 1;
      align-items: stretch;
      min-width: 0;
      height: var(--spacing-8);
      padding: 3px;
      overflow: auto;
      border-radius: var(--radius-lg);
      background-color: var(--muted);
      color: var(--muted-foreground);
      scrollbar-width: none;
    }

    .vertical {
      flex-direction: column;
      height: fit-content;
    }

    .line {
      gap: var(--spacing-1);
      border-radius: 0;
      background-color: transparent;
    }
  `;

  /** `line` marks the selected tab with a line in place of a raised box. */
  @property({ type: String, reflect: true }) variant: TabsListVariant = 'default';

  /** Set by the tabs. */
  @property({ type: String }) orientation: TabsOrientation = 'horizontal';

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="tablist"]') });
  }

  /** @internal Scrolls the list, and nothing around it, to show a tab. */
  reveal(trigger: TabsTrigger): void {
    const list = this.renderRoot.querySelector('.list');
    if (!list) return;
    const view = list.getBoundingClientRect();
    const box = trigger.getBoundingClientRect();
    if (box.left < view.left) list.scrollLeft += box.left - view.left - 3;
    else if (box.right > view.right) list.scrollLeft += box.right - view.right + 3;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.orientation = this.orientation;
    this.dataset.variant = this.variant;
  }

  override render() {
    return html`<div
      part="list"
      class="list ${this.orientation} ${this.variant}"
      role="tablist"
      aria-orientation=${this.orientation}
    >
      <slot></slot>
    </div>`;
  }
}

/**
 * A tab. `aria-label` set on the element names it, for one with only an icon.
 *
 * The element has `data-active` while selected, `data-disabled` and
 * `data-orientation`.
 *
 * @element shadcn-tabs-trigger
 *
 * @slot - The label. An icon beside text is 1rem; mark it with
 * `data-icon="inline-start"` or `"inline-end"`.
 *
 * @fires tab-select - Deprecated: use `tabs-value-change`. When it is pressed.
 * @fires tab-navigate - Deprecated: listen for `keydown` or `focusin`. When an
 * arrow key, Home or End moves from it.
 *
 * @csspart trigger - The button.
 */
@customElement('shadcn-tabs-trigger')
export class TabsTrigger extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex: 1 0 auto;
    }

    :host([hidden]) {
      display: none;
    }

    button {
      position: relative;
      box-sizing: border-box;
      display: inline-flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1-5);
      margin: 0;
      padding: 0.125rem var(--spacing-1-5);
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      background: transparent;
      color: light-dark(color-mix(in oklab, var(--foreground) 60%, transparent), var(--muted-foreground));
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      white-space: nowrap;
      cursor: pointer;
      outline: none;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    :host([data-orientation='vertical']) button {
      justify-content: flex-start;
    }

    button:hover {
      color: var(--foreground);
    }

    button[data-active] {
      border-color: light-dark(transparent, var(--input));
      background-color: light-dark(var(--background), color-mix(in oklab, var(--input) 30%, transparent));
      box-shadow: var(--shadow-sm);
      color: var(--foreground);
    }

    .line[data-active] {
      border-color: transparent;
      background-color: transparent;
      box-shadow: none;
    }

    button::after {
      content: '';
      position: absolute;
      background-color: var(--foreground);
      opacity: 0;
      transition: opacity var(--transition-fast);
    }

    :host([data-orientation='horizontal']) button::after {
      inset-inline: 0;
      bottom: -4px;
      height: 2px;
    }

    :host([data-orientation='vertical']) button::after {
      inset-block: 0;
      inset-inline-end: -0.25rem;
      width: 2px;
    }

    .line[data-active]::after {
      opacity: 1;
    }

    button:focus-visible {
      ${focusStyle}
      outline: 1px solid var(--ring);
      outline-offset: 0;
    }

    button:disabled {
      pointer-events: none;
      opacity: 0.5;
    }

    .icon-start {
      padding-inline-start: var(--spacing-1);
    }

    .icon-end {
      padding-inline-end: var(--spacing-1);
    }

    ::slotted(svg) {
      flex-shrink: 0;
      width: 1rem;
      height: 1rem;
      pointer-events: none;
    }

    @media (forced-colors: active) {
      button[data-active],
      .line[data-active] {
        ${chosenStyle}
      }
    }
  `;

  /** The panel this tab shows has the same value. */
  @property({ type: String }) value = '';

  /** Keeps a user from selecting it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Set by the tabs: whether it is selected. */
  @property({ type: Boolean }) active = false;

  /** @internal */
  @property({ attribute: false }) tabStop = false;

  /** @internal */
  @property({ attribute: false }) orientation: TabsOrientation = 'horizontal';

  /** @internal */
  @property({ attribute: false }) variant: TabsListVariant = 'default';

  /** @internal The panel it shows. */
  @property({ attribute: false }) controls?: HTMLElement;

  private icons = '';

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('button') });
  }

  private get button(): HTMLButtonElement | null {
    return this.renderRoot.querySelector('button');
  }

  /**
   * Deprecated: use `click()`.
   * @deprecated Use `click()`.
   */
  select = (): void => this.click();

  override click(): void {
    this.button?.click();
  }

  override focus(options?: FocusOptions): void {
    this.button?.focus(options);
  }

  private handleClick(): void {
    this.dispatchEvent(
      new CustomEvent('tab-select', { bubbles: true, composed: true, detail: { value: this.value } }),
    );
    closestOfType(this, Tabs)?.select(this);
  }

  private findIcons(event: Event): void {
    const marked = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).map((each) => each.getAttribute('data-icon'));
    this.icons = `${marked.includes('inline-start') ? 'icon-start' : ''} ${marked.includes('inline-end') ? 'icon-end' : ''}`;
    this.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-active', this.active);
    this.toggleAttribute('data-disabled', this.disabled);
    this.dataset.orientation = this.orientation;

    // An id cannot be followed out of a shadow root; an element reference can.
    const button = this.button!;
    if ('ariaControlsElements' in button) {
      if (this.controls) button.ariaControlsElements = [this.controls];
      else mirrorAttribute(button, 'aria-controls', null);
    }
  }

  override render() {
    return html`<button
      part="trigger"
      class="${this.variant} ${this.icons}"
      type="button"
      role="tab"
      aria-selected=${this.active}
      tabindex=${this.tabStop ? 0 : -1}
      ?disabled=${this.disabled}
      ?data-active=${this.active}
      @click=${this.handleClick}
    >
      <slot @slotchange=${this.findIcons}></slot>
    </button>`;
  }
}

/**
 * The panel of a tab, named by it. It takes focus itself when nothing in it can.
 *
 * To leave the content out of the page until the panel is first shown, put it in
 * a `<template>`.
 *
 * The element has `data-active` while shown, `data-orientation` and
 * `data-activation-direction`.
 *
 * @element shadcn-tabs-content
 *
 * @slot - The content.
 *
 * @csspart content - The element with the `tabpanel` role.
 */
@customElement('shadcn-tabs-content')
export class TabsContent extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: 1;
      min-width: 0;
    }

    :host(:not([data-active])),
    :host([hidden]) {
      display: none;
    }

    .content {
      border-radius: var(--radius-md);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      outline: none;
    }

    .content:focus-visible {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
    }
  `;

  /** The tab with the same value shows this panel. */
  @property({ type: String }) value = '';

  /** Set by the tabs: whether it is shown. */
  @property({ type: Boolean }) active = false;

  /** @internal The tab that shows it. */
  @property({ attribute: false }) trigger?: TabsTrigger;

  private observer?: MutationObserver;
  private readonly stamped = new WeakSet<HTMLTemplateElement>();

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.content'),
      labelledBy: () => [this.trigger],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new MutationObserver(() => this.requestUpdate());
    this.observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'href', 'tabindex', 'hidden', 'inert', 'contenteditable'],
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-active', this.active);
    if (!this.active) return;
    this.stamp();
    void this.offerFocus();
  }

  /** Adds what a template holds, once. */
  private stamp(): void {
    for (const template of this.querySelectorAll<HTMLTemplateElement>(':scope > template')) {
      if (this.stamped.has(template)) continue;
      this.stamped.add(template);
      this.append(template.content.cloneNode(true));
    }
  }

  private async offerFocus(): Promise<void> {
    await rendered(this);
    const panel = this.renderRoot.querySelector('.content')!;
    if (tabbableElements(this).some((element) => element !== panel)) panel.removeAttribute('tabindex');
    else panel.setAttribute('tabindex', '0');
  }

  override render() {
    return html`<div part="content" class="content" role="tabpanel"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-tabs': Tabs;
    'shadcn-tabs-list': TabsList;
    'shadcn-tabs-trigger': TabsTrigger;
    'shadcn-tabs-content': TabsContent;
  }
}
