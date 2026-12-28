import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { customElement, defineElements } from '../_internal/define.js';
import { exitAnimation } from '../_internal/exit-animation.js';
import { deepActiveElement, flatContains, flatParent, tabbableElements } from '../_internal/focus.js';
import { inlineStyle } from '../_internal/inline-style.js';
import { keepLayersOpenFor, topLayer, topModalElement, watchLayers } from '../_internal/layers.js';
import { storeOf, toast, type ToastAction, type ToastFunction, type ToastPosition, type ToastRecord, type ToastStore } from './toast-store.js';
import './toast.js';
import type { Toast } from './toast.js';

type SwipeDirection = 'left' | 'right' | 'up' | 'down';

/** How far a toast has to be swiped to close. */
const swipeThreshold = 40;
/** How far back a swipe has to come to be called off. */
const swipeReturn = 10;
/** How long an announcement stays in its live region. */
const announcementTime = 5000;
/** A live region has to be there a moment before what is put in it is heard. */
const announcementDelay = 100;

const swipeIgnored = 'button, a[href], input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-swipe-ignore]';

interface Swipe {
  pointerId: number;
  record: ToastRecord;
  element: Toast;
  x: number;
  y: number;
  /** Where the card was when the press began. */
  base: DOMMatrix;
  offset: { x: number; y: number };
  dragging: boolean;
  axis?: 'x' | 'y';
  furthest: number;
  returned: boolean;
}

interface SwipeEnd {
  direction: SwipeDirection;
  x: number;
  y: number;
}

/** Whether the last thing the user did was with a key. */
let usingKeyboard = true;
/** What had the focus last. The `relatedTarget` of an event is only the host of it, if it is in a shadow root. */
let left: WeakRef<Element> | undefined;
let watching = false;

function watchUser(): void {
  if (watching) return;
  watching = true;
  window.addEventListener('keydown', () => (usingKeyboard = true), true);
  window.addEventListener('pointerdown', () => (usingKeyboard = false), true);
  window.addEventListener('focusout', (event) => (left = new WeakRef(event.composedPath()[0] as Element)), true);
}

/** The element at the middle of the window, followed through shadow roots. */
function deepElementInMiddle(): Element | null {
  const at = [window.innerWidth / 2, window.innerHeight / 2] as const;
  let element = document.elementFromPoint(...at);
  for (;;) {
    const inner = element?.shadowRoot?.elementFromPoint(...at);
    if (!inner || !element!.shadowRoot!.contains(inner)) return element;
    element = inner;
  }
}

/**
 * The modal `<dialog>` of the page's own that is on top. A selector does not see
 * into shadow roots, but the focus is in the dialog, or on nothing. Then what is
 * hit is the dialog or its backdrop, because everything else is inert.
 */
function nativeModal(): Element | undefined {
  for (const start of [deepActiveElement(), deepElementInMiddle()]) {
    for (let node: Node | null = start; node; node = flatParent(node)) {
      if (!(node instanceof Element) || !node.matches('dialog:modal')) continue;
      // One of the library's that is on its way out, which `topModalElement()` leaves out.
      if (!node.querySelector('slot[name="shadcn-toaster"]')) return node;
    }
  }
  return [...document.querySelectorAll('dialog:modal')].pop();
}

/**
 * Where the toasts of `toast()` appear. Put one on the page. Toasts made before
 * it is there wait for it. With several, the first one shows them; give another
 * its own with `manager`.
 *
 * The toasts lie in a stack that opens while the pointer or the keyboard is on
 * it. Their timers stop then, and while the page is not being looked at. F6
 * moves focus to them. While a modal is open the toasts are shown inside it,
 * because everything outside a modal is inert; `::part()` styles apply there
 * too.
 *
 * `aria-label` names the region. The default is "Notifications".
 *
 * @element shadcn-toaster
 *
 * @fires {CustomEvent<ToastOpenChangeDetail>} toast-open-change - From a toast,
 * before a user closes it. Cancelable.
 *
 * @csspart viewport - The region the toasts are in.
 * @csspart toast - One toast.
 * @csspart content - The inside of a toast.
 * @csspart icon - The status icon.
 * @csspart title - The title.
 * @csspart description - The description.
 * @csspart action - The action button.
 * @csspart cancel - The cancel button.
 * @csspart close-button - The close button.
 *
 * @cssprop [--toast-width=24rem] - The widest a toast gets.
 * @cssprop [--toast-offset=1rem] - Distance from the edge of the window.
 * @cssprop [--toast-gap=0.75rem] - Space between the toasts of an open stack.
 */
@customElement('shadcn-toaster')
export class Toaster extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }

    :host([hidden]) {
      display: none;
    }

    .viewport {
      --_width: var(--toast-width, var(--sonner-width, 24rem));
      --_offset: var(--toast-offset, var(--sonner-offset, 1rem));
      position: fixed;
      inset: auto var(--_offset) var(--_offset);
      box-sizing: border-box;
      width: auto;
      max-width: var(--_width);
      height: auto;
      margin: 0 auto;
      border: 0;
      padding: 0;
      overflow: visible;
      background: transparent;
      color: var(--popover-foreground);
      font-family: var(--font-sans);
      outline: none;
      pointer-events: none;
    }

    .viewport[data-side='top'] {
      inset: var(--_offset) var(--_offset) auto;
    }

    @media (min-width: 640px) {
      .viewport {
        width: min(var(--_width), 100% - 2 * var(--_offset));
        max-width: none;
      }

      .viewport[data-align='right'] {
        left: auto;
        margin: 0;
      }

      .viewport[data-align='left'] {
        right: auto;
        margin: 0;
      }
    }

    .announcer {
      position: fixed;
      top: 0;
      left: 0;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label'];
  }

  private _manager: ToastFunction = toast;

  /** Where the toasts come from: `toast`, or one made with `createToastManager()`. */
  @property({ attribute: false })
  get manager(): ToastFunction {
    return this._manager;
  }

  set manager(value: ToastFunction) {
    const old = this._manager;
    if (value === old) return;
    const connected = this.isConnected && !this.primary;
    if (connected) this.store.detach(this);
    this._manager = value ?? toast;
    if (connected) this.store.attach(this);
    this.requestUpdate('manager', old);
  }

  /** Which edge of the window the toasts are at. */
  @property({ type: String, reflect: true }) position: ToastPosition = 'bottom-right';

  /** Milliseconds before a toast closes, unless it says itself. */
  @property({ type: Number }) timeout = 5000;

  /** How many toasts are shown at once. Older ones wait behind them. */
  @property({ type: Number }) limit = 3;

  /** Keeps the stack open. */
  @property({ type: Boolean, reflect: true }) expand = false;

  /** Colors toasts by their type. */
  @property({ type: Boolean, reflect: true, attribute: 'rich-colors' }) richColors = false;

  /** A close button on every toast that does not say otherwise. Turn off with `close-button="false"`. */
  @property({ attribute: 'close-button', converter: onByDefault }) closeButton = true;

  /** The name of the close buttons. */
  @property({ type: String, attribute: 'close-label' }) closeLabel = 'Close toast';

  /** @internal The name of the region when `aria-label` does not give one. */
  protected defaultLabel = 'Notifications';

  /**
   * @internal Set on the copy a toaster makes of itself inside a modal: the
   * toaster it shows the toasts of.
   */
  primary?: Toaster;

  @state() private hovering = false;
  @state() private focused = false;

  private proxy?: Toaster;
  private swipe?: Swipe;
  private readonly swipeEnds = new Map<number, SwipeEnd>();
  private readonly heights = new Map<number, number>();
  private readonly contents = new Map<number, Element>();
  private readonly endings = new Set<number>();
  private readonly announcing = new Set<string>();
  private readonly timeouts = new Set<ReturnType<typeof setTimeout>>();
  private newest = 0;
  private origin: Element | null = null;
  private leaving = false;
  private windowBlurred = false;
  private listening?: AbortController;
  private hoverWatch?: AbortController;
  private resizes?: ResizeObserver;
  private stop: (() => void)[] = [];

  private get config(): Toaster {
    return this.primary ?? this;
  }

  private get store(): ToastStore {
    return storeOf(this.config.manager);
  }

  /** @internal The time toasts get that do not say. */
  get defaultDuration(): number {
    return this.timeout;
  }

  /** Whether this element is the one that draws the toasts. */
  private get isShowing(): boolean {
    if (this.primary) return this.isConnected;
    return this.store.view === this && !this.proxy?.isConnected;
  }

  private get viewport(): HTMLElement | null {
    return this.renderRoot.querySelector('.viewport');
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name === 'aria-label') this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    watchUser();
    this.resizes = new ResizeObserver((entries) => entries.forEach((entry) => this.measure(entry.target)));
    if (this.primary) return this.requestUpdate();
    this.stop.push(watchLayers(() => queueMicrotask(() => this.place())));
    this.store.attach(this);
    this.requestUpdate();
    this.updateComplete.then(() => this.place()).catch(() => {});
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stop.forEach((each) => each());
    this.stop = [];
    this.resizes?.disconnect();
    this.listening?.abort();
    this.listening = undefined;
    this.hoverWatch?.abort();
    this.hoverWatch = undefined;
    this.timeouts.forEach(clearTimeout);
    this.timeouts.clear();
    this.announcing.clear();
    this.hovering = false;
    this.focused = false;
    this.swipe = undefined;
    this.proxy?.remove();
    this.proxy = undefined;
    if (!this.primary) this.store.detach(this);
  }

  /** @internal */
  storeChanged(): void {
    this.place();
    this.requestUpdate();
    this.proxy?.requestUpdate();
  }

  /** One function, so that a dialog is listened to once however often this runs. */
  private placeAgain = (): void => this.place();

  /**
   * A modal makes everything outside it inert, so while one is open a copy of
   * this toaster inside it shows the toasts. The copy is ours, so nothing of the
   * page's is moved, and it has the tag and attributes page styles look for.
   */
  private place(): void {
    if (this.primary) return;
    const active = this.isConnected && this.store.view === this && this.store.records.length > 0;
    let target: Element | null | undefined = active ? topModalElement() : undefined;
    if (active && !target) {
      // A native dialog of the page's own, which tells us only when it closes.
      target = nativeModal();
      target?.addEventListener('close', this.placeAgain, { once: true });
    }
    if (target && flatContains(target, this)) target = undefined;

    if (!target) {
      if (!this.proxy) return;
      this.proxy.remove();
      this.proxy = undefined;
      this.requestUpdate();
      return;
    }
    if (!this.proxy) {
      this.proxy = document.createElement(this.localName) as Toaster;
      this.proxy.primary = this;
      this.requestUpdate();
    }
    const { proxy } = this;
    for (const { name, value } of this.attributes) {
      if (name !== 'id' && name !== 'slot') proxy.setAttribute(name, value);
    }
    proxy.slot = 'shadcn-toaster';
    if (proxy.parentNode !== target) target.append(proxy);
  }

  private get records(): ToastRecord[] {
    return this.isShowing ? this.store.records : [];
  }

  private get expanded(): boolean {
    return this.config.expand || this.hovering || this.focused;
  }

  private renderToast(record: ToastRecord, index: number, offset: number, limited: boolean) {
    const { data } = record;
    const { config } = this;
    const side = config.position.startsWith('top') ? 'top' : 'bottom';
    const height = this.heights.get(record.key);
    const swipe = this.swipeEnds.get(record.key);
    const priority = data.priority ?? (data.type === 'error' ? 'high' : 'low');
    const close = data.closeButton ?? config.closeButton;
    const pixels = (value: number | undefined) => (value === undefined ? undefined : `${value}px`);

    return html`<shadcn-toast
      part="toast"
      data-key=${record.key}
      data-side=${side}
      .type=${data.type}
      .priority=${priority}
      .toastId=${data.id}
      .closer=${() => {
        if (!record.ending) config.manager.dismiss(data.id);
      }}
      ?data-rich=${config.richColors}
      ?data-expanded=${this.expanded}
      ?data-limited=${limited}
      ?data-starting=${!record.entered}
      ?data-ending=${record.ending}
      data-swipe=${swipe?.direction ?? nothing}
      ?inert=${limited}
      style=${inlineStyle({
        '--toast-index': `${index}`,
        '--toast-offset-y': pixels(offset),
        '--toast-height': pixels(height),
        '--toast-swipe-x': pixels(swipe?.x),
        '--toast-swipe-y': pixels(swipe?.y),
      })}
    >
      <shadcn-toast-content
        part="content"
        exportparts="icon"
        .type=${data.type}
        ?data-behind=${index > 0}
        ?data-expanded=${this.expanded}
      >
        ${data.title ? html`<shadcn-toast-title part="title">${data.title}</shadcn-toast-title>` : nothing}
        ${data.description
          ? html`<shadcn-toast-description part="description">${data.description}</shadcn-toast-description>`
          : nothing}
        ${data.content ? html`<slot name="toast-${record.key}"></slot>` : nothing}
        ${data.actionProps
          ? html`<shadcn-toast-action
              exportparts="button: action"
              @click=${(event: MouseEvent) => data.actionProps?.onClick?.(event)}
              >${data.actionProps.children}</shadcn-toast-action
            >`
          : nothing}
        ${data.action ? this.renderAction(record, data.action, 'action') : nothing}
        ${data.cancel ? this.renderAction(record, data.cancel, 'cancel') : nothing}
        ${close
          ? html`<shadcn-toast-close
              exportparts="button: close-button"
              .label=${config.closeLabel}
            ></shadcn-toast-close>`
          : nothing}
      </shadcn-toast-content>
    </shadcn-toast>`;
  }

  private renderAction(record: ToastRecord, action: ToastAction, kind: 'action' | 'cancel') {
    return html`<shadcn-toast-action
      exportparts="button: ${kind}"
      variant=${kind === 'action' ? 'outline' : 'ghost'}
      @click=${(event: MouseEvent) => {
        const element = (event.currentTarget as Element).closest<Toast>('shadcn-toast');
        action.onClick(event);
        if (!record.ending) element?.requestClose('action-press');
      }}
      >${action.label}</shadcn-toast-action
    >`;
  }

  override render() {
    const { config } = this;
    const records = this.records;
    const [side, align] = config.position.split('-');
    const limit = Math.max(1, config.limit);
    const front = records.find((record) => !record.ending);
    const frontHeight = front && this.heights.get(front.key);
    let shown = 0;
    let offset = 0;
    const placed = records.map((record, at) => {
      const limited = !record.ending && shown >= limit;
      const place = { record, index: record.ending ? at : shown, offset, limited };
      if (!record.ending) {
        shown += 1;
        offset += this.heights.get(record.key) ?? 0;
      }
      return place;
    });

    return html`<div
        part="viewport"
        class="viewport"
        popover="manual"
        role="region"
        aria-label=${this.getAttribute('aria-label') ?? config.defaultLabel}
        tabindex="-1"
        data-side=${side}
        data-align=${align}
        style=${inlineStyle({
          '--toast-frontmost-height': !this.expanded && frontHeight ? `${frontHeight}px` : undefined,
        })}
        @pointerenter=${this.onPointerEnter}
        @pointermove=${this.onPointerEnter}
        @pointerleave=${this.onPointerLeave}
        @pointerdown=${this.onPointerDown}
        @focusin=${this.onFocusIn}
        @focusout=${this.onFocusOut}
        @keydown=${this.onKeyDown}
        @touchmove=${this.onTouchMove}
      >
        ${repeat(
          placed,
          ({ record }) => record.key,
          ({ record, index, offset: at, limited }) => this.renderToast(record, index, at, limited),
        )}
      </div>
      <div class="announcer" role="status" aria-atomic="false"></div>
      <div class="announcer" role="alert" aria-atomic="false"></div>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('timeout') && changed.get('timeout') !== undefined && this.store.view === this) {
      this.store.restartTimers();
    }
    if (this.primary === undefined) this.proxy?.requestUpdate();
    const records = this.records;
    this.placeContent(records);
    this.listen(records.length > 0);
    const viewport = this.viewport;
    if (!viewport) return;
    if (!records.length) {
      this.hoverWatch?.abort();
      this.hovering = this.focused = false;
    }
    this.showViewport(viewport, records);
    this.handleEndings(records);
    this.watchToasts(records);
    this.announceNew(records);
    this.syncPause();
  }

  private showViewport(viewport: HTMLElement, records: ToastRecord[]): void {
    const newest = records[0]?.key ?? 0;
    const added = newest > this.newest;
    this.newest = Math.max(this.newest, newest);
    if (!viewport.isConnected) return;
    const open = viewport.matches(':popover-open');
    if (!records.length) {
      if (open) viewport.hidePopover();
    } else if (!open) {
      viewport.showPopover();
    } else if (added && topLayer() && !this.hovering && !this.focused) {
      // Something that opened since is on top of it in the top layer.
      viewport.hidePopover();
      viewport.showPopover();
    }
  }

  /** An element of the page's in a toast stays in the light DOM, where page styles reach it. */
  private placeContent(records: ToastRecord[]): void {
    const wanted = new Set<number>();
    for (const record of records) {
      const node = record.data.content;
      if (!node) continue;
      wanted.add(record.key);
      let element = this.contents.get(record.key);
      if (!element || (element !== node && element.firstChild !== node)) {
        element?.remove();
        if (node instanceof Element) element = node;
        else {
          element = document.createElement('span');
          element.append(node);
        }
        this.contents.set(record.key, element);
      }
      element.slot = `toast-${record.key}`;
      if (element.parentNode !== this) this.append(element);
    }
    for (const [key, element] of this.contents) {
      if (wanted.has(key)) continue;
      // Not if it has been taken somewhere else in the meantime.
      if (element.parentNode === this) element.remove();
      this.contents.delete(key);
    }
  }

  private get toasts(): Toast[] {
    return [...(this.viewport?.querySelectorAll<Toast>('shadcn-toast') ?? [])];
  }

  private toastOf(record: ToastRecord): Toast | undefined {
    return this.toasts.find((element) => element.dataset.key === String(record.key));
  }

  private handleEndings(records: ToastRecord[]): void {
    const ending = records.filter((record) => record.ending && !this.endings.has(record.key));
    if (!ending.length) return;
    this.moveFocusOn();
    for (const record of ending) {
      this.endings.add(record.key);
      const element = this.toastOf(record);
      const done = () => {
        this.endings.delete(record.key);
        this.heights.delete(record.key);
        this.swipeEnds.delete(record.key);
        this.store.remove(record);
      };
      if (element) void element.updateComplete.then(() => exitAnimation(element)).then(done);
      else queueMicrotask(done);
    }
  }

  /** Where focus goes when the toast that has it closes. */
  private moveFocusOn(): void {
    const viewport = this.viewport;
    const active = deepActiveElement();
    if (!viewport || !active || !flatContains(viewport, active)) return;
    const toasts = this.toasts;
    const alive = (element: Toast) => !element.hasAttribute('data-ending') && !element.inert;
    const at = toasts.findIndex((element) => flatContains(element, active));
    const current = toasts[at];
    if (current && !current.hasAttribute('data-ending')) return;
    if (!current && toasts.some(alive)) return;
    if (current && usingKeyboard) {
      const next = toasts.slice(at + 1).find(alive) ?? toasts.slice(0, at).reverse().find(alive);
      if (next) return next.focus();
    }
    this.restoreFocus();
  }

  private restoreFocus(): boolean {
    const target = this.origin as HTMLElement | null;
    this.origin = null;
    if (target?.isConnected && target !== document.body) {
      target.focus({ preventScroll: true });
      if (flatContains(target, deepActiveElement())) return true;
    }
    const active = deepActiveElement() as HTMLElement | null;
    if (active && this.viewport && flatContains(this.viewport, active)) active.blur();
    return target === document.body;
  }

  private watchToasts(records: ToastRecord[]): void {
    for (const element of this.toasts) {
      const content = element.querySelector('shadcn-toast-content');
      void content?.updateComplete.then(() => {
        const box = content.renderRoot.querySelector('.box');
        if (box) this.resizes?.observe(box);
      });
    }
    const entering = records.filter((record) => !record.entered);
    if (!entering.length) return;
    // Two frames: the first has to paint where it comes from.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        entering.forEach((record) => (record.entered = true));
        this.requestUpdate();
      }),
    );
  }

  private measure(box: Element): void {
    const content = (box.getRootNode() as ShadowRoot).host;
    const element = content?.parentElement;
    const height = (box as HTMLElement).offsetHeight;
    // Nothing has a height while it is not shown.
    if (!element || !height) return;
    const key = Number(element.dataset.key);
    // A border a page style gave the card is part of it.
    const total = height + element.offsetHeight - element.clientHeight;
    if (this.heights.get(key) === total) return;
    this.heights.set(key, total);
    this.requestUpdate();
  }

  private announceNew(records: ToastRecord[]): void {
    // Oldest first, as they happened.
    for (const record of [...records].reverse()) {
      if (record.ending) continue;
      const { title, description, content, priority, type } = record.data;
      const text = [title, description, content?.textContent]
        .map((each) => each?.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(' ');
      const key = `${record.key}:${text}`;
      if (!text || text === record.announced || this.announcing.has(key)) continue;
      this.announcing.add(key);
      const urgent = (priority ?? (type === 'error' ? 'high' : 'low')) === 'high';
      this.later(announcementDelay, () => {
        this.announcing.delete(key);
        const region = this.renderRoot.querySelector(urgent ? '[role="alert"]' : '[role="status"]');
        if (record.ending || !region || !this.isShowing) return;
        record.announced = text;
        const message = document.createElement('div');
        message.textContent = text;
        region.append(message);
        this.later(announcementTime, () => message.remove());
      });
    }
  }

  private later(time: number, run: () => void): void {
    const timeout = setTimeout(() => {
      this.timeouts.delete(timeout);
      run();
    }, time);
    this.timeouts.add(timeout);
  }

  private syncPause(): void {
    if (!this.isShowing) return;
    this.store.setPaused(
      this.hovering || this.focused || this.swipe?.dragging === true || this.windowBlurred || document.visibilityState === 'hidden',
    );
  }

  private listen(on: boolean): void {
    if (on === (this.listening !== undefined)) return;
    this.listening?.abort();
    this.listening = undefined;
    this.windowBlurred = false;
    if (!on) return;
    this.listening = new AbortController();
    const { signal } = this.listening;
    const viewport = this.viewport!;
    const release = keepLayersOpenFor(viewport);
    signal.addEventListener('abort', release);

    window.addEventListener('keydown', (event) => this.onHotkey(event), { signal });
    document.addEventListener('visibilitychange', () => this.syncPause(), { signal });
    window.addEventListener(
      'blur',
      (event) => {
        if (event.target !== window) return;
        this.windowBlurred = true;
        this.syncPause();
      },
      { capture: true, signal },
    );
    window.addEventListener(
      'focus',
      (event) => {
        if (event.target !== window) return;
        this.windowBlurred = false;
        this.syncPause();
      },
      { capture: true, signal },
    );
    // A finger has no hover to end: a touch elsewhere ends it.
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType !== 'touch' || event.composedPath().includes(viewport)) return;
        this.setHovering(false);
      },
      { capture: true, signal },
    );
  }

  /** @internal Whether a press is one of the keys that move focus to the toasts. */
  protected isHotkey(event: KeyboardEvent): boolean {
    return event.key === 'F6';
  }

  private onHotkey(event: KeyboardEvent): void {
    if (event.defaultPrevented || !this.config.isHotkey(event)) return;
    const viewport = this.viewport;
    if (!viewport) return;
    event.preventDefault();
    const active = deepActiveElement();
    viewport.focus({ preventScroll: true });
    // After the move: its event names only the outermost element, if `active` is in a shadow root.
    if (active && !flatContains(viewport, active)) this.origin = active;
    this.focused = true;
  }

  private onKeyDown(event: KeyboardEvent): void {
    const viewport = this.viewport!;
    if (event.defaultPrevented) return;
    if (event.key === 'F6') {
      // Not for the page's listeners, which would bring focus back here.
      event.stopPropagation();
      if (this.origin && this.restoreFocus()) event.preventDefault();
      return;
    }
    if (event.key !== 'Tab' || !this.origin) return;
    const stops = tabbableElements(viewport);
    const active = deepActiveElement();
    const leaving = event.shiftKey ? active === viewport || active === stops[0] : active === stops[stops.length - 1];
    if (leaving && this.restoreFocus()) event.preventDefault();
  }

  private onFocusIn(event: FocusEvent): void {
    const viewport = this.viewport!;
    const from = event.relatedTarget && left?.deref();
    if (from && !flatContains(viewport, from)) this.origin = from;
    if (usingKeyboard) this.focused = true;
  }

  private onFocusOut(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    if (to && flatContains(this.viewport!, to)) return;
    this.focused = false;
  }

  private onPointerEnter(): void {
    this.leaving = false;
    this.setHovering(true);
  }

  private onPointerLeave(event: PointerEvent): void {
    if (event.pointerType !== 'touch') this.setHovering(false);
  }

  private setHovering(hovering: boolean): void {
    // While a toast is leaving, the others move under a resting pointer: wait.
    if (!hovering && this.store.records.some((record) => record.ending)) {
      this.leaving = true;
      return;
    }
    this.leaving = false;
    if (hovering === this.hovering) return;
    this.hovering = hovering;
    this.hoverWatch?.abort();
    this.hoverWatch = undefined;
    if (!hovering) return;
    // A toast that goes from under the pointer takes its `pointerleave` with it.
    this.hoverWatch = new AbortController();
    document.addEventListener(
      'pointerover',
      (event) => {
        if (event.pointerType !== 'touch' && !event.composedPath().includes(this.viewport!)) this.setHovering(false);
      },
      { capture: true, signal: this.hoverWatch.signal },
    );
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (this.leaving && !this.store.records.some((record) => record.ending)) {
      this.leaving = false;
      this.setHovering(false);
    }
  }

  private onPointerDown(event: PointerEvent): void {
    const viewport = this.viewport!;
    const active = deepActiveElement();
    if (active && !flatContains(viewport, active)) this.origin = active;
    if (event.pointerType === 'touch') this.setHovering(true);
    if (event.button !== 0 || this.swipe) return;
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(viewport));
    const element = inside.find((node): node is Toast => node instanceof Element && node.localName === 'shadcn-toast');
    if (!element || inside.some((node) => node instanceof Element && node.matches(swipeIgnored))) return;
    const record = this.records.find((each) => String(each.key) === element.dataset.key);
    if (!record || record.ending) return;
    const transform = getComputedStyle(element).transform;
    this.swipe = {
      pointerId: event.pointerId,
      record,
      element,
      x: event.clientX,
      y: event.clientY,
      base: new DOMMatrix(transform === 'none' ? undefined : transform),
      offset: { x: 0, y: 0 },
      dragging: false,
      furthest: 0,
      returned: false,
    };
    const controller = new AbortController();
    const { signal } = controller;
    const end = (ended: PointerEvent) => {
      if (ended.pointerId !== event.pointerId) return;
      controller.abort();
      void this.endSwipe(ended.type === 'pointercancel');
    };
    window.addEventListener('pointermove', (move) => this.onSwipeMove(move), { signal });
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
  }

  /**
   * Keeps a swipe from scrolling the page. `touch-action` alone does not: Chrome
   * ignores it for text that reaches the card through slots.
   */
  private readonly onTouchMove = {
    handleEvent: (event: TouchEvent) => {
      if (this.swipe) event.preventDefault();
    },
    passive: false,
  };

  /** The ways a toast can be swiped off: towards the edges it is near. */
  private get swipeDirections(): SwipeDirection[] {
    const [side, align] = this.config.position.split('-');
    const across: SwipeDirection[] = align === 'center' ? ['left', 'right'] : [align as SwipeDirection];
    return [side === 'top' ? 'up' : 'down', ...across];
  }

  private onSwipeMove(event: PointerEvent): void {
    const swipe = this.swipe;
    if (!swipe || event.pointerId !== swipe.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.dragging) {
      // Less than this is a press, which keeps its click.
      if (Math.hypot(dx, dy) < 4) return;
      swipe.dragging = true;
      swipe.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      swipe.element.setPointerCapture?.(event.pointerId);
      swipe.element.style.transition = 'none';
      this.syncPause();
    }
    event.preventDefault();
    const directions = this.swipeDirections;
    // The wrong way gives a little and no more.
    const damped = (delta: number, less: SwipeDirection, more: SwipeDirection) =>
      (delta < 0 && !directions.includes(less)) || (delta > 0 && !directions.includes(more))
        ? Math.sign(delta) * Math.sqrt(Math.abs(delta))
        : delta;
    swipe.offset = {
      x: swipe.axis === 'x' ? damped(dx, 'left', 'right') : 0,
      y: swipe.axis === 'y' ? damped(dy, 'up', 'down') : 0,
    };
    const travelled = Math.max(...directions.map((direction) => this.displacement(direction, swipe.offset)));
    if (travelled > swipe.furthest) swipe.furthest = travelled;
    if (swipe.furthest - travelled >= swipeReturn) swipe.returned = true;
    else if (travelled >= swipe.furthest) swipe.returned = false;
    const { base, offset } = swipe;
    swipe.element.style.transform = `translate(${base.m41 + offset.x}px, ${base.m42 + offset.y}px) scale(${base.a})`;
  }

  private displacement(direction: SwipeDirection, { x, y }: { x: number; y: number }): number {
    return { left: -x, right: x, up: -y, down: y }[direction];
  }

  private async endSwipe(cancelled: boolean): Promise<void> {
    const swipe = this.swipe;
    this.swipe = undefined;
    if (!swipe?.dragging) return;
    const direction =
      cancelled || swipe.returned
        ? undefined
        : this.swipeDirections.find((each) => this.displacement(each, swipe.offset) > swipeThreshold);
    if (direction) this.swipeEnds.set(swipe.record.key, { direction, ...swipe.offset });
    if (direction && !swipe.element.requestClose('swipe')) this.swipeEnds.delete(swipe.record.key);
    this.requestUpdate();
    await this.updateComplete;
    swipe.element.style.transition = '';
    swipe.element.style.transform = '';
    this.syncPause();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-toaster': Toaster;
  }
}
