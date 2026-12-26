/**
 * The one list engine of Select, Combobox and Command: options, groups with
 * labels, separators, the highlighted option, text matching and the pointer.
 *
 * ## `aria-activedescendant` across shadow roots
 *
 * Focus stays on a control (a button or an input) while the arrow keys move a
 * highlight over the options. The control is in a shadow root and the options
 * are not, so an ID cannot link them. An element reference
 * (`ariaActiveDescendantElement`) can, but only outwards: from a tree to itself
 * or to a tree around it, never into another shadow root. Chromium, Firefox and
 * WebKit all behave this way. Therefore:
 *
 * - The role and the id of an option are on the item **host**, in the page's
 *   tree. So are `role="listbox"` and `role="group"`, on their hosts.
 * - The focused control is in a shadow root inside that tree, and points out to
 *   the option (`pointAt`) and to the listbox (`pointControls`).
 * - Nothing inside an item's shadow root is ever referred to.
 *
 * A browser without element references cannot make the link, so there the
 * highlighted option's text is announced in a live region instead.
 */
import { html, LitElement, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { flatParent } from './focus.js';
import { listGroupStyles, listItemStyles, listLabelStyles, listSeparatorStyles } from './list-styles.js';
import { showTouchPress } from './touch-press.js';

type Referencing = Element & {
  ariaActiveDescendantElement?: Element | null;
  ariaControlsElements?: readonly Element[] | null;
};

/**
 * Makes `option` the active descendant of `control`, or clears it. Returns
 * whether assistive technology can follow the link.
 */
export function pointAt(control: Element, option: Element | null): boolean {
  if (!('ariaActiveDescendantElement' in Element.prototype)) return option === null;
  const element = control as Referencing;
  if (!option) {
    element.ariaActiveDescendantElement = null;
    element.removeAttribute('aria-activedescendant');
    return true;
  }
  element.ariaActiveDescendantElement = option;
  return element.ariaActiveDescendantElement === option;
}

/** Points `aria-controls` of `control` at `target`, or removes it. */
export function pointControls(control: Element, target: Element | null): void {
  if (!('ariaControlsElements' in Element.prototype)) return;
  const element = control as Referencing;
  if (target) element.ariaControlsElements = [target];
  else {
    element.ariaControlsElements = null;
    element.removeAttribute('aria-controls');
  }
}

/** Text without the accents of Latin, Greek and Cyrillic. */
export const stripAccents = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Text as it is compared: without accents and case. */
export const foldText = (text: string): string => stripAccents(text).toLocaleLowerCase();

/** Whether `query` is somewhere in `text`, ignoring case and accents. */
export const textMatches = (text: string, query: string): boolean => foldText(text).includes(foldText(query));

/** What is in an item but is not its name. */
const asides = 'svg, style, script, [aria-hidden="true"], [data-slot$="shortcut"]';

function textIn(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (!(node instanceof Element) || node.matches(asides)) return '';
  return [...node.childNodes].map(textIn).join('');
}

let ids = 0;

/** Gives `element` an id if it has none, and returns it. */
export function ensureId(element: Element): string {
  element.id ||= `shadcn-list-${(ids += 1)}`;
  return element.id;
}

/**
 * An option. Everything that changes while a list is used is an attribute on the
 * host, so highlighting and filtering render nothing.
 */
export abstract class ListItem extends LitElement {
  static override styles: CSSResultGroup = listItemStyles;

  /**
   * What is chosen or submitted. Without a `value` attribute it is the text, as
   * on a native `<option>`.
   */
  @property({ attribute: false })
  get value(): string {
    return this.getAttribute('value') ?? this.textValue;
  }

  set value(value: string) {
    this.setAttribute('value', value);
  }

  /** The text to show and to search, instead of what is in the item. */
  @property({ type: String }) label = '';

  /** Whether the item cannot be chosen. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The item's text. */
  get textValue(): string {
    return (this.label || [...this.childNodes].map(textIn).join('')).replace(/\s+/g, ' ').trim();
  }

  /** @internal Whether the keys or the pointer are on it. */
  get highlighted(): boolean {
    return this.hasAttribute('data-highlighted');
  }

  set highlighted(value: boolean) {
    this.toggleAttribute('data-highlighted', value);
  }

  /** @internal Whether a search has left it out. */
  get filtered(): boolean {
    return this.hasAttribute('filtered');
  }

  set filtered(value: boolean) {
    this.toggleAttribute('filtered', value);
  }

  /** Whether the list shows it. */
  get shown(): boolean {
    return !this.filtered && !this.hidden && !this.parentElement?.hidden;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'option');
    ensureId(this);
    if (!this.hasAttribute('aria-selected')) this.setAttribute('aria-selected', 'false');
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.disabled) this.setAttribute('aria-disabled', 'true');
    else this.removeAttribute('aria-disabled');
  }
}

/** A group of options, named by its label. */
export abstract class ListGroup extends LitElement {
  static override styles: CSSResultGroup = listGroupStyles;

  /** The tag of the label that names the group. */
  protected abstract readonly labelTag: string;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'group');
  }

  /** Names the group after its label. */
  protected labelByPart(): void {
    const label = this.querySelector(`:scope > ${this.labelTag}`);
    if (label) this.setAttribute('aria-labelledby', ensureId(label));
    else this.removeAttribute('aria-labelledby');
  }

  override render() {
    return html`<slot @slotchange=${this.labelByPart}></slot>`;
  }
}

/** The heading of a group. */
export abstract class ListLabel extends LitElement {
  static override styles = listLabelStyles;

  override connectedCallback(): void {
    super.connectedCallback();
    ensureId(this);
    // A group rendered before its label arrived asks again.
    (this.parentElement as { requestUpdate?: () => void } | null)?.requestUpdate?.();
  }

  override render() {
    return html`<div part="label" class="label"><slot></slot></div>`;
  }
}

/** A line between options. Groups carry the structure, so it is only drawn. */
export abstract class ListSeparator extends LitElement {
  static override styles: CSSResultGroup = listSeparatorStyles;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('aria-hidden', 'true');
  }

  override render() {
    return html`<div part="separator" class="separator"></div>`;
  }
}

/** Scrolls the nearest scrolling ancestor, up to `boundary`, so that `item` shows. The page stays put. */
export function reveal(item: Element, boundary: Element): void {
  for (let node = flatParent(item); node && node !== boundary.parentNode; node = flatParent(node)) {
    if (!(node instanceof HTMLElement) || node.scrollHeight <= node.clientHeight + 1) continue;
    if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) continue;
    const box = node.getBoundingClientRect();
    const at = item.getBoundingClientRect();
    const style = getComputedStyle(node);
    const start = parseFloat(style.scrollPaddingBlockStart) || 0;
    const end = parseFloat(style.scrollPaddingBlockEnd) || 0;
    if (at.top < box.top + start) node.scrollTop -= box.top + start - at.top;
    else if (at.bottom > box.bottom - end) node.scrollTop += at.bottom - (box.bottom - end);
    return;
  }
}

export interface HighlightOptions<T extends ListItem> {
  /** The element the list belongs to. Scrolling goes no further out. */
  host: Element;
  /** The options the keys can reach, in the order shown. */
  items: () => T[];
  /** The focused element, which names the highlighted option. */
  control: () => Element | null | undefined;
  /** Whether the highlight is also the selection, as in a command menu. */
  selects?: boolean;
  /** Says the option where no reference can link it. */
  announce: (text: string) => void;
}

/** Which option is highlighted, and moving it. */
export class Highlight<T extends ListItem> {
  private current: T | null = null;
  private pointed: Element | null = null;

  constructor(private readonly options: HighlightOptions<T>) {}

  get item(): T | null {
    return this.current;
  }

  /** Highlights `item`, and scrolls to it unless told not to. */
  set(item: T | null, { scroll = true } = {}): void {
    const previous = this.current;
    if (previous && previous !== item) {
      previous.highlighted = false;
      if (this.options.selects) previous.setAttribute('aria-selected', 'false');
    }
    this.current = item;
    if (item) {
      item.highlighted = true;
      if (this.options.selects) item.setAttribute('aria-selected', 'true');
      if (scroll) this.scroll();
    }
    this.point(previous !== item);
  }

  /** Scrolls the highlighted option into view. */
  scroll(): void {
    if (this.current) reveal(this.current, this.options.host);
  }

  /** Names the highlighted option on the control again, after the control changed. */
  point(changed = false): void {
    const control = this.options.control();
    // A control that is no longer the one must not keep naming an option.
    if (this.pointed && this.pointed !== control) pointAt(this.pointed, null);
    this.pointed = control ?? null;
    if (!control) return;
    if (!pointAt(control, this.current) && this.current && changed) this.options.announce(this.current.textValue);
  }

  /** Moves `step` options, stopping at the ends unless `loop`. */
  move(step: number, { loop = false } = {}): void {
    const items = this.options.items();
    if (!items.length) return this.set(null);
    const index = this.current ? items.indexOf(this.current) : -1;
    let next: number;
    if (index < 0) next = step > 0 ? 0 : items.length - 1;
    else if (loop) next = (((index + step) % items.length) + items.length) % items.length;
    else next = Math.min(Math.max(index + step, 0), items.length - 1);
    this.set(items[next]);
  }

  first(): void {
    this.set(this.options.items()[0] ?? null);
  }

  last(): void {
    const items = this.options.items();
    this.set(items[items.length - 1] ?? null);
  }

  /** Drops a highlight on an option that can no longer be reached. */
  validate(): void {
    if (this.current && !this.options.items().includes(this.current)) this.set(null);
  }
}

/**
 * Highlights the option under the pointer, and the one a finger presses, while
 * `active`. A list that scrolls under a resting pointer keeps its highlight.
 */
export function followPointer<T extends ListItem>(
  host: HTMLElement,
  itemType: abstract new () => T,
  highlight: Highlight<T>,
  active: () => boolean = () => true,
): void {
  const itemIn = (event: PointerEvent): T | undefined => {
    const item = active() && event.composedPath().find((node): node is T => node instanceof itemType);
    return item && !item.disabled ? item : undefined;
  };
  let last = '';
  host.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const point = `${event.clientX},${event.clientY}`;
    if (point === last) return;
    last = point;
    const item = itemIn(event);
    if (item && !item.highlighted) highlight.set(item, { scroll: false });
  });
  showTouchPress(host, itemIn, (item) => {
    const before = highlight.item;
    highlight.set(item, { scroll: false });
    return () => {
      if (highlight.item === item) highlight.set(before, { scroll: false });
    };
  });
}

/**
 * A control inside a label is clicked by a click on the label, where a native
 * select only takes focus. `take()` tells whether the click now arriving is one
 * the host is passing on.
 */
export class ForwardedClicks {
  private forwarded = false;
  private stop?: AbortController;

  constructor(private readonly host: HTMLElement) {}

  connect(): void {
    this.stop = new AbortController();
    window.addEventListener(
      'click',
      (event) => {
        if (event.composedPath()[0] !== this.host) return;
        this.forwarded = true;
        setTimeout(() => (this.forwarded = false));
      },
      { capture: true, signal: this.stop.signal },
    );
  }

  disconnect(): void {
    this.stop?.abort();
  }

  take(): boolean {
    const forwarded = this.forwarded;
    this.forwarded = false;
    return forwarded;
  }
}

/** The attributes of items and their parts that change what a list shows. */
const listAttributes = ['value', 'label', 'keywords', 'disabled', 'heading', 'hidden', 'force-mount'];

/**
 * Calls `changed` after options or their text are added, removed or changed
 * under `host`. `settle()` leaves out what the caller just wrote itself.
 */
export class ListObserver {
  private observer?: MutationObserver;

  constructor(
    private readonly host: HTMLElement,
    private readonly changed: () => void,
  ) {}

  connect(): void {
    this.observer ??= new MutationObserver((records) => {
      if (records.some((record) => record.target !== this.host || record.type === 'childList')) this.changed();
    });
    this.observer.observe(this.host, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: listAttributes,
    });
  }

  disconnect(): void {
    this.observer?.disconnect();
  }

  settle(): void {
    this.observer?.takeRecords();
  }
}
