import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { isComposing } from '../_internal/composing.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../dialog/dialog-content.js';
import '../dialog/dialog-parts.js';
import '../input-group/input-group.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { closestOfType } from '../_internal/focus.js';
import { checkIcon, searchIcon } from '../_internal/icons.js';
import {
  ensureId,
  followPointer,
  Highlight,
  ListItem,
  ListObserver,
  ListSeparator,
  pointControls,
  stripAccents,
} from '../_internal/list.js';
import { visuallyHiddenStyles } from '../_internal/list-styles.js';
import type { OpenChangeDetail, OpenChangeReason } from '../_internal/overlay-root.js';
import { Dialog } from '../dialog/dialog-core.js';
import { commandScore } from './command-score.js';

export type { OpenChangeDetail, OpenChangeReason };

export interface CommandSelectDetail {
  value: string;
}

export interface CommandValueChangeDetail {
  /** The new search text. */
  value: string;
}

/** How well an item matches a search: 0 leaves it out, and higher comes first. */
export type CommandFilter = (value: string, search: string, keywords: string[]) => number;

const rank: CommandFilter = (value, search, keywords) =>
  commandScore(stripAccents(value), stripAccents(search), keywords.map(stripAccents));

/**
 * A search field over a list of commands. Typing ranks them, best first, and the
 * arrows move through them while focus stays in the field.
 *
 * @element shadcn-command
 *
 * @slot - A `shadcn-command-input` and a `shadcn-command-list`.
 *
 * @fires {CustomEvent<CommandSelectDetail>} command-select - When a command is
 * chosen. It is fired on the item. Detail `{ value }`.
 * @fires {CustomEvent<CommandValueChangeDetail>} command-value-change - Before
 * typed text is taken up as the search. Cancelable. Detail `{ value }`.
 *
 * @csspart root - The menu.
 *
 * @cssprop --command-list-max-height - How tall the list gets before it scrolls.
 */
@customElement('shadcn-command')
export class Command extends LitElement {
  static override styles = [
    visuallyHiddenStyles,
    css`
      :host {
        display: flex;
        width: 100%;
        height: 100%;
        min-height: 0;
        font-family: var(--font-sans);
      }

      :host([hidden]) {
        display: none;
      }

      .root {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        width: 100%;
        min-height: 0;
        overflow: hidden;
        padding: var(--spacing-1);
        border-radius: var(--radius-xl);
        background: var(--popover);
        color: var(--popover-foreground);
        text-align: start;
      }
    `,
  ];

  /** The search text. */
  @property({ type: String }) value = '';

  /** Keeps every item, in its own order, for a page that searches itself. */
  @property({ type: Boolean, attribute: 'disable-filter' }) disableFilter = false;

  /** Ranks items instead of the ranking of cmdk. */
  @property({ attribute: false }) filter?: CommandFilter;

  /** Whether the arrows go from the last item to the first. */
  @property({ type: Boolean }) loop = false;

  /** Whether Ctrl+N, J, P and K move too. Turn it off with `vim-bindings="false"`. */
  @property({ attribute: 'vim-bindings', converter: onByDefault }) vimBindings = true;

  /** Announced for one result. */
  @property({ type: String, attribute: 'result-text' }) resultText = '1 result';

  /** Announced for several results, or none without an empty message. `{count}` is their number. */
  @property({ type: String, attribute: 'results-text' }) resultsText = '{count} results';

  /** The items in the order they are shown. */
  private order: CommandItem[] = [];
  private scores = new Map<CommandItem, number>();
  private searched = '';
  private announcing = false;
  private readonly observer = new ListObserver(this, () => this.requestUpdate());

  /** The item the keys are on. For the parts of the menu. */
  readonly highlight = new Highlight<CommandItem>({
    host: this,
    items: () => this.reachable,
    control: () => this.input?.input,
    selects: true,
    announce: (text) => this.announce(text),
  });

  constructor() {
    super();
    this.addEventListener('command-input', this.handleTyped as EventListener);
    this.addEventListener('command-item-select', this.handleItemSelect as EventListener);
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('mousedown', (event) => {
      // A press on an item leaves focus in the field.
      if (event.composedPath().some((node) => node instanceof CommandList)) event.preventDefault();
    });
    followPointer(this, CommandItem, this.highlight);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer.connect();
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    super.disconnectedCallback();
  }

  private get input(): CommandInput | null {
    return this.querySelector('shadcn-command-input');
  }

  private get reachable(): CommandItem[] {
    return this.order.filter((item) => item.isConnected && !item.disabled && item.shown);
  }

  private get ranking(): boolean {
    return this.value !== '' && !this.disableFilter;
  }

  private score(item: CommandItem): number {
    const value = item.value.trim();
    const keywords = item.keywords.trim();
    return value ? (this.filter ?? rank)(value, this.value, keywords ? [keywords] : []) : 0;
  }

  /** Scores the items and hides what does not match, then the parts around them. */
  private applyFilter(): void {
    const ranking = this.ranking;
    this.scores = new Map();
    let found = 0;
    for (const item of this.querySelectorAll('shadcn-command-item')) {
      const score = ranking ? this.score(item) : 1;
      this.scores.set(item, score);
      item.filtered = score <= 0 && !item.forceMount;
      if (item.shown) found += 1;
    }
    for (const group of this.querySelectorAll('shadcn-command-group')) group.syncVisibility(ranking);
    for (const separator of this.querySelectorAll('shadcn-command-separator')) {
      separator.toggleAttribute('filtered', this.value !== '' && !separator.forceMount);
    }
    for (const empty of this.querySelectorAll('shadcn-command-empty')) empty.toggleAttribute('hidden', found > 0);
    for (const list of this.querySelectorAll('shadcn-command-list')) list.offersOptions = found > 0;
  }

  /**
   * The children of a list or a group as they are shown: while searching, what
   * holds no item first, then loose items and then groups, each best first.
   */
  private arranged(container: Element): Node[] {
    const nodes = [...container.childNodes];
    if (!this.ranking) return nodes;
    const still: Node[] = [];
    const loose: [Node, number][] = [];
    const groups: [Node, number][] = [];
    for (const node of nodes) {
      if (node instanceof CommandItem) {
        loose.push([node, this.scores.get(node) ?? 0]);
        continue;
      }
      const items = node instanceof Element ? [...node.querySelectorAll('shadcn-command-item')] : [];
      if (!items.length) still.push(node);
      else groups.push([node, Math.max(...items.map((item) => this.scores.get(item) ?? 0))]);
    }
    const best = (entries: [Node, number][]) => entries.sort((a, b) => b[1] - a[1]).map(([node]) => node);
    return [...still, ...best(loose), ...best(groups)];
  }

  /** Puts the slots of lists and groups in order, and notes the order of the items. */
  private arrange(): void {
    for (const container of this.querySelectorAll<Arranged>('shadcn-command-list, shadcn-command-group')) {
      container.place(this.arranged(container));
    }
    this.order = [];
    const visit = (container: Element) => {
      const ordered = container.matches('shadcn-command-list, shadcn-command-group');
      for (const node of ordered ? this.arranged(container) : container.childNodes) {
        if (node instanceof CommandItem) this.order.push(node);
        else if (node instanceof Element) visit(node);
      }
    };
    visit(this);
  }

  /** Highlights the best item after a search, and another when the highlighted one has gone. */
  private refreshHighlight(): void {
    const items = this.reachable;
    const searchedAgain = this.searched !== this.value;
    this.searched = this.value;
    const current = this.highlight.item;
    if (!searchedAgain && current && items.includes(current)) return this.highlight.point();
    this.highlight.set(items[0] ?? null, { scroll: false });
    if (searchedAgain) for (const list of this.querySelectorAll('shadcn-command-list')) list.scrollToStart();
  }

  private announce(text: string): void {
    const status = this.renderRoot.querySelector('[role="status"]');
    if (status) status.textContent = text;
  }

  /** Whether there is anything to choose. */
  get hasResults(): boolean {
    return this.order.some((item) => item.shown);
  }

  private announceResults(): void {
    const count = this.order.filter((item) => item.shown).length;
    const empty = this.querySelector('shadcn-command-empty')?.textContent?.trim();
    if (count === 1) this.announce(this.resultText);
    else this.announce((count === 0 && empty) || this.resultsText.replace('{count}', String(count)));
  }

  private handleTyped = (event: CustomEvent<{ value: string }>): void => {
    const { value } = event.detail;
    if (value === this.value) return;
    const change = new CustomEvent<CommandValueChangeDetail>('command-value-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { value },
    });
    if (!this.dispatchEvent(change)) {
      this.input?.requestUpdate();
      return;
    }
    this.announcing = true;
    this.value = value;
  };

  private handleItemSelect = (event: CustomEvent<CommandSelectDetail>): void => {
    event.stopPropagation();
    const item = event.composedPath().find((node) => node instanceof CommandItem);
    item?.dispatchEvent(
      new CustomEvent<CommandSelectDetail>('command-select', { bubbles: true, composed: true, detail: event.detail }),
    );
  };

  /** Moves to the first item of the next group, or of the one before. */
  private moveGroup(step: 1 | -1): void {
    const items = this.reachable;
    const current = this.highlight.item;
    const groupOf = (item: CommandItem) => item.closest('shadcn-command-group');
    const from = current ? groupOf(current) : null;
    if (from) {
      for (let at = items.indexOf(current!) + step; items[at]; at += step) {
        const group = groupOf(items[at]);
        if (group && group !== from) return this.highlight.set(items.find((item) => groupOf(item) === group)!);
      }
    }
    this.highlight.move(step, { loop: this.loop });
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || isComposing(event)) return;
    const [target] = event.composedPath();
    // Another field or a button inside the menu keeps its keys.
    if (target !== this && !(target === this.input?.input)) return;
    let { key } = event;
    if (this.vimBindings && event.ctrlKey && !event.metaKey && !event.altKey) {
      if (key === 'n' || key === 'j') key = 'ArrowDown';
      else if (key === 'p' || key === 'k') key = 'ArrowUp';
    }
    switch (key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const down = key === 'ArrowDown';
        if (event.metaKey) down ? this.highlight.last() : this.highlight.first();
        else if (event.altKey) this.moveGroup(down ? 1 : -1);
        else this.highlight.move(down ? 1 : -1, { loop: this.loop });
        break;
      }
      case 'Home':
      case 'End':
        event.preventDefault();
        if (key === 'Home') this.highlight.first();
        else this.highlight.last();
        break;
      case 'Enter':
        event.preventDefault();
        if (!event.repeat) this.highlight.item?.select();
        return;
      default:
        return;
    }
    const item = this.highlight.item;
    // Above the first item is the heading of its group.
    if (item && item === this.reachable[0]) {
      for (const list of this.querySelectorAll('shadcn-command-list')) list.scrollToStart();
    }
  };

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.applyFilter();
    this.arrange();
    // What was just written is no change to react to.
    this.observer.settle();
    const input = this.input;
    input?.requestUpdate();
    this.refreshHighlight();
    void input?.updateComplete.then(() => {
      if (!input.input) return;
      pointControls(input.input, this.querySelector('shadcn-command-list'));
      this.highlight.point();
    });
    if (this.announcing) this.announceResults();
    this.announcing = false;
  }

  override render() {
    return html`<div part="root" class="root"><slot></slot></div>
      <span class="sr-only" role="status" aria-live="polite"></span>`;
  }
}

const rootOf = (element: Element) => closestOfType(element, Command);

/**
 * The search field of a command menu.
 *
 * @element shadcn-command-input
 *
 * @fires command-input - Deprecated: use `command-value-change`. As the user types.
 * @fires command-keydown - Deprecated: use `keydown`. As a key that moves or chooses is pressed.
 *
 * @csspart wrapper - The box around the field.
 * @csspart input-group - The bordered box.
 * @csspart input - The native input.
 */
@customElement('shadcn-command-input')
export class CommandInput extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex-shrink: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .wrapper {
      padding: var(--spacing-1) var(--spacing-1) 0;
    }

    shadcn-input-group::part(input-group) {
      border-color: color-mix(in oklab, var(--input) 30%, transparent);
      background: color-mix(in oklab, var(--input) 30%, transparent);
      box-shadow: none;
    }

    input::placeholder {
      color: var(--muted-foreground);
    }

    svg {
      opacity: 0.5;
    }
  `;

  private _value = '';

  /** Shown while the field is empty. */
  @property({ type: String }) placeholder = 'Type a command or search...';

  /** Disables the field. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The name of the field. */
  @property({ type: String, attribute: 'aria-label' }) ariaLabel = 'Search commands';

  /** The search text: the `value` of the menu. */
  @property({ type: String })
  get value(): string {
    return rootOf(this)?.value ?? this._value;
  }

  set value(value: string) {
    const root = rootOf(this);
    if (root) root.value = value;
    else this._value = value;
    this.requestUpdate();
  }

  /** The native input. */
  get input(): HTMLInputElement | null {
    return this.shadowRoot?.querySelector('input') ?? null;
  }

  /** @deprecated The id of the highlighted item. */
  get activeDescendant(): string {
    return rootOf(this)?.highlight.item?.id ?? '';
  }

  /** @deprecated Whether an item is highlighted. */
  get expanded(): boolean {
    return !!rootOf(this)?.highlight.item;
  }

  override focus(options?: FocusOptions): void {
    this.input?.focus(options);
  }

  protected override firstUpdated(): void {
    rootOf(this)?.requestUpdate();
  }

  protected override updated(): void {
    const input = this.input;
    if (input && input.value !== this.value) input.value = this.value;
  }

  private typed(event: Event): void {
    // The native event would tell the page a value changed, which it has not.
    event.stopPropagation();
    const { value } = event.target as HTMLInputElement;
    if (!rootOf(this)) this._value = value;
    this.dispatchEvent(new CustomEvent('command-input', { bubbles: true, composed: true, detail: { value } }));
  }

  private keyed(event: KeyboardEvent): void {
    const { key } = event;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter'].includes(key)) return;
    this.dispatchEvent(new CustomEvent('command-keydown', { bubbles: true, composed: true, detail: { key } }));
  }

  // `aria-controls` is set as an element reference, which alone reaches the list from here.
  /* eslint-disable lit-a11y/role-has-required-aria-attrs */
  override render() {
    return html`<div part="wrapper" class="wrapper">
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
          aria-expanded=${String(rootOf(this)?.hasResults ?? false)}
          aria-label=${this.ariaLabel || 'Search commands'}
          placeholder=${this.placeholder}
          ?disabled=${this.disabled}
          @input=${this.typed}
          @keydown=${this.keyed}
        />
        <shadcn-input-group-addon>${searchIcon()}</shadcn-input-group-addon>
      </shadcn-input-group>
    </div>`;
  }
  /* eslint-enable lit-a11y/role-has-required-aria-attrs */
}

/** A list or group whose slot order the menu sets, so ranking moves no element. */
abstract class Arranged extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, slotAssignment: 'manual' };

  /** Shows `nodes` in this order. */
  place(nodes: Node[]): void {
    const slot = this.shadowRoot?.querySelector('slot');
    slot?.assign(...nodes.filter((node): node is Element | Text => node instanceof Element || node instanceof Text));
  }

  protected override firstUpdated(): void {
    const root = rootOf(this);
    if (root) root.requestUpdate();
    else this.place([...this.childNodes]);
  }
}

/**
 * The scrolling list of commands.
 *
 * @element shadcn-command-list
 *
 * @slot - Empty message, groups, items and separators.
 *
 * @csspart list - The box around the commands. The element itself scrolls.
 */
@customElement('shadcn-command-list')
export class CommandList extends Arranged {
  static override styles = css`
    /* The host scrolls: browsers make a scroller inside a listbox a Tab stop. */
    :host {
      display: block;
      min-height: 0;
      max-height: var(--command-list-max-height, 18rem);
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
      outline: none;
      scroll-padding-block: var(--spacing-1);
      scrollbar-width: none;
    }

    :host([hidden]) {
      display: none;
    }

    :host::-webkit-scrollbar {
      display: none;
    }
  `;

  private namedByPage = false;

  /** What the list is called. */
  @property({ type: String }) label = 'Suggestions';

  /**
   * @internal Whether it holds anything to choose. The menu sets it: a listbox with no
   * option is only an empty message, and must not be one.
   */
  @property({ attribute: false }) offersOptions = true;

  override connectedCallback(): void {
    if (!this.hasUpdated) this.namedByPage = this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby');
    super.connectedCallback();
    this.setAttribute('role', 'listbox');
    // The arrows in the field scroll it, so Tab need not stop here.
    this.tabIndex = -1;
    ensureId(this);
  }

  /** Scrolls back to the top. */
  scrollToStart(): void {
    this.scrollTop = 0;
  }

  protected override updated(): void {
    if (this.offersOptions) this.setAttribute('role', 'listbox');
    else this.removeAttribute('role');
    if (this.namedByPage) return;
    if (this.offersOptions) this.setAttribute('aria-label', this.label);
    else this.removeAttribute('aria-label');
  }

  override render() {
    return html`<div part="list"><slot></slot></div>`;
  }
}

/**
 * Shown when a search finds nothing.
 *
 * @element shadcn-command-empty
 *
 * @slot - The message.
 *
 * @csspart empty - The box around the message.
 */
@customElement('shadcn-command-empty')
export class CommandEmpty extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .empty {
      padding-block: var(--spacing-6);
      text-align: center;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    // A listbox holds options; this is only read where it is found.
    this.setAttribute('role', 'presentation');
  }

  override render() {
    return html`<div part="empty" class="empty"><slot></slot></div>`;
  }
}

/**
 * Commands that belong together, under a heading. A search orders groups by
 * their best item, and hides one with no match.
 *
 * @element shadcn-command-group
 *
 * @slot - Command items.
 *
 * @csspart group - The box around the heading and the items.
 * @csspart heading - The heading.
 */
@customElement('shadcn-command-group')
export class CommandGroup extends Arranged {
  static override styles = css`
    :host {
      display: block;
      overflow: hidden;
      color: var(--foreground);
    }

    .group {
      padding: var(--spacing-1);
    }

    :host([hidden]),
    :host([filtered]) {
      display: none;
    }

    .heading {
      padding: var(--spacing-1-5) var(--spacing-2);
      color: var(--muted-foreground);
      font-size: var(--font-size-xs);
      font-weight: var(--font-medium);
      line-height: 1rem;
    }
  `;

  private namedByPage = false;

  /** The heading, which names the group. */
  @property({ type: String }) heading = '';

  /** Keeps the group shown when a search matches none of its items. */
  @property({ type: Boolean, attribute: 'force-mount' }) forceMount = false;

  override connectedCallback(): void {
    if (!this.hasUpdated) this.namedByPage = this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby');
    super.connectedCallback();
    this.setAttribute('role', 'group');
  }

  /** Hides the group if a search leaves none of its items. */
  syncVisibility(searching = !!rootOf(this)?.value): void {
    const found = [...this.querySelectorAll('shadcn-command-item')].some((item) => item.shown);
    this.toggleAttribute('filtered', searching && !found && !this.forceMount);
  }

  protected override updated(): void {
    if (this.namedByPage) return;
    if (this.heading) this.setAttribute('aria-label', this.heading);
    else this.removeAttribute('aria-label');
  }

  override render() {
    return html`<div part="group" class="group">
      ${this.heading ? html`<div part="heading" class="heading" aria-hidden="true">${this.heading}</div>` : nothing}
      <slot></slot>
    </div>`;
  }
}

/**
 * One command. Its value is the `value` attribute, or its text without the shortcut.
 *
 * @element shadcn-command-item
 *
 * @attr {string} value - What is chosen or submitted. Without it, the text.
 *
 * @slot - An icon, the text and a `shadcn-command-shortcut`.
 *
 * @fires command-item-select - Deprecated: use `command-select`. When it is chosen.
 *
 * @csspart item - The row.
 */
@customElement('shadcn-command-item')
export class CommandItem extends ListItem {
  static override styles = [
    ListItem.styles,
    css`
      .item {
        gap: var(--spacing-2);
        padding: var(--spacing-1-5) var(--spacing-2);
        border-radius: var(--command-item-radius, var(--radius-sm));
      }

      :host([data-highlighted]) .item {
        background-color: var(--muted);
        color: var(--foreground);
      }

      .check {
        display: flex;
        flex-shrink: 0;
        width: 1rem;
        height: 1rem;
        margin-inline-start: auto;
        opacity: 0;
      }

      :host([checked]) .check {
        opacity: 1;
      }

      :host([data-highlighted]) ::slotted(shadcn-command-shortcut) {
        color: var(--foreground);
      }
    `,
  ];

  /** Extra words a search finds it by. */
  @property({ type: String }) keywords = '';

  /** Shows a check at the end, for a command that is in effect. */
  @property({ type: Boolean, reflect: true }) checked = false;

  /** Keeps the item shown when a search does not match it. */
  @property({ type: Boolean, attribute: 'force-mount' }) forceMount = false;

  constructor() {
    super();
    this.addEventListener('click', () => this.select());
  }

  /** @deprecated Whether the keys or the pointer are on it. Read `aria-selected`. */
  get active(): boolean {
    return this.highlighted;
  }

  set active(value: boolean) {
    const root = rootOf(this);
    if (value) root?.highlight.set(this);
    else if (root?.highlight.item === this) root.highlight.set(null);
  }

  override get highlighted(): boolean {
    return super.highlighted;
  }

  override set highlighted(value: boolean) {
    super.highlighted = value;
    this.toggleAttribute('active', value);
  }

  /** Chooses it, as a press or Enter does. */
  select(): void {
    if (this.disabled || !this.shown) return;
    this.dispatchEvent(
      new CustomEvent<CommandSelectDetail>('command-item-select', {
        bubbles: true,
        composed: true,
        detail: { value: this.value },
      }),
    );
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.checked) this.setAttribute('aria-checked', 'true');
    else this.removeAttribute('aria-checked');
  }

  override render() {
    return html`<div part="item" class="item">
      <slot @slotchange=${() => this.requestUpdate()}></slot>
      ${this.querySelector(':scope > shadcn-command-shortcut')
        ? nothing
        : html`<span class="check" aria-hidden="true">${checkIcon()}</span>`}
    </div>`;
  }
}

/**
 * A line between groups. It is hidden while there is a search.
 *
 * @element shadcn-command-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-command-separator')
export class CommandSeparator extends ListSeparator {
  static override styles = [
    ListSeparator.styles,
    css`
      :host([filtered]) {
        display: none;
      }

      .separator {
        margin-block: 0;
      }
    `,
  ];

  /** Keeps the line while there is a search. */
  @property({ type: Boolean, attribute: 'force-mount' }) forceMount = false;
}

/**
 * The keys that run a command, at the end of its row. It only shows them.
 *
 * @element shadcn-command-shortcut
 *
 * @slot - The keys.
 *
 * @csspart shortcut - The text.
 */
@customElement('shadcn-command-shortcut')
export class CommandShortcut extends LitElement {
  static override styles = css`
    /* It takes what is left of the row, so the keys sit at its end. */
    :host {
      display: block;
      flex: 1 0 auto;
      text-align: end;
      color: var(--muted-foreground);
      font-size: var(--font-size-xs);
      line-height: 1rem;
      letter-spacing: var(--tracking-widest);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    // Marks it as not part of the item's value.
    this.dataset.slot = 'command-shortcut';
  }

  override render() {
    return html`<span part="shortcut"><slot></slot></span>`;
  }
}

/**
 * A command menu in a modal dialog. It opens from a script, or from a
 * `shadcn-dialog-trigger` with `slot="trigger"`.
 *
 * @element shadcn-command-dialog
 *
 * @slot - A `shadcn-command`.
 * @slot trigger - A `shadcn-dialog-trigger`.
 *
 * @fires {CustomEvent<OpenChangeDetail>} command-dialog-open-change - Before a
 * user action opens or closes it. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart overlay - The dimmed layer behind the panel.
 * @csspart dialog - The panel.
 */
@customElement('shadcn-command-dialog')
export class CommandDialog extends Dialog {
  static override styles = css`
    :host {
      display: contents;
    }

    ${visuallyHiddenStyles}

    shadcn-dialog-content {
      --command-item-radius: var(--radius-lg);
    }

    shadcn-dialog-content::part(content) {
      /* A third of the way down, or higher where the list would not fit under it. */
      margin-block: clamp(1rem, 100dvh - 24rem, 33.3333vh) auto;
      padding: 0;
      overflow: hidden;
      border-radius: var(--radius-xl);
    }
  `;

  protected override readonly openChangeEvent = 'command-dialog-open-change';

  /** The name of the dialog. */
  @property({ type: String, attribute: 'aria-label' }) ariaLabel = 'Command menu';

  /** What assistive technology says about the dialog. */
  @property({ type: String }) description = 'Search for a command to run...';

  /** Opens it. */
  show(): void {
    this.open = true;
  }

  /** Closes it. */
  close(): void {
    this.open = false;
  }

  // The dialog's own `open` and `close` events were never this element's.
  protected override openChangedByUser(): void {}

  override render() {
    return html`<slot name="trigger"></slot>
      <shadcn-dialog-content show-close-button="false" exportparts="overlay, content: dialog">
        <shadcn-dialog-title class="sr-only">${this.ariaLabel || 'Command menu'}</shadcn-dialog-title>
        <shadcn-dialog-description class="sr-only">${this.description}</shadcn-dialog-description>
        <slot></slot>
      </shadcn-dialog-content>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-command': Command;
    'shadcn-command-dialog': CommandDialog;
    'shadcn-command-empty': CommandEmpty;
    'shadcn-command-group': CommandGroup;
    'shadcn-command-input': CommandInput;
    'shadcn-command-item': CommandItem;
    'shadcn-command-list': CommandList;
    'shadcn-command-separator': CommandSeparator;
    'shadcn-command-shortcut': CommandShortcut;
  }
}
