import { css, html, LitElement, nothing, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { closestOfType } from '../_internal/focus.js';
import { FormControl, type FormValue, type Validity } from '../_internal/form-control.js';
import { chevronDownIcon, chevronUpIcon, checkIcon } from '../_internal/icons.js';
import {
  followPointer,
  ForwardedClicks,
  Highlight,
  ListGroup,
  ListItem,
  ListLabel,
  ListObserver,
  ListSeparator,
  pointControls,
} from '../_internal/list.js';
import { joinStyles } from '../_internal/join.js';
import { visuallyHiddenStyles } from '../_internal/list-styles.js';
import { ListOverlay, ListPopup } from '../_internal/list-popup.js';
import { asList, missingMessage, pageStep, sameList } from '../_internal/list-values.js';
import { Typeahead } from '../_internal/menu-typeahead.js';
import { mirrorAttribute } from '../_internal/naming.js';
import type { OpenChangeDetail, OpenChangeReason, TriggerElement } from '../_internal/overlay-root.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type { OpenChangeDetail, OpenChangeReason };

export type SelectTriggerSize = 'default' | 'sm';

export interface SelectValueChangeDetail {
  /** The new value; the first one with `multiple`, or an empty string. */
  value: string;
  /** Every new value. */
  values: string[];
}

export interface SelectChangeDetail {
  value: string;
  label: string;
}

/**
 * Choosing from a list of options that drops down from a button. It is a form
 * control: it is submitted, validated, reset and named by labels as a native
 * `select` is.
 *
 * Put a `shadcn-select-trigger` and a `shadcn-select-content` with
 * `shadcn-select-item` elements in it.
 *
 * Focus stays on the trigger. Enter, Space, Up and Down open the list at the
 * selected option; typing finds an option, and on a closed list chooses it.
 *
 * @element shadcn-select
 *
 * @slot - The trigger and the content.
 *
 * @fires input - The native event, when the user chooses.
 * @fires change - The native event, when the user chooses.
 * @fires {CustomEvent<SelectValueChangeDetail>} select-value-change - Before a
 * user's choice changes the value. Cancelable. Detail `{ value, values }`.
 * @fires {CustomEvent<OpenChangeDetail>} select-open-change - Before a user
 * action opens or closes the list. Cancelable. Detail `{ open, reason }`.
 * @fires {CustomEvent<SelectChangeDetail>} select-change - Deprecated: use
 * `change` or `select-value-change`. After a choice, without `multiple`.
 */
@customElement('shadcn-select')
export class Select extends FormControl {
  static override styles = [
    visuallyHiddenStyles,
    css`
      :host {
        display: inline-block;
        min-width: 0;
        font-family: var(--font-sans);
      }

      :host([hidden]) {
        display: none;
      }
    `,
  ];

  /** The popup's open state. For the parts of the select. */
  readonly overlay = new ListOverlay();

  private _values: string[] = [];
  private _customValidity = '';
  private _registered?: TriggerElement;
  private readonly typeahead = new Typeahead();
  private readonly forwardedClicks = new ForwardedClicks(this);
  private readonly observer = new ListObserver(this, () => this.requestUpdate());

  /** The option the keys are on. For the parts of the select. */
  readonly highlight = new Highlight<SelectItem>({
    host: this,
    items: () => this.reachable,
    control: () => this.control,
    announce: (text) => this.announce(text),
  });

  /** Lets the user choose several options. The list stays open while they do. */
  @property({ type: Boolean, reflect: true }) multiple = false;

  /** Shown while nothing is chosen. */
  @property({ type: String }) placeholder = 'Select an option';

  /**
   * The chosen value, or an empty string. With `multiple`, the first one; see
   * `values`. It may be set before the option for it is added.
   */
  @property({ type: String })
  get value(): string {
    return this._values[0] ?? '';
  }

  set value(value: string) {
    this.setValues(value ? [String(value)] : []);
  }

  /** Every chosen value. As an attribute it is a JSON array. */
  @property({ type: Array })
  get values(): string[] {
    return [...this._values];
  }

  set values(values: string[]) {
    this.setValues(asList(values));
  }

  /** Whether the list is shown. Setting it from a script fires nothing. */
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this.overlay.open;
  }

  set open(value: boolean) {
    this.overlay.open = value;
  }

  /** The labels of the chosen options that exist. */
  get selectedLabels(): string[] {
    const items = this.items;
    return this._values.flatMap((value) => items.find((item) => item.value === value)?.textValue ?? []);
  }

  constructor() {
    super();
    this.overlay.eventName = 'select-open-change';
    this.overlay.changed = () => this.openChanged();
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('keyup', this.handleKeyUp);
    this.addEventListener('click', this.handleClick);
    this.addEventListener('select-toggle', this.toggle);
    this.addEventListener('select-item-select', this.handleItemSelect);
    followPointer(this, SelectItem, (item) => {
      if (this.open) this.highlight.set(item, { scroll: false });
    });
  }

  private get trigger(): SelectTrigger | null {
    return this.querySelector('shadcn-select-trigger');
  }

  private get content(): SelectContent | null {
    return this.querySelector('shadcn-select-content');
  }

  private get items(): SelectItem[] {
    return [...this.querySelectorAll('shadcn-select-item')];
  }

  private get reachable(): SelectItem[] {
    return this.items.filter((item) => !item.disabled && item.shown);
  }

  private get selectedItem(): SelectItem | undefined {
    return this.reachable.find((item) => this._values.includes(item.value));
  }

  protected get control(): HTMLElement | null {
    return this.trigger?.button ?? null;
  }

  /** Whether it can be used: not disabled by itself or by a fieldset. */
  get inactive(): boolean {
    return this.isDisabled;
  }

  // --- The form --------------------------------------------------------------

  private setValues(values: string[]): void {
    if (sameList(values, this._values)) return;
    const old = this._values;
    this._values = values;
    this.requestUpdate('values', old);
    this.syncForm();
  }

  protected formValue(): FormValue {
    if (!this.multiple) return this.value;
    if (!this._values.length || !this.name) return null;
    const data = new FormData();
    for (const value of this._values) data.append(this.name, value);
    return data;
  }

  protected writeControl(): void {
    const control = this.control;
    if (control) mirrorAttribute(control, 'aria-required', this.required ? 'true' : null);
  }

  // A button has no value of its own to read.
  protected readControl(): void {}

  protected resetValue(): void {
    const list = this.getAttribute('values');
    const one = this.getAttribute('value');
    let values: unknown = one ? [one] : [];
    if (list) {
      try {
        values = JSON.parse(list);
      } catch {
        values = [];
      }
    }
    this._values = asList(values);
    this.requestUpdate();
  }

  protected restoreValue(state: FormValue): void {
    if (state instanceof FormData) this._values = state.getAll(this.name).map(String);
    else this._values = typeof state === 'string' && state ? [state] : [];
    this.requestUpdate();
  }

  protected override validate(): Validity {
    if (this._customValidity) return { flags: { customError: true }, message: this._customValidity };
    if (this.required && !this.value) return { flags: { valueMissing: true }, message: missingMessage() };
    return { flags: {}, message: '' };
  }

  override setCustomValidity(message: string): void {
    this._customValidity = message;
    super.setCustomValidity(message);
  }

  /** As on a native `select`, a label or `click()` focuses it and does not open the list. */
  override click(): void {
    this.focus();
  }

  // --- Choosing --------------------------------------------------------------

  private choose(item: SelectItem): void {
    if (this.isDisabled || item.disabled) return;
    const { value } = item;
    let next = [value];
    if (this.multiple) {
      const chosen = this._values.includes(value) ? this._values.filter((each) => each !== value) : [...this._values, value];
      // In the order of the options, as a native select submits them.
      const order = this.items.map((each) => each.value);
      next = chosen.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    if (!sameList(next, this._values) && this.emit<SelectValueChangeDetail>('select-value-change', { value: next[0] ?? '', values: next }, true)) {
      this._values = next;
      this.requestUpdate();
      this.commitUserChange();
      if (!this.multiple) this.emit<SelectChangeDetail>('select-change', { value, label: item.textValue });
    }
    if (!this.multiple) this.overlay.requestOpenChange(false, 'item-press');
  }

  private emit<T>(name: string, detail: T, cancelable = false): boolean {
    return this.dispatchEvent(new CustomEvent<T>(name, { bubbles: true, composed: true, cancelable, detail }));
  }

  // --- Opening ---------------------------------------------------------------

  /** Opens as a user action, at `item`. */
  private openAt(item: SelectItem | undefined): void {
    const trigger = this.trigger;
    if (!trigger || this.isDisabled) return;
    this.overlay.pressTrigger(trigger, true);
    if (this.open && item) this.highlight.set(item);
  }

  private close(reason: OpenChangeReason): void {
    this.overlay.requestOpenChange(false, reason);
  }

  private openChanged(): void {
    // A list that is fading out takes no focus: Tab moves on past it at once.
    // With `open` in the markup this can run before the content is upgraded.
    this.content?.setInert?.(!this.overlay.open);
    if (!this.overlay.open) {
      this.highlight.set(null);
      this.typeahead.reset();
    }
    this.requestUpdate('open', !this.overlay.open);
  }

  private toggle = (): void => {
    if (this.open) this.close('trigger-press');
    else this.openAt(this.selectedItem);
  };

  private handleClick = (event: MouseEvent): void => {
    const trigger = this.trigger;
    const control = this.control;
    if (!trigger || !control || !event.composedPath().includes(control)) return;
    // Safari does not focus a button that is clicked, and the keys need it.
    control.focus();
    if (this.forwardedClicks.take()) return;
    trigger.dispatchEvent(new CustomEvent('select-toggle', { bubbles: true, composed: true }));
  };

  private handleItemSelect = (event: Event): void => {
    const item = event.composedPath().find((node) => node instanceof SelectItem);
    if (item) this.choose(item);
  };

  // --- Keys ------------------------------------------------------------------

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || event.composedPath()[0] !== this.control) return;
    if (this.isDisabled) return;
    const { key } = event;
    const open = this.open;

    const printable = [...key].length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (printable && (key !== ' ' || this.typeahead.typing)) {
      event.preventDefault();
      const items = this.reachable;
      const current = open ? this.highlight.item : this.selectedItem;
      const found = this.typeahead.find(key, items, current ?? undefined);
      if (!found) return;
      if (open) this.highlight.set(found);
      else if (this.multiple) this.openAt(found);
      else this.choose(found);
      return;
    }
    if (event.ctrlKey || event.metaKey) return;

    if (!open) {
      const items = this.reachable;
      const target: Record<string, SelectItem | undefined> = {
        Enter: this.selectedItem ?? items[0],
        ' ': this.selectedItem ?? items[0],
        ArrowDown: this.selectedItem ?? items[0],
        ArrowUp: this.selectedItem ?? items[items.length - 1],
        Home: items[0],
        End: items[items.length - 1],
      };
      if (!(key in target)) return;
      event.preventDefault();
      this.openAt(target[key]);
      return;
    }

    const item = this.highlight.item;
    // For the events of earlier versions.
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape', 'Tab'].includes(key)) {
      item?.dispatchEvent(new CustomEvent('select-navigate', { bubbles: true, composed: true, detail: { key } }));
    }
    switch (key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!event.altKey) this.highlight.move(1);
        return;
      case 'ArrowUp':
        event.preventDefault();
        if (!event.altKey) return this.highlight.move(-1);
        if (item && !this.multiple) return this.choose(item);
        return this.close('trigger-press');
      case 'PageDown':
      case 'PageUp':
        event.preventDefault();
        return this.highlight.move(key === 'PageDown' ? pageStep : -pageStep);
      case 'Home':
      case 'End':
        event.preventDefault();
        return key === 'Home' ? this.highlight.first() : this.highlight.last();
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (event.repeat) return;
        if (item) return this.choose(item);
        return this.close('trigger-press');
      case 'Tab':
        // Focus moves on and nothing is chosen.
        this.close('focus-out');
        return;
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    // Firefox clicks a button on the release of Space whatever the press did.
    if (event.key === ' ' && event.composedPath()[0] === this.control) event.preventDefault();
  };

  // --- Rendering -------------------------------------------------------------

  private announce(text: string): void {
    const status = this.renderRoot.querySelector('.sr-only');
    if (status) status.textContent = text;
  }

  /** Names the list as the trigger is named. */
  nameList(list: Element): void {
    const control = this.control as (HTMLElement & { ariaLabelledByElements?: readonly Element[] | null }) | null;
    if (!control) return;
    const target = list as Element & { ariaLabelledByElements?: readonly Element[] | null };
    const labels = control.ariaLabelledByElements;
    if (labels?.length) target.ariaLabelledByElements = labels;
    else mirrorAttribute(list, 'aria-label', control.getAttribute('aria-label'));
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer.connect();
    this.forwardedClicks.connect();
    // Options may have changed while it was away.
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    this.forwardedClicks.disconnect();
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.open && this.isDisabled) this.overlay.open = false;
  }

  // What names the trigger when no label does.
  protected override fallbackLabels(): Element[] {
    const name = this.renderRoot.querySelector('.fallback-name');
    return name ? [name] : [];
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.syncItems();
  }

  /** Brings the parts in line with the value, the options and the open state. */
  private syncItems(): void {
    const chosen = new Set(this._values);
    for (const item of this.items) {
      const selected = String(chosen.has(item.value));
      if (item.getAttribute('aria-selected') !== selected) item.setAttribute('aria-selected', selected);
    }

    const { trigger, content, control } = this;
    if (trigger && trigger !== this._registered) {
      if (this._registered) this.overlay.removeTrigger(this._registered);
      this._registered = trigger;
      this.overlay.addTrigger(trigger);
    }
    if (control) pointControls(control, this.open ? content : null);
    if (this.open && !this.highlight.item && this.selectedItem) this.highlight.set(this.selectedItem);
    this.highlight.validate();
    this.highlight.point();

    trigger?.requestUpdate();
    content?.requestUpdate();
    for (const value of this.querySelectorAll('shadcn-select-value')) value.requestUpdate();
  }

  override render() {
    const name = this.trigger?.getAttribute('aria-label') || this.placeholder;
    return html`<slot></slot>${this.overlay}<span class="fallback-name" hidden>${name}</span
      ><span class="sr-only" role="status"></span>`;
  }
}

/**
 * The button that shows the choice and opens the list. It shows the value when
 * empty; put a `shadcn-select-value` and anything else in it to arrange it.
 *
 * @element shadcn-select-trigger
 *
 * @slot - Optional content of the button.
 *
 * @fires select-toggle - Deprecated: use `select-open-change`. When the trigger is pressed.
 *
 * @csspart trigger - The button.
 * @csspart value - The value, when the trigger draws it itself.
 */
@customElement('shadcn-select-trigger')
export class SelectTrigger extends LitElement {
  static joinable = true;

  static override styles: CSSResultGroup = [css`
    :host {
      display: flex;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    button {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--spacing-1-5);
      width: 100%;
      min-width: 0;
      height: var(--spacing-8);
      padding-block: 0;
      padding-inline: var(--spacing-2-5) var(--spacing-2);
      border: 1px solid var(--input);
      border-radius: var(--radius-lg);
      background: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
      color: var(--_field-text, var(--foreground));
      font: inherit;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-align: start;
      white-space: nowrap;
      outline: none;
      user-select: none;
      transition:
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    :host([size='sm']) button {
      height: var(--spacing-7);
      border-radius: min(var(--radius-md), 10px);
    }

    @media (hover: hover) {
      button:hover:not(:disabled) {
        background: light-dark(transparent, color-mix(in oklab, var(--input) 50%, transparent));
      }
    }

    button:focus-visible {
      ${focusStyle}
    }

    button[aria-invalid='true'] {
      ${invalidStyle}
    }

    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    button[data-placeholder] {
      color: var(--muted-foreground);
    }

    .value,
    ::slotted(shadcn-select-value) {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    ::slotted(svg),
    button > svg {
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;
      pointer-events: none;
    }

    button > svg {
      color: var(--muted-foreground);
    }

    @media (prefers-reduced-motion: reduce) {
      button {
        transition: none;
      }
    }
  `, joinStyles];

  /** The height of the button. */
  @property({ type: String, reflect: true }) size: SelectTriggerSize = 'default';

  /** Disables the trigger alone. Disabling the select disables it too. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  private get select(): Select | undefined {
    return closestOfType(this, Select);
  }

  /** The button. */
  get button(): HTMLButtonElement | null {
    return this.shadowRoot?.querySelector('button') ?? null;
  }

  /** The button, which the list opens against and focus returns to. */
  get control(): HTMLElement {
    return this.button ?? this;
  }

  /** @deprecated Read `open` on the select. */
  get open(): boolean {
    return this.select?.open ?? false;
  }

  /** @deprecated Read `selectedLabels` on the select. */
  get label(): string {
    const select = this.select;
    return select?.selectedLabels.join(', ') || (select?.placeholder ?? '');
  }

  override focus(options?: FocusOptions): void {
    this.button?.focus(options);
  }

  protected override firstUpdated(): void {
    this.select?.requestUpdate();
  }

  // The name and `aria-controls` are element references, which alone reach the labels and the list.
  /* eslint-disable lit-a11y/role-has-required-aria-attrs, lit-a11y/accessible-name */
  override render() {
    const select = this.select;
    const labels = select?.selectedLabels ?? [];
    const authored = [...this.childNodes].some((node) => node instanceof Element || (node.textContent ?? '').trim() !== '');
    return html`<button
      part="trigger"
      data-join-target
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded=${select?.open ? 'true' : 'false'}
      ?disabled=${this.disabled || select?.inactive}
      ?data-placeholder=${!labels.length}
    >
      ${authored ? html`<slot></slot>` : html`<span part="value" class="value">${labels.join(', ') || select?.placeholder}</span>`}
      ${chevronDownIcon()}
    </button>`;
  }
  /* eslint-enable lit-a11y/role-has-required-aria-attrs, lit-a11y/accessible-name */
}

/**
 * The label of the chosen option, or the placeholder. Several are separated by
 * commas.
 *
 * @element shadcn-select-value
 *
 * @slot - The placeholder, instead of the one on the select.
 */
@customElement('shadcn-select-value')
export class SelectValue extends LitElement {
  static override styles = css`
    :host {
      display: inline;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** Shown while nothing is chosen, instead of the select's `placeholder`. */
  @property({ type: String }) placeholder = '';

  /** @deprecated Read `textContent`, or `selectedLabels` on the select. */
  get label(): string {
    return closestOfType(this, Select)?.selectedLabels.join(', ') ?? '';
  }

  override render() {
    const select = closestOfType(this, Select);
    const labels = select?.selectedLabels ?? [];
    if (labels.length) return html`${labels.join(', ')}`;
    if (this.placeholder) return html`${this.placeholder}`;
    const authored = this.childElementCount > 0 || (this.textContent ?? '').trim() !== '';
    return authored ? html`<slot></slot>` : html`${select?.placeholder ?? nothing}`;
  }
}

/** How fast the arrows scroll the list, in pixels per millisecond. */
const scrollSpeed = 0.3;

/**
 * The list of options, below the trigger or wherever there is room. It is as
 * wide as the trigger or wider, scrolls when it is long, and is in the browser's
 * top layer, so nothing clips it.
 *
 * @element shadcn-select-content
 *
 * @slot - Items, groups and separators.
 *
 * @csspart content - The popup.
 * @csspart viewport - The part of the popup that scrolls.
 * @csspart scroll-up-button - The arrow above a list that has scrolled.
 * @csspart scroll-down-button - The arrow below a list with more to come.
 */
@customElement('shadcn-select-content')
export class SelectContent extends ListPopup {
  static override styles = [
    ListPopup.styles,
    css`
      .surface {
        min-width: max(var(--anchor-width, 0px), 9rem);
      }

      .viewport {
        flex: 0 1 auto;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: var(--spacing-1);
        /* Room for the arrows, which lie over the ends. */
        scroll-padding-block: var(--spacing-6);
        scrollbar-width: none;
      }

      .viewport::-webkit-scrollbar {
        display: none;
      }

      .scroller {
        position: absolute;
        inset-inline: 0;
        z-index: 1;
        display: flex;
        justify-content: center;
        padding-block: var(--spacing-1);
        background: var(--popover);
        cursor: default;
      }

      .up {
        inset-block-start: 0;
      }

      .down {
        inset-block-end: 0;
      }

      .scroller[hidden] {
        display: none;
      }
    `,
  ];

  private scrolling?: number;
  private readonly resize = new ResizeObserver(() => this.updateScrollers());

  protected get root(): ListOverlay | undefined {
    return closestOfType(this, Select)?.overlay;
  }

  private get viewport(): HTMLElement | null {
    return this.renderRoot.querySelector('.viewport');
  }

  /** @deprecated Set `open` on the select. */
  @property({ attribute: false })
  get open(): boolean {
    return this.root?.open ?? false;
  }

  set open(value: boolean) {
    if (this.root) this.root.open = value;
  }

  protected override opened(): void {
    const select = closestOfType(this, Select);
    select?.highlight.point();
    select?.highlight.scroll();
    this.updateScrollers();
  }

  private updateScrollers(): void {
    const viewport = this.viewport;
    const [up, down] = this.renderRoot.querySelectorAll<HTMLElement>('.scroller');
    if (!viewport || !up || !down) return;
    const rest = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
    up.hidden = viewport.scrollTop < 1;
    down.hidden = rest < 1;
  }

  /** Scrolls while the pointer rests on an arrow, as far per second on a fast screen as on a slow one. */
  private startScrolling(direction: 1 | -1): void {
    this.stopScrolling();
    let last: number | undefined;
    let top = this.viewport?.scrollTop ?? 0;
    const tick = (now: number) => {
      const viewport = this.viewport;
      if (!viewport || !this.open) return;
      // The wheel and the keys scroll it too.
      if (Math.abs(viewport.scrollTop - top) > 1) top = viewport.scrollTop;
      // After a pause (a busy page, a hidden tab) it goes on from where it was.
      top += direction * scrollSpeed * Math.min(now - (last ?? now), 100);
      last = now;
      // The browser rounds and limits what it is given, so the exact place is kept here.
      top = Math.max(0, Math.min(top, viewport.scrollHeight - viewport.clientHeight));
      viewport.scrollTop = top;
      this.scrolling = requestAnimationFrame(tick);
    };
    this.scrolling = requestAnimationFrame(tick);
  }

  private stopScrolling = (): void => {
    if (this.scrolling !== undefined) cancelAnimationFrame(this.scrolling);
    this.scrolling = undefined;
  };

  override disconnectedCallback(): void {
    this.stopScrolling();
    this.resize.disconnect();
    super.disconnectedCallback();
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    closestOfType(this, Select)?.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const select = closestOfType(this, Select);
    const open = select?.open === true;
    if (open && select) {
      this.setAttribute('role', 'listbox');
      mirrorAttribute(this, 'aria-multiselectable', select.multiple ? 'true' : null);
      select.nameList(this);
    } else {
      this.removeAttribute('role');
      this.stopScrolling();
    }
    const viewport = this.viewport;
    if (viewport) this.resize.observe(viewport);
    this.updateScrollers();
  }

  protected override renderSurface() {
    const scroller = (name: 'up' | 'down', direction: 1 | -1) =>
      html`<div
        part="scroll-${name}-button"
        class="scroller ${name}"
        aria-hidden="true"
        hidden
        @pointerenter=${() => this.startScrolling(direction)}
        @pointerdown=${() => this.startScrolling(direction)}
        @pointerleave=${this.stopScrolling}
      >
        ${name === 'up' ? chevronUpIcon() : chevronDownIcon()}
      </div>`;
    return html`${scroller('up', -1)}
      <div part="viewport" class="viewport" @scroll=${this.updateScrollers}><slot></slot></div>
      ${scroller('down', 1)}`;
  }
}

/**
 * One option. Its value is the `value` attribute, or its text.
 *
 * @element shadcn-select-item
 *
 * @attr {string} value - What is chosen or submitted. Without it, the text.
 *
 * @slot - The option's text, and an icon.
 *
 * @fires select-item-select - Deprecated: use `select-value-change`. When the item is pressed.
 * @fires select-navigate - Deprecated. When a navigation key moves on from the item.
 *
 * @csspart item - The row.
 * @csspart indicator - The check of a chosen item.
 */
@customElement('shadcn-select-item')
export class SelectItem extends ListItem {
  constructor() {
    super();
    this.addEventListener('click', () => this.select());
  }

  /** Whether it is chosen. */
  get selected(): boolean {
    return this.getAttribute('aria-selected') === 'true';
  }

  /** The item's text. */
  get displayLabel(): string {
    return this.textValue;
  }

  /** Chooses it, as a press does. */
  select(): void {
    if (this.disabled) return;
    this.dispatchEvent(
      new CustomEvent<SelectChangeDetail>('select-item-select', {
        bubbles: true,
        composed: true,
        detail: { value: this.value, label: this.textValue },
      }),
    );
  }

  /** Highlights it in the open list. Focus stays on the trigger. */
  override focus(): void {
    const select = closestOfType(this, Select);
    if (select?.open && !this.disabled) select.highlight.set(this);
  }

  override render() {
    return html`<div part="item" class="item">
      <slot></slot><span part="indicator" class="indicator" aria-hidden="true">${checkIcon()}</span>
    </div>`;
  }
}

/**
 * Options that belong together, named by a `shadcn-select-label`.
 *
 * @element shadcn-select-group
 *
 * @slot - A label and items.
 */
@customElement('shadcn-select-group')
export class SelectGroup extends ListGroup {
  protected readonly labelTag = 'shadcn-select-label';
}

/**
 * The heading of a group.
 *
 * @element shadcn-select-label
 *
 * @slot - The text.
 *
 * @csspart label - The box around the text.
 */
@customElement('shadcn-select-label')
export class SelectLabel extends ListLabel {}

/**
 * A line between groups.
 *
 * @element shadcn-select-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-select-separator')
export class SelectSeparator extends ListSeparator {}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-select': Select;
    'shadcn-select-trigger': SelectTrigger;
    'shadcn-select-value': SelectValue;
    'shadcn-select-content': SelectContent;
    'shadcn-select-item': SelectItem;
    'shadcn-select-group': SelectGroup;
    'shadcn-select-label': SelectLabel;
    'shadcn-select-separator': SelectSeparator;
  }
}
