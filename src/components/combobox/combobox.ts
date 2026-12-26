import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { isComposing } from '../_internal/composing.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../input-group/input-group.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { isRtl } from '../_internal/direction.js';
import { closestOfType, deepActiveElement, flatContains } from '../_internal/focus.js';
import { FormControl, type FormValue, type Validity } from '../_internal/form-control.js';
import { checkIcon, chevronDownIcon, xIcon } from '../_internal/icons.js';
import { submitImplicitly } from '../_internal/implicit-submission.js';
import {
  ensureId,
  followPointer,
  ForwardedClicks,
  Highlight,
  ListGroup,
  ListItem,
  ListLabel,
  ListObserver,
  ListSeparator,
  pointControls,
  textMatches,
} from '../_internal/list.js';
import { ListOverlay, ListPopup } from '../_internal/list-popup.js';
import { asList, missingMessage, pageStep, sameList } from '../_internal/list-values.js';
import { visuallyHiddenStyles } from '../_internal/list-styles.js';
import { mirrorAttribute } from '../_internal/naming.js';
import type { OpenChangeDetail, OpenChangeReason, TriggerElement } from '../_internal/overlay-root.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type { OpenChangeDetail, OpenChangeReason };

export interface ComboboxChangeDetail {
  value: string;
  label: string;
}

export interface ComboboxValueChangeDetail {
  /** The new value; the first one with `multiple`, or an empty string. */
  value: string;
  /** Every new value. */
  values: string[];
}

export interface ComboboxInputValueChangeDetail {
  inputValue: string;
}

/** What a `filter` function is asked about. */
export interface ComboboxFilterItem {
  value: string;
  label: string;
  keywords: string;
}

/** Whether an item belongs to the results for `query`. */
export type ComboboxFilter = (item: ComboboxFilterItem, query: string) => boolean;

/**
 * A search field with a list of options that narrows as the user types. It is a
 * form control: it is submitted, validated, reset and named by labels as a
 * native `select` is.
 *
 * Put a `shadcn-combobox-input` and a `shadcn-combobox-content` with
 * `shadcn-combobox-item` elements in it. For several choices add `multiple` and
 * use `shadcn-combobox-chips` with a `shadcn-combobox-chips-input`. For a button
 * that opens a searchable list, use a `shadcn-combobox-trigger` and put the
 * input in the content.
 *
 * Only listed values can be chosen unless `allow-custom-value` is set.
 *
 * @element shadcn-combobox
 *
 * @slot - The input, trigger or chips, and the content.
 *
 * @fires input - The native event, when the user changes the value.
 * @fires change - The native event, when the user settles on a value.
 * @fires {CustomEvent<ComboboxValueChangeDetail>} combobox-value-change - Before
 * a user's action changes the value. Cancelable. Detail `{ value, values }`.
 * @fires {CustomEvent<ComboboxInputValueChangeDetail>} combobox-input-value-change
 * - Before typed text is taken up. Cancelable. Detail `{ inputValue }`.
 * @fires {CustomEvent<OpenChangeDetail>} combobox-open-change - Before a user
 * action opens or closes the list. Cancelable. Detail `{ open, reason }`.
 * @fires {CustomEvent<ComboboxChangeDetail>} combobox-change - Deprecated: use
 * `change` or `combobox-value-change`. After a choice, without `multiple`.
 */
@customElement('shadcn-combobox')
export class Combobox extends FormControl {
  static override styles = [
    visuallyHiddenStyles,
    css`
      :host {
        display: inline-block;
        min-width: 12rem;
        font-family: var(--font-sans);
      }

      :host([hidden]) {
        display: none;
      }
    `,
  ];

  /** The popup's open state. For the parts of the combobox. */
  readonly overlay = new ListOverlay();

  private _values: string[] = [];
  private _text = '';
  private _query = '';
  /** The user has typed since the last choice, so the text is theirs. */
  private _editing = false;
  private _customValidity = '';
  private readonly labelCache = new Map<string, string>();
  private readonly registered = new Set<TriggerElement>();
  private readonly forwardedClicks = new ForwardedClicks(this);
  private readonly observer = new ListObserver(this, () => this.itemsChanged());

  /** The option the keys are on. For the parts of the combobox. */
  readonly highlight = new Highlight<ComboboxItem>({
    host: this,
    items: () => this.reachable,
    control: () => this.searchInput,
    announce: (text) => this.announce(text),
  });

  /** Lets the user choose several options, shown as chips. */
  @property({ type: Boolean, reflect: true }) multiple = false;

  /** Shown in an empty field. An input's own `placeholder` wins. */
  @property({ type: String }) placeholder = 'Select an option';

  /** Keeps the value from being changed. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /** Takes what is typed as the value, whether it is listed or not. */
  @property({ type: Boolean, attribute: 'allow-custom-value' }) allowCustomValue = false;

  /** Leaves every item in the list, for a page that filters or fetches them itself. */
  @property({ type: Boolean, attribute: 'disable-filter' }) disableFilter = false;

  /** Decides what a search finds, instead of matching text without case or accents. */
  @property({ attribute: false }) filter?: ComboboxFilter;

  /** Announced for one result. */
  @property({ type: String, attribute: 'result-text' }) resultText = '1 result';

  /** Announced for several results. `{count}` is their number. */
  @property({ type: String, attribute: 'results-text' }) resultsText = '{count} results';

  /** Announced when a chip is removed. `{label}` is its text. */
  @property({ type: String, attribute: 'removed-text' }) removedText = '{label} removed';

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

  /** The text in the search field. */
  @property({ attribute: false })
  get inputValue(): string {
    return this._editing ? this._text : this.restingText;
  }

  set inputValue(value: string) {
    this._text = value;
    this._query = value;
    this._editing = true;
    this.requestUpdate();
  }

  /** Whether the list is shown. Setting it from a script fires nothing. */
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this.overlay.open;
  }

  set open(value: boolean) {
    this.overlay.open = value;
  }

  constructor() {
    super();
    this.overlay.eventName = 'combobox-open-change';
    this.overlay.changed = () => this.openChanged();
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('keyup', this.handleKeyUp);
    this.addEventListener('click', this.handleClick);
    this.addEventListener('focusout', this.handleLeave);
    this.addEventListener('combobox-input', this.handleTyped as EventListener);
    this.addEventListener('combobox-item-select', this.handleItemSelect);
    followPointer(this, ComboboxItem, this.highlight, () => this.open);
  }

  // --- The parts ---------------------------------------------------------------

  private get items(): ComboboxItem[] {
    return [...this.querySelectorAll('shadcn-combobox-item')];
  }

  private get reachable(): ComboboxItem[] {
    return this.items.filter((item) => !item.disabled && item.shown);
  }

  private get content(): ComboboxContent | null {
    return this.querySelector('shadcn-combobox-content');
  }

  /** The element with `role="listbox"`: the list part, or the content itself. */
  get listbox(): HTMLElement | null {
    return this.querySelector<HTMLElement>('shadcn-combobox-list') ?? this.content;
  }

  private partOf<K extends keyof HTMLElementTagNameMap>(tag: K, inPopup: boolean): HTMLElementTagNameMap[K] | undefined {
    return [...this.querySelectorAll(tag)].find(
      (element) => (element.closest('shadcn-combobox-content') !== null) === inPopup,
    );
  }

  /** The field outside the popup that the value is typed into, if there is one. */
  private get fieldInput(): HTMLInputElement | null {
    return this.partOf('shadcn-combobox-chips-input', false)?.input ?? this.partOf('shadcn-combobox-input', false)?.input ?? null;
  }

  private get popupInput(): HTMLInputElement | null {
    return this.partOf('shadcn-combobox-input', true)?.input ?? null;
  }

  /** Whether a button opens the list and the search field is inside it. */
  get popupMode(): boolean {
    return !this.fieldInput && !!this.partOf('shadcn-combobox-trigger', false);
  }

  /** Where the user types to search: the field, or the one in the popup. */
  get searchInput(): HTMLInputElement | null {
    return this.popupInput ?? this.fieldInput;
  }

  protected get control(): HTMLElement | null {
    return this.fieldInput ?? this.partOf('shadcn-combobox-trigger', false)?.button ?? this.popupInput;
  }

  /** Whether it can be used: not disabled by itself or by a fieldset. */
  get inactive(): boolean {
    return this.isDisabled;
  }

  /** Enter in the field submits the form as it does from a text input. */
  get blocksImplicitSubmission(): boolean {
    return this.control instanceof HTMLInputElement;
  }

  /** The text shown for `value`. */
  labelFor(value: string): string {
    const item = this.items.find((each) => each.value === value);
    return item?.textValue ?? this.labelCache.get(value) ?? (this.allowCustomValue ? value : '');
  }

  /** The labels of the chosen values. */
  get selectedLabels(): string[] {
    return this._values.map((value) => this.labelFor(value) || value);
  }

  private get restingText(): string {
    return this.multiple || this.popupMode || !this.value ? '' : this.labelFor(this.value);
  }

  // --- The form --------------------------------------------------------------

  private setValues(values: string[]): void {
    if (sameList(values, this._values)) return;
    const old = this._values;
    this._values = values;
    this.stopEditing();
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
    if (!control) return;
    mirrorAttribute(control, 'aria-required', this.required ? 'true' : null);
    if (control instanceof HTMLInputElement && control.value !== this.inputValue) control.value = this.inputValue;
  }

  // The text in the field is a search, not the value.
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
    this.stopEditing();
    this.overlay.open = false;
    this.requestUpdate();
  }

  protected restoreValue(state: FormValue): void {
    if (state instanceof FormData) this._values = state.getAll(this.name).map(String);
    else this._values = typeof state === 'string' && state ? [state] : [];
    this.stopEditing();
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

  private emit<T>(name: string, detail: T, cancelable = false): boolean {
    return this.dispatchEvent(new CustomEvent<T>(name, { bubbles: true, composed: true, cancelable, detail }));
  }

  /** A change the user asked for. `commit` is false while they are still typing it. */
  private userValues(values: string[], { commit = true } = {}): boolean {
    if (sameList(values, this._values)) return true;
    if (!this.emit<ComboboxValueChangeDetail>('combobox-value-change', { value: values[0] ?? '', values }, true)) {
      return false;
    }
    this._values = values;
    this.cacheLabels();
    this.requestUpdate();
    if (commit) this.commitUserChange();
    else this.commitUserInput();
    const [value] = values;
    if (commit && !this.multiple && value !== undefined) {
      this.emit<ComboboxChangeDetail>('combobox-change', { value, label: this.labelFor(value) || value });
    }
    return true;
  }

  private cacheLabels(): void {
    const chosen = new Set(this._values);
    for (const item of this.items) if (chosen.has(item.value)) this.labelCache.set(item.value, item.textValue);
  }

  // --- Choosing ----------------------------------------------------------------

  private choose(item: ComboboxItem): void {
    if (this.isDisabled || this.readonly || item.disabled) return;
    const { value } = item;
    this.labelCache.set(value, item.textValue);
    if (this.multiple) {
      const next = this._values.includes(value) ? this._values.filter((each) => each !== value) : [...this._values, value];
      if (this.userValues(next)) this.clearSearch();
      return;
    }
    if (this.userValues([value])) this.stopEditing();
    this.requestUpdate();
    this.close('item-press');
  }

  /** Takes the typed text as a value, where that is allowed. Returns whether it did. */
  private acceptTyped(): boolean {
    const text = this.inputValue.trim();
    if (!this.allowCustomValue || !text) return false;
    if (this.multiple) {
      if (this.userValues(this._values.includes(text) ? this._values : [...this._values, text])) this.clearSearch();
    } else {
      this.commitTyped();
    }
    return true;
  }

  private commitTyped(): void {
    if (!this._editing || !this.allowCustomValue || this.multiple || this.popupMode) return;
    this.stopEditing();
    this.commitUserCommit();
    if (this.value) this.emit<ComboboxChangeDetail>('combobox-change', { value: this.value, label: this.value });
  }

  /** Removes one chosen value, as a press on its chip does. */
  removeValue(value: string): boolean {
    if (this.isDisabled || this.readonly || !this._values.includes(value)) return false;
    const label = this.labelFor(value) || value;
    if (!this.userValues(this._values.filter((each) => each !== value))) return false;
    this.announce(this.removedText.replace('{label}', () => label));
    return true;
  }

  /** Empties the value and the search field, as a press on the clear button does. */
  clear(): void {
    if (this.isDisabled || this.readonly) return;
    if (this.userValues([])) this.clearSearch();
  }

  private stopEditing(): void {
    this._editing = false;
    this._text = '';
    this._query = '';
  }

  private clearSearch(): void {
    this.stopEditing();
    this.requestUpdate();
  }

  // --- Opening ---------------------------------------------------------------

  /** The part a press outside is measured from, and the list is placed against. */
  private get primaryTrigger(): TriggerElement | undefined {
    return (
      this.partOf('shadcn-combobox-chips', false) ??
      this.partOf('shadcn-combobox-input', false) ??
      this.partOf('shadcn-combobox-trigger', false)
    );
  }

  /** Opens as a user action and highlights the chosen option, else `fallback`. */
  private openList(fallback?: 'first' | 'last'): void {
    const trigger = this.primaryTrigger;
    if (!trigger || this.isDisabled || this.readonly || this.open) return;
    this.overlay.pressTrigger(trigger, true);
    if (!this.open) return;
    this.applyFilter();
    const items = this.reachable;
    const chosen = items.find((item) => this._values.includes(item.value));
    const other = fallback === 'first' ? items[0] : fallback === 'last' ? items[items.length - 1] : undefined;
    this.highlight.set(chosen ?? other ?? null);
  }

  private close(reason: OpenChangeReason): void {
    this.overlay.requestOpenChange(false, reason);
  }

  /** Opens the list, unless the combobox is disabled or read-only. */
  show(): void {
    if (!this.isDisabled && !this.readonly) this.overlay.open = true;
  }

  /** Closes the list. */
  hide(): void {
    this.overlay.open = false;
  }

  private openChanged(): void {
    // A list that is fading out takes no focus: Tab moves on past it at once.
    // With `open` in the markup this can run before the content is upgraded.
    this.content?.setInert?.(!this.overlay.open);
    if (!this.overlay.open) {
      this.highlight.set(null);
      this._query = '';
      // Typed text that is not a value goes. A value typed so far stays for `change`.
      if (!this.allowCustomValue || this.multiple || this.popupMode) this.stopEditing();
    }
    this.requestUpdate('open', !this.overlay.open);
  }

  // --- Searching ---------------------------------------------------------------

  private handleTyped = (event: CustomEvent<{ value: string }>): void => {
    const text = event.detail.value;
    if (this.isDisabled || this.readonly || text === this.inputValue) return;
    if (!this.emit<ComboboxInputValueChangeDetail>('combobox-input-value-change', { inputValue: text }, true)) {
      this.requestParts();
      return;
    }
    this._text = text;
    this._query = text;
    this._editing = true;
    if (!this.multiple && !this.popupMode) {
      if (this.allowCustomValue) this.userValues(text ? [text] : [], { commit: false });
      else if (!text) this.userValues([]);
    }
    this.requestUpdate();
    if (!this.open) this.openList();
    this.applyFilter();
    // With free text, Enter must take what was typed, not the first match.
    if (text && !this.allowCustomValue) this.highlight.first();
    else this.highlight.set(null);
    if (this.open && !this.disableFilter) this.announceResults();
  };

  private finds(item: ComboboxItem, query: string): boolean {
    const about = { value: item.value, label: item.textValue, keywords: item.keywords };
    return this.filter ? this.filter(about, query) : textMatches(`${about.label} ${about.keywords}`, query);
  }

  /** Shows the items the search finds, and the groups, lines and empty state around them. */
  private applyFilter(): void {
    const query = this.disableFilter ? '' : this._query.trim();
    let found = 0;
    let before = false;
    let waiting: ComboboxSeparator | undefined;
    for (const node of this.querySelectorAll('shadcn-combobox-item, shadcn-combobox-separator')) {
      if (node instanceof ComboboxItem) {
        node.filtered = query !== '' && !this.finds(node, query);
        if (!node.shown) continue;
        found += 1;
        before = true;
        waiting?.removeAttribute('filtered');
        waiting = undefined;
      } else {
        node.setAttribute('filtered', '');
        if (before) waiting = node as ComboboxSeparator;
        before = false;
      }
    }
    for (const group of this.querySelectorAll('shadcn-combobox-group')) group.syncVisibility();
    for (const empty of this.querySelectorAll('shadcn-combobox-empty')) empty.visible = found === 0;
    for (const element of [this.content, this.listbox]) element?.toggleAttribute('data-empty', found === 0);
  }

  private announce(text: string): void {
    const status = this.renderRoot.querySelector('[role="status"]');
    if (status) status.textContent = text;
  }

  private announceResults(): void {
    const count = this.items.filter((item) => item.shown).length;
    const empty = this.querySelector('shadcn-combobox-empty');
    if (count === 0) this.announce(empty?.textContent?.trim() || this.resultsText.replace('{count}', '0'));
    else this.announce(count === 1 ? this.resultText : this.resultsText.replace('{count}', String(count)));
  }

  private itemsChanged(): void {
    this.requestUpdate();
    if (!this.open) return;
    // Results from a server arrive here.
    void this.updateComplete.then(() => {
      if (!this._query || !this.open) return;
      if (!this.highlight.item && !this.allowCustomValue) this.highlight.first();
      this.announceResults();
    });
  }

  // --- Events from the parts -------------------------------------------------

  private handleItemSelect = (event: Event): void => {
    const item = event.composedPath().find((node) => node instanceof ComboboxItem);
    if (item) this.choose(item);
  };

  private handleClick = (event: MouseEvent): void => {
    const forwarded = this.forwardedClicks.take();
    if (event.defaultPrevented || this.isDisabled) return;
    const target = event.composedPath()[0];
    const trigger = this.partOf('shadcn-combobox-trigger', false)?.button;
    if (trigger && event.composedPath().includes(trigger)) {
      // Safari does not focus a button that is clicked, and the keys need it.
      trigger.focus();
      if (forwarded) return;
      if (this.open) this.close('trigger-press');
      else this.openList();
    } else if (target instanceof HTMLInputElement && target === this.fieldInput) {
      if (!forwarded) this.openList();
    }
  };

  /** Opens or closes from the button in the field, and leaves focus in the field. */
  toggleFromButton(): void {
    this.searchInput?.focus();
    if (this.open) this.close('trigger-press');
    else this.openList();
  }

  private handleLeave = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null;
    if (next && flatContains(this, next)) return;
    // The window losing focus is not the user leaving the field.
    if (document.activeElement && this.contains(document.activeElement)) return;
    this.commitTyped();
    if (!this.allowCustomValue || this.multiple) this.clearSearch();
  };

  // --- Keys --------------------------------------------------------------------

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || isComposing(event) || this.isDisabled) return;
    const [target] = event.composedPath();
    const chip = event.composedPath().find((node) => node instanceof ComboboxChip);
    if (chip) return this.handleChipKey(event, chip);
    if (target === this.searchInput) this.handleInputKey(event, target as HTMLInputElement);
    else if (target === this.partOf('shadcn-combobox-trigger', false)?.button) this.handleTriggerKey(event);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    // Firefox clicks a button on the release of Space whatever the press did.
    const [target] = event.composedPath();
    if (event.key === ' ' && target instanceof HTMLButtonElement && target === this.control) event.preventDefault();
  };

  private handleTriggerKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) return;
    if (event.key === 'Tab') return this.close('focus-out');
    if (!['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (!this.open) this.openList(event.key === 'ArrowUp' ? 'last' : 'first');
    else if (event.key === 'Enter' || event.key === ' ') this.close('trigger-press');
  }

  private handleInputKey(event: KeyboardEvent, input: HTMLInputElement): void {
    const { key } = event;
    input.dispatchEvent(new CustomEvent('combobox-input-keydown', { bubbles: true, composed: true, detail: { key } }));
    if (event.ctrlKey || event.metaKey) return;
    const item = this.highlight.item;
    switch (key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const down = key === 'ArrowDown';
        if (this.readonly) return;
        if (!this.open) return this.openList(event.altKey ? undefined : down ? 'first' : 'last');
        if (!event.altKey) return this.highlight.move(down ? 1 : -1, { loop: true });
        if (down) return;
        if (item) return this.choose(item);
        return this.close('trigger-press');
      }
      case 'PageDown':
      case 'PageUp':
        if (!this.open) return;
        event.preventDefault();
        return this.highlight.move(key === 'PageDown' ? pageStep : -pageStep);
      case 'Enter':
        return this.handleEnter(event);
      case 'Escape':
        // Open, the layer stack closes it. Closed, Escape empties the field, and
        // only when there is nothing to empty does it go on to a dialog.
        if (this.open || this.readonly || (!this._values.length && !this.inputValue)) return;
        event.preventDefault();
        return this.clear();
      case 'Tab':
        if (!this.open) return;
        // From the popup, focus goes back to the button first and moves on from there.
        if (this.popupMode) this.partOf('shadcn-combobox-trigger', false)?.button?.focus();
        return this.close('focus-out');
      default:
        this.handleTowardsChips(event, input);
    }
  }

  private handleEnter(event: KeyboardEvent): void {
    const item = this.highlight.item;
    if (this.open && item) {
      event.preventDefault();
      if (!event.repeat) this.choose(item);
      return;
    }
    const taken = this.acceptTyped();
    if (this.open) {
      event.preventDefault();
      this.close('item-press');
    } else if (taken && this.multiple) {
      event.preventDefault();
    } else if (this.form) {
      submitImplicitly(this.form);
    }
  }

  private get chips(): ComboboxChip[] {
    return this.partOf('shadcn-combobox-chips', false)?.chips ?? [];
  }

  /** Backspace and the arrow towards the start, from an input with nothing before the caret. */
  private handleTowardsChips(event: KeyboardEvent, input: HTMLInputElement): void {
    if (!this.multiple || input.selectionStart !== 0 || input.selectionEnd !== 0) return;
    const chips = this.chips;
    if (event.key === 'Backspace' && !input.value) {
      const last = this._values[this._values.length - 1];
      if (last !== undefined) this.removeValue(last);
    } else if (event.key === (isRtl(input) ? 'ArrowRight' : 'ArrowLeft') && chips.length) {
      event.preventDefault();
      chips[chips.length - 1].focus();
    }
  }

  private handleChipKey(event: KeyboardEvent, chip: ComboboxChip): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const chips = this.chips;
    const index = chips.indexOf(chip);
    const rtl = isRtl(chip);
    const { key } = event;
    const focusAt = (at: number) => (chips[at] ? chips[at].focus() : this.searchInput?.focus());
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      const step = (key === 'ArrowRight') !== rtl ? 1 : -1;
      focusAt(Math.max(index + step, 0));
    } else if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      void this.removeChip(chip, key === 'Backspace' ? -1 : 0);
    } else if (key === 'Escape') {
      event.preventDefault();
      this.searchInput?.focus();
    }
  }

  /** Removes a chip and moves focus to the one `towards` it, or to the field. */
  async removeChip(chip: ComboboxChip, towards: -1 | 0 = 0): Promise<void> {
    const hadFocus = flatContains(chip, deepActiveElement());
    const index = this.chips.indexOf(chip);
    if (!this.removeValue(chip.value) || !hadFocus) return;
    await this.updateComplete;
    await this.partOf('shadcn-combobox-chips', false)?.updateComplete;
    const chips = this.chips;
    const next = chips[Math.max(index + towards, 0)];
    if (next) next.focus();
    else this.searchInput?.focus();
  }

  // --- Rendering ---------------------------------------------------------------

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer.connect();
    this.forwardedClicks.connect();
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    this.forwardedClicks.disconnect();
    super.disconnectedCallback();
  }

  // What names the control when no label does.
  protected override fallbackLabels(): Element[] {
    const name = this.renderRoot.querySelector('.fallback-name');
    return name ? [name] : [];
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.open && (this.isDisabled || this.readonly)) this.overlay.open = false;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.cacheLabels();
    const chosen = new Set(this._values);
    for (const item of this.items) {
      const selected = String(chosen.has(item.value));
      if (item.getAttribute('aria-selected') !== selected) item.setAttribute('aria-selected', selected);
    }

    const triggers = [
      this.partOf('shadcn-combobox-chips', false),
      this.partOf('shadcn-combobox-input', false),
      this.partOf('shadcn-combobox-trigger', false),
    ].filter((element) => element !== undefined);
    for (const trigger of triggers) {
      if (this.registered.has(trigger)) continue;
      this.registered.add(trigger);
      this.overlay.addTrigger(trigger);
    }
    for (const trigger of this.registered) {
      if (triggers.includes(trigger as never)) continue;
      this.registered.delete(trigger);
      this.overlay.removeTrigger(trigger);
    }

    this.applyFilter();
    this.highlight.validate();
    this.requestParts();
  }

  /** Renders the parts again, and links the fields to the list. */
  private requestParts(): void {
    const parts = this.querySelectorAll<LitElement>(
      'shadcn-combobox-input, shadcn-combobox-trigger, shadcn-combobox-value, shadcn-combobox-clear, ' +
        'shadcn-combobox-content, shadcn-combobox-chips, shadcn-combobox-chips-input, shadcn-combobox-chip',
    );
    parts.forEach((each) => each.requestUpdate());
    void Promise.all([...parts].map((each) => each.updateComplete)).then(() => this.link());
  }

  /** Points the fields at the list, and names what the label does not reach. */
  private link(): void {
    if (!this.isConnected) return;
    const list = this.open ? this.listbox : null;
    const control = this.control;
    const search = this.searchInput;
    if (control instanceof HTMLInputElement) pointControls(control, list);
    else if (control) pointControls(control, this.open ? this.content : null);
    if (search && search !== control) pointControls(search, list);
    if (list) this.nameAsControl(list);
    if (this.open && this.popupMode && this.content) this.nameAsControl(this.content);
    this.highlight.point();
  }

  /** Names `element`, the list or its popup, as the control is named. */
  nameAsControl(element: Element): void {
    type Named = Element & { ariaLabelledByElements?: readonly Element[] | null };
    const control = this.control as Named | null;
    if (!control) return;
    const labels = control.ariaLabelledByElements;
    if (labels?.length) (element as Named).ariaLabelledByElements = labels;
    else mirrorAttribute(element, 'aria-label', control.getAttribute('aria-label'));
  }

  override render() {
    const given = this.querySelector(
      ':is(shadcn-combobox-input, shadcn-combobox-chips-input, shadcn-combobox-trigger)[aria-label]',
    );
    return html`<slot></slot>${this.overlay}<span class="fallback-name" hidden
        >${given?.getAttribute('aria-label') || this.placeholder}</span
      ><span class="sr-only" role="status" aria-live="polite"></span>`;
  }
}

const rootOf = (element: Element) => closestOfType(element, Combobox);

/** Writes the search text to a field, leaving the caret alone while they agree. */
function writeText(input: HTMLInputElement | null, root: Combobox | null | undefined): void {
  const value = root?.inputValue ?? '';
  if (input && input.value !== value) input.value = value;
}

const inputStyles = css`
  input::placeholder {
    color: var(--muted-foreground);
  }
`;

/**
 * The search field, with a button that shows the options. In the content of a
 * combobox with a `shadcn-combobox-trigger`, it is the field of the popup.
 *
 * @element shadcn-combobox-input
 *
 * @slot - Extra input group add-ons.
 *
 * @fires combobox-input - Deprecated: use `combobox-input-value-change`. As the user types.
 * @fires combobox-input-keydown - Deprecated: use `keydown`. As a key is pressed.
 *
 * @csspart input-group - The bordered box.
 * @csspart input - The native input.
 * @csspart trigger - The button that shows the options.
 * @csspart clear - The button that empties the field.
 */
@customElement('shadcn-combobox-input')
export class ComboboxInput extends LitElement {
  static override styles = [
    inputStyles,
    css`
      :host {
        display: block;
        min-width: 0;
      }

      :host([hidden]) {
        display: none;
      }

      shadcn-input-group-button[part='trigger'] svg {
        width: 1rem;
        height: 1rem;
        color: var(--muted-foreground);
      }

      :host([data-in-popup]) .wrapper {
        padding: var(--spacing-1) var(--spacing-1) 0;
      }

      :host([data-in-popup]) shadcn-input-group:not(:focus-within)::part(input-group) {
        border-color: color-mix(in oklab, var(--input) 30%, transparent);
        box-shadow: none;
      }

      :host([data-in-popup]) shadcn-input-group::part(input-group) {
        background: color-mix(in oklab, var(--input) 30%, transparent);
      }
    `,
  ];

  /** Shown while the field is empty. Without it, the combobox's `placeholder`. */
  @property({ type: String }) placeholder = '';

  /** Disables this field. Disabling the combobox disables it too. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Makes this field read-only, as `readonly` on the combobox does. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /** Marks the field required to assistive technology. Set `required` on the combobox to require a value. */
  @property({ type: Boolean, reflect: true }) required = false;

  /** Whether there is a button that shows the options. Turn it off with `show-trigger="false"`. */
  @property({ attribute: 'show-trigger', converter: onByDefault }) showTrigger = true;

  /** Whether there is a button that empties the field while there is a value. */
  @property({ type: Boolean, attribute: 'show-clear' }) showClear = false;

  /** What the button that shows the options is called. */
  @property({ type: String, attribute: 'trigger-label' }) triggerLabel = 'Show options';

  /** What the clear button is called. */
  @property({ type: String, attribute: 'clear-label' }) clearLabel = 'Clear';

  /** The native input. */
  get input(): HTMLInputElement | null {
    return this.shadowRoot?.querySelector('input') ?? null;
  }

  /** The box the list is placed against. */
  get box(): HTMLElement | null {
    return this.shadowRoot?.querySelector('shadcn-input-group') ?? null;
  }

  /** The input. */
  get control(): HTMLElement {
    return this.input ?? this;
  }

  /** @deprecated Read `open` on the combobox. */
  get open(): boolean {
    return rootOf(this)?.open ?? false;
  }

  /** @deprecated Use `inputValue` on the combobox. */
  get displayValue(): string {
    return rootOf(this)?.inputValue ?? '';
  }

  set displayValue(value: string) {
    const root = rootOf(this);
    if (root) root.inputValue = value;
  }

  /** @deprecated The id of the highlighted option. */
  get activeDescendant(): string {
    return rootOf(this)?.highlight.item?.id ?? '';
  }

  /** @deprecated The id of the list. */
  get controls(): string {
    const list = rootOf(this)?.listbox;
    return list ? ensureId(list) : '';
  }

  override focus(options?: FocusOptions): void {
    this.input?.focus(options);
  }

  protected override firstUpdated(): void {
    rootOf(this)?.requestUpdate();
  }

  protected override updated(): void {
    writeText(this.input, rootOf(this));
  }

  private typed(event: Event): void {
    // The native event would tell the page the value changed, which it has not.
    event.stopPropagation();
    const { value } = event.target as HTMLInputElement;
    this.dispatchEvent(new CustomEvent('combobox-input', { bubbles: true, composed: true, detail: { value } }));
  }

  // `aria-controls` is set as an element reference, which alone reaches the list from here.
  /* eslint-disable lit-a11y/role-has-required-aria-attrs */
  override render() {
    const root = rootOf(this);
    const inPopup = this.closest('shadcn-combobox-content') !== null;
    this.toggleAttribute('data-in-popup', inPopup);
    const disabled = this.disabled || (root?.inactive ?? false);
    const readonly = this.readonly || (root?.readonly ?? false);
    const expanded = String(root?.open ?? false);
    const clear = this.showClear && !!root?.values.length;
    const trigger = this.showTrigger && !inPopup && !clear;
    return html`<div class="wrapper">
      <shadcn-input-group part="input-group">
        <input
          part="input"
          data-slot="input-group-control"
          type="text"
          role="combobox"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          aria-autocomplete="list"
          aria-expanded=${expanded}
          aria-label=${inPopup ? this.getAttribute('aria-label') || this.placeholder || 'Search' : nothing}
          aria-required=${this.required && !root?.required ? 'true' : nothing}
          placeholder=${this.placeholder || (inPopup ? 'Search' : (root?.placeholder ?? ''))}
          ?disabled=${disabled}
          ?readonly=${readonly}
          @input=${this.typed}
        />
        ${trigger || clear
          ? html`<shadcn-input-group-addon align="inline-end">
              ${trigger
                ? html`<shadcn-input-group-button
                    part="trigger"
                    size="icon-xs"
                    tabindex="-1"
                    aria-label=${this.triggerLabel}
                    ?disabled=${disabled || readonly}
                    @mousedown=${(event: Event) => event.preventDefault()}
                    @click=${() => root?.toggleFromButton()}
                    >${chevronDownIcon()}</shadcn-input-group-button
                  >`
                : html`<shadcn-input-group-button
                    part="clear"
                    size="icon-xs"
                    tabindex="-1"
                    aria-label=${this.clearLabel}
                    ?disabled=${disabled || readonly}
                    @mousedown=${(event: Event) => event.preventDefault()}
                    @click=${() => {
                      root?.clear();
                      this.input?.focus();
                    }}
                    >${xIcon()}</shadcn-input-group-button
                  >`}
            </shadcn-input-group-addon>`
          : nothing}
        <slot></slot>
      </shadcn-input-group>
    </div>`;
  }
  /* eslint-enable lit-a11y/role-has-required-aria-attrs */
}

/**
 * A button that opens the list, for a combobox whose search field is in the
 * popup. It shows the value unless it has content of its own.
 *
 * @element shadcn-combobox-trigger
 *
 * @slot - Content of the button, such as a `shadcn-combobox-value`.
 *
 * @csspart trigger - The button.
 * @csspart value - The value, when the trigger draws it itself.
 */
@customElement('shadcn-combobox-trigger')
export class ComboboxTrigger extends LitElement {
  static override styles = css`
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
      border: 1px solid light-dark(var(--border), var(--input));
      border-radius: var(--radius-lg);
      background: light-dark(var(--background), color-mix(in oklab, var(--input) 30%, transparent));
      color: var(--_field-text, var(--foreground));
      font: inherit;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-align: start;
      white-space: nowrap;
      outline: none;
      -webkit-user-select: none;
      user-select: none;
    }

    @media (hover: hover) {
      button:hover:not(:disabled) {
        background: light-dark(var(--muted), color-mix(in oklab, var(--input) 50%, transparent));
        color: var(--foreground);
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
    ::slotted(shadcn-combobox-value) {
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
  `;

  /** Disables the trigger alone. Disabling the combobox disables it too. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** What it is called when it only shows or hides the list beside a field. */
  @property({ type: String, attribute: 'trigger-label' }) triggerLabel = 'Show options';

  /** The button. */
  get button(): HTMLButtonElement | null {
    return this.shadowRoot?.querySelector('button') ?? null;
  }

  /** The button, which focus returns to. */
  get control(): HTMLElement {
    return this.button ?? this;
  }

  override focus(options?: FocusOptions): void {
    this.button?.focus(options);
  }

  protected override firstUpdated(): void {
    rootOf(this)?.requestUpdate();
  }

  override render() {
    const root = rootOf(this);
    const labels = root?.selectedLabels ?? [];
    const popup = root?.popupMode ?? true;
    const authored = [...this.childNodes].some((node) => node instanceof Element || (node.textContent ?? '').trim() !== '');
    return html`<button
      part="trigger"
      type="button"
      role=${popup ? 'combobox' : nothing}
      aria-label=${popup ? nothing : this.triggerLabel}
      aria-haspopup=${popup ? 'dialog' : 'listbox'}
      aria-expanded=${String(root?.open ?? false)}
      ?disabled=${this.disabled || root?.inactive}
      ?data-placeholder=${!labels.length}
    >
      ${authored ? html`<slot></slot>` : html`<span part="value" class="value">${labels.join(', ') || root?.placeholder}</span>`}
      ${chevronDownIcon()}
    </button>`;
  }
}

/**
 * The labels of the chosen options, or the placeholder.
 *
 * @element shadcn-combobox-value
 *
 * @slot - The placeholder, instead of the one on the combobox.
 */
@customElement('shadcn-combobox-value')
export class ComboboxValue extends LitElement {
  static override styles = css`
    :host {
      display: inline;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** Shown while nothing is chosen. */
  @property({ type: String }) placeholder = '';

  override render() {
    const root = rootOf(this);
    const labels = root?.selectedLabels ?? [];
    if (labels.length) return html`${labels.join(', ')}`;
    if (this.placeholder) return html`${this.placeholder}`;
    const authored = this.childElementCount > 0 || (this.textContent ?? '').trim() !== '';
    return authored ? html`<slot></slot>` : html`${root?.placeholder ?? nothing}`;
  }
}

/**
 * A button that empties the combobox. It shows only while there is a value.
 * `shadcn-combobox-input` has one of its own with `show-clear`.
 *
 * @element shadcn-combobox-clear
 *
 * @slot - An icon, instead of the cross.
 *
 * @csspart clear - The button.
 */
@customElement('shadcn-combobox-clear')
export class ComboboxClear extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
    }

    :host([hidden]) {
      display: none;
    }

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--spacing-6);
      height: var(--spacing-6);
      padding: 0;
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--muted-foreground);
      outline: none;
    }

    button:hover:not(:disabled) {
      background: var(--muted);
      color: var(--foreground);
    }

    button:focus-visible {
      ${focusStyle}
    }

    button:disabled {
      opacity: 0.5;
    }

    svg {
      width: 0.875rem;
      height: 0.875rem;
    }
  `;

  /** What the button is called. */
  @property({ type: String, attribute: 'clear-label' }) clearLabel = 'Clear';

  override render() {
    const root = rootOf(this);
    if (!root?.values.length) return nothing;
    return html`<button
      part="clear"
      type="button"
      aria-label=${this.clearLabel}
      ?disabled=${root.inactive || root.readonly}
      @click=${() => {
        root.clear();
        root.focus();
      }}
    >
      <slot>${xIcon()}</slot>
    </button>`;
  }
}

/**
 * The popup with the options, below the field or wherever there is room. It is
 * in the browser's top layer, so nothing clips it.
 *
 * @element shadcn-combobox-content
 *
 * @slot - A list, or items, groups and separators; and an input for a popup with its own search field.
 *
 * @csspart content - The popup.
 * @csspart viewport - Its contents, which scroll when there is no list part.
 */
@customElement('shadcn-combobox-content')
export class ComboboxContent extends ListPopup {
  static override styles = [
    ListPopup.styles,
    css`
      .surface {
        width: var(--anchor-width);
      }

      :host([data-popup]) .surface {
        min-width: 12rem;
      }

      .viewport {
        min-height: 0;
        max-height: min(18rem, var(--available-height));
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: var(--spacing-1);
        scroll-padding-block: var(--spacing-1);
      }

      :host([data-has-list]) .viewport {
        display: flex;
        flex-direction: column;
        max-height: var(--available-height);
        overflow: hidden;
        padding: 0;
      }

      :host([data-empty]:not([data-has-list])) .viewport {
        padding-block: 0;
      }
    `,
  ];

  /** How the popup lines up along its side. `start` and `end` follow the text direction. */
  @property({ type: String }) override align: 'start' | 'center' | 'end' = 'start';

  /** Distance from the field in pixels. */
  @property({ type: Number, attribute: 'side-offset' }) override sideOffset = 6;

  private _anchor: Element | null = null;

  /** What to place the popup against, instead of the field or the chips. */
  override get anchor(): Element | null {
    const root = closestOfType(this, Combobox);
    const trigger = root?.overlay.triggers[0];
    return (
      this._anchor ??
      root?.querySelector(':scope > shadcn-combobox-chips') ??
      (trigger instanceof ComboboxInput ? trigger.box : (trigger?.control ?? null))
    );
  }

  override set anchor(element: Element | null) {
    this._anchor = element;
    this.requestUpdate();
  }

  protected get root(): ListOverlay | undefined {
    return closestOfType(this, Combobox)?.overlay;
  }

  /** @deprecated Set `open` on the combobox. */
  @property({ attribute: false })
  get open(): boolean {
    return this.root?.open ?? false;
  }

  set open(value: boolean) {
    if (this.root) this.root.open = value;
  }

  /** @deprecated The id of the list. */
  get listboxId(): string {
    const list = closestOfType(this, Combobox)?.listbox ?? this;
    return ensureId(list);
  }

  protected override get returnsFocus(): boolean {
    return closestOfType(this, Combobox)?.popupMode ?? false;
  }

  protected override opened(): void {
    const root = closestOfType(this, Combobox);
    if (root?.popupMode) root.searchInput?.focus({ preventScroll: true });
    root?.highlight.point();
    root?.highlight.scroll();
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    closestOfType(this, Combobox)?.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const root = closestOfType(this, Combobox);
    const open = root?.open === true;
    const hasList = this.querySelector('shadcn-combobox-list') !== null;
    const popup = root?.popupMode ?? false;
    this.toggleAttribute('data-has-list', hasList);
    this.toggleAttribute('data-popup', popup);
    this.toggleAttribute('data-chips', !!root?.querySelector(':scope > shadcn-combobox-chips'));
    // A closed popup with a role would be an empty listbox to assistive technology.
    const role = !open ? null : !hasList ? 'listbox' : popup ? 'dialog' : null;
    mirrorAttribute(this, 'role', role);
    mirrorAttribute(this, 'aria-multiselectable', role === 'listbox' && root?.multiple ? 'true' : null);
  }

  protected override renderSurface() {
    return html`<div part="viewport" class="viewport"><slot></slot></div>`;
  }
}

/**
 * The scrolling list of options in the content. Use it when the content holds
 * more than options, such as a search field or an empty state.
 *
 * @element shadcn-combobox-list
 *
 * @slot - Items, groups and separators.
 *
 * @csspart list - The box that scrolls.
 */
@customElement('shadcn-combobox-list')
export class ComboboxList extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-height: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .list {
      box-sizing: border-box;
      max-height: min(15.75rem, calc(var(--available-height, 18rem) - 2.25rem));
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: var(--spacing-1);
      scroll-padding-block: var(--spacing-1);
    }

    :host([data-empty]) .list {
      padding: 0;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'listbox');
    ensureId(this);
  }

  protected override updated(): void {
    mirrorAttribute(this, 'aria-multiselectable', rootOf(this)?.multiple ? 'true' : null);
  }

  override render() {
    return html`<div part="list" class="list"><slot></slot></div>`;
  }
}

/**
 * One option. Its value is the `value` attribute, or its text.
 *
 * @element shadcn-combobox-item
 *
 * @attr {string} value - What is chosen or submitted. Without it, the text.
 *
 * @slot - The option's text, and an icon.
 *
 * @fires combobox-item-select - Deprecated: use `combobox-value-change`. When the item is pressed.
 *
 * @csspart item - The row.
 * @csspart indicator - The check of a chosen item.
 */
@customElement('shadcn-combobox-item')
export class ComboboxItem extends ListItem {
  /** Extra words a search finds it by. */
  @property({ type: String }) keywords = '';

  constructor() {
    super();
    this.addEventListener('click', () => this.select());
  }

  /** Whether it is chosen. */
  get selected(): boolean {
    return this.getAttribute('aria-selected') === 'true';
  }

  /** Whether the keys or the pointer are on it. */
  get active(): boolean {
    return this.highlighted;
  }

  /** The id of the option. */
  get optionId(): string {
    return this.id;
  }

  /** The item's text. */
  get displayLabel(): string {
    return this.textValue;
  }

  /** The text a search looks in. */
  get searchText(): string {
    return `${this.textValue} ${this.keywords}`.trim();
  }

  /** Chooses it, as a press does. */
  select(): void {
    if (this.disabled) return;
    this.dispatchEvent(
      new CustomEvent<ComboboxChangeDetail>('combobox-item-select', {
        bubbles: true,
        composed: true,
        detail: { value: this.value, label: this.textValue },
      }),
    );
  }

  override render() {
    return html`<div part="item" class="item">
      <slot></slot><span part="indicator" class="indicator" aria-hidden="true">${checkIcon()}</span>
    </div>`;
  }
}

/**
 * Options that belong together, named by a `shadcn-combobox-label`. It is hidden
 * when a search leaves none of them.
 *
 * @element shadcn-combobox-group
 *
 * @slot - A label and items.
 */
@customElement('shadcn-combobox-group')
export class ComboboxGroup extends ListGroup {
  static override styles = [
    ListGroup.styles,
    css`
      :host([filtered]) {
        display: none;
      }
    `,
  ];

  protected readonly labelTag = 'shadcn-combobox-label';

  /** Hides the group if none of its items shows. */
  syncVisibility(): void {
    const items = [...this.querySelectorAll('shadcn-combobox-item')];
    this.toggleAttribute('filtered', items.length > 0 && !items.some((item) => item.shown));
  }
}

/**
 * The heading of a group.
 *
 * @element shadcn-combobox-label
 *
 * @slot - The text.
 *
 * @csspart label - The box around the text.
 */
@customElement('shadcn-combobox-label')
export class ComboboxLabel extends ListLabel {}

/**
 * A line between groups. A search leaves it only between results.
 *
 * @element shadcn-combobox-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-combobox-separator')
export class ComboboxSeparator extends ListSeparator {
  static override styles = [
    ListSeparator.styles,
    css`
      :host([filtered]) {
        display: none;
      }
    `,
  ];
}

/**
 * Shown when there is nothing to choose.
 *
 * @element shadcn-combobox-empty
 *
 * @slot - The message.
 *
 * @csspart empty - The box around the message.
 */
@customElement('shadcn-combobox-empty')
export class ComboboxEmpty extends LitElement {
  static override styles = css`
    :host {
      display: none;
    }

    :host([visible]) {
      display: block;
    }

    .empty {
      padding-block: var(--spacing-2);
      color: var(--muted-foreground);
      text-align: center;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }
  `;

  /** Whether the message shows. The combobox sets it. */
  @property({ type: Boolean, reflect: true }) visible = false;

  override render() {
    return html`<div part="empty" class="empty"><slot>No items found.</slot></div>`;
  }
}

/**
 * The box of a multiple combobox: a chip for each chosen value, and the
 * `shadcn-combobox-chips-input`. It draws the chips itself unless you put
 * `shadcn-combobox-chip` elements in it, which you then add and remove.
 *
 * @element shadcn-combobox-chips
 *
 * @slot - The input, and your own chips.
 *
 * @csspart chips - The bordered box.
 * @csspart chip - A chip the box draws.
 */
@customElement('shadcn-combobox-chips')
export class ComboboxChips extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .chips {
      box-sizing: border-box;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-1);
      min-height: var(--spacing-8);
      padding-block: var(--spacing-1);
      padding-inline: var(--spacing-2-5);
      border: 1px solid var(--input);
      border-radius: var(--radius-lg);
      background: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      cursor: text;
    }

    .chips[data-chips] {
      padding-inline: var(--spacing-1);
    }

    .chips:focus-within {
      ${focusStyle}
    }

    .chips[data-invalid] {
      ${invalidStyle}
    }

    .chips[data-disabled] {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `;

  constructor() {
    super();
    this.addEventListener('mousedown', (event) => {
      const [target] = event.composedPath();
      if (target instanceof HTMLInputElement || (target as Element).closest('button')) return;
      // A press on the box, or beside the chips, goes to the field.
      event.preventDefault();
      rootOf(this)?.searchInput?.focus();
    });
  }

  /** The chips, in order. */
  get chips(): ComboboxChip[] {
    const own = [...(this.shadowRoot?.querySelectorAll('shadcn-combobox-chip') ?? [])];
    return own.length ? own : [...this.querySelectorAll('shadcn-combobox-chip')];
  }

  /** The box, which the list is placed against. */
  get control(): HTMLElement {
    return this.shadowRoot?.querySelector('.chips') ?? this;
  }

  protected override firstUpdated(): void {
    rootOf(this)?.requestUpdate();
  }

  override render() {
    const root = rootOf(this);
    const drawn = this.querySelector(':scope > shadcn-combobox-chip') ? [] : (root?.values ?? []);
    return html`<div
      part="chips"
      class="chips"
      ?data-chips=${!!root?.values.length}
      ?data-invalid=${root?.hasAttribute('data-invalid')}
      ?data-disabled=${root?.inactive}
    >
      ${drawn.map(
        (value) => html`<shadcn-combobox-chip part="chip" value=${value} label=${root!.labelFor(value) || value}></shadcn-combobox-chip>`,
      )}
      <slot></slot>
    </div>`;
  }
}

/**
 * One chosen value, with a button that removes it. Backspace and Delete remove
 * it too, and the arrow keys move between chips.
 *
 * @element shadcn-combobox-chip
 *
 * @slot - The chip's content, instead of the label.
 *
 * @csspart chip - The chip.
 * @csspart remove - The remove button.
 */
@customElement('shadcn-combobox-chip')
export class ComboboxChip extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      min-width: 0;
      max-width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .chip {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
      min-width: 0;
      height: calc(var(--spacing-1) * 5.25);
      padding-inline: var(--spacing-1-5);
      border-radius: var(--radius-sm);
      background: var(--muted);
      color: var(--foreground);
      font-size: var(--font-size-xs);
      font-weight: var(--font-medium);
      white-space: nowrap;
      cursor: default;
      outline: none;
    }

    .chip[data-removable] {
      padding-inline-end: 0;
    }

    .chip:focus-within {
      box-shadow: 0 0 0 2px var(--ring);
      outline: 2px solid transparent;
    }

    .text {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    button {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: calc(var(--spacing-1) * 5.25);
      height: calc(var(--spacing-1) * 5.25);
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: inherit;
      opacity: 0.6;
      outline: none;
    }

    button:hover:not(:disabled) {
      opacity: 1;
    }

    button:disabled {
      cursor: not-allowed;
    }

    svg {
      width: 0.75rem;
      height: 0.75rem;
    }
  `;

  /** The chosen value it stands for. */
  @property({ type: String, reflect: true }) value = '';

  /** Its text. Without it, the text of the item with that value. */
  @property({ type: String }) label = '';

  /** Whether there is a button that removes it. Turn it off with `show-remove="false"`. */
  @property({ attribute: 'show-remove', converter: onByDefault }) showRemove = true;

  /** What the remove button is called. `{label}` is the chip's text. */
  @property({ type: String, attribute: 'remove-label' }) removeLabel = 'Remove {label}';

  private get text(): string {
    return this.label || rootOf(this)?.labelFor(this.value) || this.textContent?.trim() || this.value;
  }

  override focus(options?: FocusOptions): void {
    this.shadowRoot?.querySelector<HTMLElement>('button, [tabindex]')?.focus(options);
  }

  override render() {
    const root = rootOf(this);
    const text = this.text;
    const disabled = root?.inactive || root?.readonly;
    return html`<span
      part="chip"
      class="chip"
      ?data-removable=${this.showRemove}
      tabindex=${this.showRemove ? nothing : '-1'}
      role=${this.showRemove ? nothing : 'group'}
      aria-label=${this.showRemove ? nothing : text}
    >
      <span class="text"><slot>${text}</slot></span>
      ${this.showRemove
        ? html`<button
            part="remove"
            type="button"
            tabindex="-1"
            aria-label=${this.removeLabel.replace('{label}', () => text)}
            ?disabled=${disabled}
            @click=${() => root?.removeChip(this)}
          >
            ${xIcon()}
          </button>`
        : nothing}
    </span>`;
  }
}

/**
 * The search field among the chips.
 *
 * @element shadcn-combobox-chips-input
 *
 * @csspart input - The native input.
 */
@customElement('shadcn-combobox-chips-input')
export class ComboboxChipsInput extends LitElement {
  static override styles = [
    inputStyles,
    css`
      :host {
        display: flex;
        flex: 1 1 0%;
        min-width: 4rem;
      }

      :host([hidden]) {
        display: none;
      }

      input {
        box-sizing: border-box;
        width: 100%;
        min-width: 0;
        padding: 0;
        border: 0;
        outline: none;
        background: transparent;
        color: var(--foreground);
        font: inherit;
        font-size: var(--font-size-base);
      }

      /* Below this width, smaller text makes iOS zoom in on focus. */
      @media (min-width: 768px) {
        input {
          font-size: var(--font-size-sm);
        }
      }

      input:disabled {
        cursor: not-allowed;
      }
    `,
  ];

  /** Shown while nothing is chosen or typed. */
  @property({ type: String }) placeholder = '';

  /** The native input. */
  get input(): HTMLInputElement | null {
    return this.shadowRoot?.querySelector('input') ?? null;
  }

  override focus(options?: FocusOptions): void {
    this.input?.focus(options);
  }

  protected override firstUpdated(): void {
    rootOf(this)?.requestUpdate();
  }

  protected override updated(): void {
    writeText(this.input, rootOf(this));
  }

  private typed(event: Event): void {
    event.stopPropagation();
    const { value } = event.target as HTMLInputElement;
    this.dispatchEvent(new CustomEvent('combobox-input', { bubbles: true, composed: true, detail: { value } }));
  }

  // The name and `aria-controls` are element references, which alone reach the labels and the list.
  /* eslint-disable lit-a11y/role-has-required-aria-attrs, lit-a11y/accessible-name */
  override render() {
    const root = rootOf(this);
    return html`<input
      part="input"
      type="text"
      role="combobox"
      autocomplete="off"
      autocorrect="off"
      spellcheck="false"
      aria-autocomplete="list"
      aria-expanded=${String(root?.open ?? false)}
      placeholder=${root?.values.length ? '' : this.placeholder || (root?.placeholder ?? '')}
      ?disabled=${root?.inactive}
      ?readonly=${root?.readonly}
      @input=${this.typed}
    />`;
  }
  /* eslint-enable lit-a11y/role-has-required-aria-attrs, lit-a11y/accessible-name */
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-combobox': Combobox;
    'shadcn-combobox-input': ComboboxInput;
    'shadcn-combobox-trigger': ComboboxTrigger;
    'shadcn-combobox-value': ComboboxValue;
    'shadcn-combobox-clear': ComboboxClear;
    'shadcn-combobox-content': ComboboxContent;
    'shadcn-combobox-list': ComboboxList;
    'shadcn-combobox-item': ComboboxItem;
    'shadcn-combobox-group': ComboboxGroup;
    'shadcn-combobox-label': ComboboxLabel;
    'shadcn-combobox-separator': ComboboxSeparator;
    'shadcn-combobox-empty': ComboboxEmpty;
    'shadcn-combobox-chips': ComboboxChips;
    'shadcn-combobox-chip': ComboboxChip;
    'shadcn-combobox-chips-input': ComboboxChipsInput;
  }
}
