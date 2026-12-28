import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { DisclosurePanel, panelStyles } from '../_internal/disclosure.js';
import { closestOfType, flatDescendants } from '../_internal/focus.js';
import { chevronDownIcon, chevronUpIcon } from '../_internal/icons.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { focusStyle } from '../_internal/state-styles.js';

export type AccordionType = 'single' | 'multiple';

export interface AccordionValueChangeDetail {
  /** The values of the open items, separated by commas. */
  value: string;
  values: string[];
}

const split = (value: string): string[] => value.split(',').filter(Boolean);

let ids = 0;

/**
 * Stacked sections, each with a heading that opens and closes it. With
 * `type="single"` one is open at a time; with `type="multiple"` any number.
 *
 * Give each item a `value`. Setting `value` from a script fires nothing; a
 * user's press fires `accordion-value-change` first, and `preventDefault()`
 * keeps things as they are. The event bubbles, so check `event.target` when
 * accordions are nested.
 *
 * On a heading button, Enter and Space toggle, the up and down arrows move to
 * the next heading, and Home and End to the first and last.
 *
 * The element has `data-orientation`, and `data-disabled`.
 *
 * @element shadcn-accordion
 *
 * @slot - `shadcn-accordion-item` elements.
 *
 * @fires {CustomEvent<AccordionValueChangeDetail>} accordion-value-change -
 * Before a user opens or closes an item. Cancelable. Detail `{ value, values }`.
 * @fires {CustomEvent<{ value: string }>} accordion-change - Deprecated: use
 * `accordion-value-change`. After the change.
 *
 * @csspart accordion - The box around the items.
 */
@customElement('shadcn-accordion')
export class Accordion extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .accordion {
      display: flex;
      flex-direction: column;
    }
  `;

  private _value = '';
  private _hasValue = false;

  /** Whether one item can be open, or several. */
  @property({ type: String }) type: AccordionType = 'single';

  /** With `type="single"`, whether the open item can be closed again. */
  @property({ type: Boolean }) collapsible = false;

  /** Stops a user from opening or closing any item. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The level of the headings, 1 to 6, to fit the outline of the page. */
  @property({ type: Number, attribute: 'heading-level' }) headingLevel = 3;

  /** The values of the open items, separated by commas. */
  @property({ type: String })
  get value(): string {
    return this._hasValue ? this._value : this.marked.join(',');
  }

  set value(value: string | readonly string[]) {
    this._value = Array.isArray(value) ? value.join(',') : String(value ?? '');
    this._hasValue = true;
    this.requestUpdate('value');
    this.updateParts();
  }

  /** The values of the open items as a list. */
  get values(): string[] {
    return split(this.value);
  }

  set values(values: readonly string[]) {
    this.value = values;
  }

  constructor() {
    super();
    this.addEventListener('keydown', this.handleKeyDown);
  }

  private get parts(): (AccordionItem | AccordionTrigger | AccordionContent)[] {
    return flatDescendants(this).filter(
      (element): element is AccordionItem | AccordionTrigger | AccordionContent =>
        (element instanceof AccordionItem ||
          element instanceof AccordionTrigger ||
          element instanceof AccordionContent) &&
        closestOfType(element, Accordion) === this,
    );
  }

  private get items(): AccordionItem[] {
    return this.parts.filter((part) => part instanceof AccordionItem);
  }

  /** The items marked `open` before the accordion had a value. */
  private get marked(): string[] {
    const keys = this.items.filter((item) => item.markedOpen).map((item) => item.key);
    return this.type === 'multiple' ? keys : keys.slice(0, 1);
  }

  private get openKeys(): string[] {
    return this.type === 'multiple' ? this.values : this.values.slice(0, 1);
  }

  private next(key: string, open: boolean): string[] {
    const others = this.openKeys.filter((each) => each !== key);
    if (this.type === 'multiple') return open ? [...others, key] : others;
    return open ? [key] : others;
  }

  /** @internal */
  isOpen(item: AccordionItem): boolean {
    return this.openKeys.includes(item.key);
  }

  /** @internal A script opened or closed an item. */
  set(item: AccordionItem, open: boolean): void {
    // Until the first render, the items only say what starts open.
    if (this.hasUpdated) this.value = this.next(item.key, open);
    else this.updateParts();
  }

  /** @internal A user asked to open or close an item. Returns whether it happened. */
  request(item: AccordionItem, open: boolean): boolean {
    if (this.disabled || item.disabled || open === this.isOpen(item)) return false;
    const values = this.next(item.key, open);
    const value = values.join(',');
    const allowed = this.dispatchEvent(
      new CustomEvent<AccordionValueChangeDetail>('accordion-value-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { value, values },
      }),
    );
    if (!allowed) return false;
    this.value = values;
    this.dispatchEvent(new CustomEvent('accordion-change', { bubbles: true, composed: true, detail: { value } }));
    return true;
  }

  /** @internal Renders the items and their parts again. */
  updateParts(): void {
    this.parts.forEach((part) => part.requestUpdate());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.orientation = 'vertical';
    this.toggleAttribute('data-disabled', this.disabled);
    this.updateParts();
  }

  override render() {
    return html`<div part="accordion" class="accordion"><slot @slotchange=${() => this.updateParts()}></slot></div>`;
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const triggers = this.parts.filter((part) => part instanceof AccordionTrigger);
    const path = event.composedPath();
    const from = triggers.find((trigger) => path.includes(trigger));
    if (!from) return;
    const enabled = triggers.filter((trigger) => trigger === from || !trigger.inactive);
    const index = enabled.indexOf(from);

    let to: number;
    if (event.key === 'ArrowDown') to = (index + 1) % enabled.length;
    else if (event.key === 'ArrowUp') to = (index - 1 + enabled.length) % enabled.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = enabled.length - 1;
    else return;
    event.preventDefault();
    enabled[to].focus();
  };
}

/**
 * One section of a `shadcn-accordion`: a `shadcn-accordion-trigger` and a
 * `shadcn-accordion-content`.
 *
 * The element has `data-state`, `open` or `closed`, and `data-disabled`.
 *
 * @element shadcn-accordion-item
 *
 * @slot - The trigger and the content.
 * @slot trigger - Deprecated: use `shadcn-accordion-trigger`. With a child in
 * this slot, the item draws the trigger and content itself, and the other
 * children are the content.
 *
 * @csspart accordion-item - The box, with the line under it.
 * @csspart accordion-trigger - Deprecated form only: the heading button.
 * @csspart accordion-content - Deprecated form only: the box around the content.
 */
@customElement('shadcn-accordion-item')
export class AccordionItem extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    :host(:not(:last-of-type)) .item {
      border-block-end: 1px solid var(--border);
    }
  `;

  private readonly madeUp = `accordion-item-${(ids += 1)}`;
  private observer?: MutationObserver;
  private _open = false;

  /** What stands for this item in the accordion's `value`. One is made up if left out. */
  @property({ type: String }) value = '';

  /** Stops a user from opening or closing it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Whether its content is shown. */
  @property({ type: Boolean })
  get open(): boolean {
    return this.accordion?.isOpen(this) ?? this._open;
  }

  set open(value: boolean) {
    this._open = Boolean(value);
    if (this.accordion) this.accordion.set(this, this._open);
    this.requestUpdate();
  }

  /** @internal */
  get markedOpen(): boolean {
    return this._open;
  }

  /** @internal */
  get key(): string {
    return this.value || this.madeUp;
  }

  private get accordion(): Accordion | undefined {
    return closestOfType(this, Accordion);
  }

  /** @internal */
  get inactive(): boolean {
    return this.disabled || Boolean(this.accordion?.disabled);
  }

  private ownPart<T>(type: abstract new (...args: never[]) => T): T | undefined {
    return flatDescendants(this).find(
      (element) => element instanceof type && closestOfType(element, AccordionItem) === this,
    ) as T | undefined;
  }

  /** @internal */
  get trigger(): AccordionTrigger | undefined {
    return this.ownPart(AccordionTrigger);
  }

  /** @internal */
  get content(): AccordionContent | undefined {
    return this.ownPart(AccordionContent);
  }

  /** @internal */
  updateParts(): void {
    for (const part of flatDescendants(this)) {
      if (
        (part instanceof AccordionTrigger || part instanceof AccordionContent) &&
        closestOfType(part, AccordionItem) === this
      ) {
        part.requestUpdate();
      }
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer = new MutationObserver(() => this.requestUpdate());
    this.observer.observe(this, { childList: true });
    this.requestUpdate();
    this.accordion?.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.open ? 'open' : 'closed';
    this.toggleAttribute('data-disabled', this.inactive);
    this.updateParts();
  }

  override render() {
    // The form of 0.2.1: the item is given only the label and the body.
    const content = this.querySelector(':scope > [slot="trigger"]')
      ? html`<shadcn-accordion-trigger exportparts="trigger: accordion-trigger, header, icon">
            <slot name="trigger"></slot>
          </shadcn-accordion-trigger>
          <shadcn-accordion-content exportparts="content: accordion-content, panel">
            <slot></slot>
          </shadcn-accordion-content>`
      : html`<slot></slot>`;
    return html`<div part="accordion-item" class="item">${content}</div>`;
  }
}

/**
 * The heading of an item: a button that opens and closes it, with a chevron.
 *
 * `aria-label` set on the element names the button.
 *
 * The element has `data-state`, `data-panel-open` while open, and
 * `data-disabled`.
 *
 * @element shadcn-accordion-trigger
 *
 * @slot - The label. An icon beside it is 1rem.
 *
 * @csspart header - The heading.
 * @csspart trigger - The button.
 * @csspart icon - The chevron.
 */
@customElement('shadcn-accordion-trigger')
export class AccordionTrigger extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      display: flex;
    }

    button {
      box-sizing: border-box;
      display: flex;
      flex: 1;
      align-items: flex-start;
      justify-content: space-between;
      min-width: 0;
      margin: 0;
      padding: 0;
      padding-block: var(--spacing-2-5);
      border: 1px solid transparent;
      border-radius: var(--radius-lg);
      background: transparent;
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      text-align: start;
      cursor: pointer;
      outline: none;
      transition:
        color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    button:hover {
      text-decoration: underline;
    }

    button:focus-visible {
      ${focusStyle}
    }

    button:disabled {
      pointer-events: none;
      opacity: 0.5;
    }

    button[aria-disabled='true'] {
      cursor: default;
    }

    .icon {
      display: flex;
      flex-shrink: 0;
      margin-inline-start: auto;
      padding-inline-start: var(--spacing-4);
      color: var(--muted-foreground);
      pointer-events: none;
    }

    .icon svg,
    ::slotted(svg) {
      flex-shrink: 0;
      width: 1rem;
      height: 1rem;
    }
  `;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('button') });
  }

  private get item(): AccordionItem | undefined {
    return closestOfType(this, AccordionItem);
  }

  private get accordion(): Accordion | undefined {
    return closestOfType(this, Accordion);
  }

  /** @internal */
  get inactive(): boolean {
    return this.item?.inactive ?? false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
    this.item?.updateParts();
  }

  private handleClick(): void {
    const { item, accordion } = this;
    if (!item || !accordion) return;
    const open = !item.open;
    if (!open && accordion.type === 'single' && !accordion.collapsible) return;
    accordion.request(item, open);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const open = this.item?.open ?? false;
    this.dataset.state = open ? 'open' : 'closed';
    this.toggleAttribute('data-panel-open', open);
    this.toggleAttribute('data-disabled', this.inactive);

    // An id cannot be followed out of a shadow root; an element reference can.
    const button = this.renderRoot.querySelector('button')!;
    if ('ariaControlsElements' in button) {
      const content = open ? this.item?.content : undefined;
      if (content) button.ariaControlsElements = [content];
      else mirrorAttribute(button, 'aria-controls', null);
    }
  }

  override render() {
    const { item, accordion } = this;
    const open = item?.open ?? false;
    // Open, and a press would not close it.
    const locked = open && accordion?.type === 'single' && !accordion.collapsible;
    const level = Math.min(6, Math.max(1, Math.round(accordion?.headingLevel || 3)));
    return html`<div part="header" class="header" role="heading" aria-level=${level}>
      <button
        part="trigger"
        type="button"
        aria-expanded=${open}
        aria-disabled=${locked ? 'true' : 'false'}
        ?disabled=${this.inactive}
        @click=${this.handleClick}
      >
        <slot></slot>
        <span part="icon" class="icon">${open ? chevronUpIcon() : chevronDownIcon()}</span>
      </button>
    </div>`;
  }
}

/**
 * The body of an item. Its height animates, and while open it grows with its
 * content. It is a region named by the trigger. Closed, it is out of the Tab
 * order and the accessibility tree, and find in page still finds what is in it
 * and opens it, where the browser has `hidden="until-found"`.
 *
 * The element has no box of its own: style `::part(content)`.
 *
 * @element shadcn-accordion-content
 *
 * @slot - The content.
 *
 * @csspart panel - What opens and closes. Its `transition` sets the speed.
 * @csspart content - The box around the content, with the padding.
 */
@customElement('shadcn-accordion-content')
export class AccordionContent extends DisclosurePanel {
  static override styles = [
    panelStyles,
    css`
      .panel {
        color: var(--foreground);
        font-family: var(--font-sans);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      .content {
        padding-block-end: var(--spacing-2-5);
      }

      ::slotted(a) {
        color: inherit;
        /* Important: a page reset's a { text-decoration: none } would unmark the link. */
        text-decoration-line: underline !important;
        text-underline-offset: 3px;
      }

      ::slotted(p:not(:last-child)) {
        margin-block-end: var(--spacing-4);
      }
    `,
  ];

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.panel'),
      labelledBy: () => [this.item?.trigger],
    });
  }

  private get item(): AccordionItem | undefined {
    return closestOfType(this, AccordionItem);
  }

  protected get expanded(): boolean {
    return this.item?.open ?? false;
  }

  protected override get locked(): boolean {
    return this.item?.inactive ?? false;
  }

  protected override get panelRole(): string {
    return 'region';
  }

  protected reveal(): boolean {
    const { item } = this;
    const accordion = closestOfType(this, Accordion);
    return item && accordion ? accordion.request(item, true) : false;
  }

  protected get returnFocusTo(): HTMLElement | undefined {
    return this.item?.trigger;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
    // The trigger points at the content, which has only now come.
    this.item?.updateParts();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-accordion': Accordion;
    'shadcn-accordion-item': AccordionItem;
    'shadcn-accordion-trigger': AccordionTrigger;
    'shadcn-accordion-content': AccordionContent;
  }
}
