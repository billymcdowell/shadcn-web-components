import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { isRtl } from '../_internal/direction.js';
import { mirrorAttribute } from '../_internal/naming.js';
import { fit, floor, isCollapsed, move, toPercent, total, type Limits } from './layout.js';

export type ResizableOrientation = 'horizontal' | 'vertical';

/** A number is a percentage. Text can end in `%`, `px` or `rem`. */
export type ResizableSize = number | string;

export interface ResizableChangeDetail {
  /** The panels' sizes as percentages, in order. */
  sizes: number[];
}

const storagePrefix = 'shadcn-resizable:';

let panelIds = 0;

const rounded = (size: number) => Math.round(size * 1000) / 1000;

const same = (a: number[], b: number[]) => a.length === b.length && a.every((size, i) => Math.abs(size - b[i]) < 0.001);

/** Reads a size attribute. A bare number stays a number, as it was before sizes took units. */
const sizeConverter = (usual: number) => (value: string | null): ResizableSize => {
  if (value === null) return usual;
  return /^\s*\d*\.?\d+\s*$/.test(value) ? Number(value) : value;
};

const hostStyles = css`
  :host([hidden]) {
    display: none;
  }
`;

/**
 * Panels side by side, or one above another, with handles between them that a
 * user drags to share out the room. Put `shadcn-resizable-panel` and
 * `shadcn-resizable-handle` elements straight into it, in turn. It fills its
 * container; a vertical one needs a height from the page.
 *
 * Sizes are percentages of the room the panels share, and stay the same share
 * as the group is resized.
 *
 * A script changing the layout fires nothing. While a user resizes,
 * `resizable-value-change` fires before each change, and `preventDefault()`
 * refuses it; `resizable-commit` fires when they let go. The events bubble, so
 * check `event.target` when groups are nested.
 *
 * The element has `data-orientation`.
 *
 * @element shadcn-resizable-panel-group
 *
 * @slot - Panels with handles between them.
 *
 * @fires {CustomEvent<ResizableChangeDetail>} resizable-value-change - Before a
 * user changes the layout. Cancelable. Detail `{ sizes }`, the new sizes.
 * @fires {CustomEvent<ResizableChangeDetail>} resizable-commit - When a user has
 * finished resizing. Detail `{ sizes }`.
 * @fires {CustomEvent<ResizableChangeDetail>} resizable-change - Deprecated: use
 * `resizable-value-change`. After a user's change.
 *
 * @cssprop --resizable-handle-color - Color of the handles' lines.
 * @cssprop --resizable-handle-size - Thickness of the handles' lines.
 */
@customElement('shadcn-resizable-panel-group')
export class ResizablePanelGroup extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
      }

      :host([orientation='vertical']) {
        flex-direction: column;
      }
    `,
  ];

  /** Which way the panels are arranged. */
  @property({ type: String, reflect: true }) orientation: ResizableOrientation = 'horizontal';

  /** Stops a user from resizing with any handle. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /**
   * Turns on remembering the layout: it is kept in `localStorage` under this
   * name and restored the next time.
   */
  @property({ type: String, attribute: 'auto-save-id' }) autoSaveId?: string;

  private childObserver?: MutationObserver;
  private sizeObserver?: ResizeObserver;
  /** A default in pixels could not be worked out for lack of a size. */
  private unsized = false;

  private get panels(): ResizablePanel[] {
    return [...this.children].filter((child) => child instanceof ResizablePanel);
  }

  private get handles(): ResizableHandle[] {
    return [...this.children].filter((child) => child instanceof ResizableHandle);
  }

  /** The panel a handle sits behind. -1 where there is none on one side. */
  private boundary(handle: ResizableHandle): number {
    const children = [...this.children];
    const before = children.slice(0, children.indexOf(handle)).filter((child) => child instanceof ResizablePanel).length;
    return before < this.panels.length ? before - 1 : -1;
  }

  /** The room the panels share, in pixels. */
  private get room(): number {
    const across = this.orientation !== 'vertical';
    const own = across ? this.clientWidth : this.clientHeight;
    const taken = this.handles.reduce((sum, handle) => sum + (across ? handle.offsetWidth : handle.offsetHeight), 0);
    return Math.max(0, own - taken);
  }

  private percent(size: ResizableSize | undefined, room = this.room): number | undefined {
    return toPercent(size, room, parseFloat(getComputedStyle(document.documentElement).fontSize));
  }

  private limits(room = this.room): Limits[] {
    return this.panels.map((panel) => {
      const min = Math.min(100, this.percent(panel.minSize, room) ?? 0);
      const max = Math.max(min, Math.min(100, this.percent(panel.maxSize, room) ?? 100));
      const collapsed = panel.collapsible ? Math.min(min, this.percent(panel.collapsedSize, room) ?? 0) : undefined;
      return { min, max, collapsed };
    });
  }

  /** The layout the panels ask for, before limits. */
  private defaults(room = this.room): number[] {
    const asked = this.panels.map((panel) => {
      const size = this.percent(panel.defaultSize, room);
      // 0 means "share what is left", except to a panel that can be closed.
      const closed = panel.collapsible && panel.hasAttribute('default-size');
      return size || closed ? size : undefined;
    });
    const left = Math.max(0, 100 - total(asked.map((size) => size ?? 0)));
    const open = asked.filter((size) => size === undefined).length;
    const sizes = asked.map((size) => size ?? left / open);
    const sum = total(sizes);
    return sum > 0 ? sizes.map((size) => (size / sum) * 100) : sizes.map(() => 100 / sizes.length);
  }

  private stored(): number[] | undefined {
    if (!this.autoSaveId) return undefined;
    try {
      const sizes: unknown = JSON.parse(localStorage.getItem(storagePrefix + this.autoSaveId) ?? 'null');
      const usable = Array.isArray(sizes) && sizes.every((size) => Number.isFinite(size) && size >= 0);
      return usable && sizes.length === this.panels.length && total(sizes) > 0 ? sizes : undefined;
    } catch {
      return undefined;
    }
  }

  private save(): void {
    if (!this.autoSaveId) return;
    try {
      localStorage.setItem(storagePrefix + this.autoSaveId, JSON.stringify(this.getLayout()));
    } catch {
      // Storage can be full or refused. The layout still works, unremembered.
    }
  }

  /** Gives a size to every panel that has none yet. */
  private assign(): void {
    const panels = this.panels;
    const fresh = panels.filter((panel) => panel.wanted === undefined);
    if (fresh.length === panels.length) {
      const room = this.room;
      this.unsized = !room && panels.some((panel) => /(px|rem)\s*$/.test(String(panel.defaultSize)));
      const sizes = this.stored() ?? this.defaults(room);
      panels.forEach((panel, index) => (panel.wanted = sizes[index]));
      return;
    }
    // Panels that stay keep their shares of what the new ones leave.
    for (const panel of fresh) panel.wanted = this.percent(panel.defaultSize) || 100 / panels.length;
    const kept = panels.filter((panel) => !fresh.includes(panel));
    const had = total(kept.map((panel) => panel.wanted!));
    const left = Math.max(0, 100 - total(fresh.map((panel) => panel.wanted!)));
    if (had > 0) for (const panel of kept) panel.wanted = (panel.wanted! / had) * left;
  }

  /** @internal Lays the panels out again. */
  sync(): void {
    const panels = this.panels;
    if (!panels.length) return;
    if (panels.some((panel) => panel.wanted === undefined) || Math.abs(total(panels.map((p) => p.wanted!)) - 100) > 0.01) {
      this.assign();
    }
    this.show(fit(panels.map((panel) => panel.wanted!), this.limits()));
  }

  private show(sizes: number[]): void {
    const limits = this.limits();
    this.panels.forEach((panel, index) => panel.show(rounded(sizes[index]), isCollapsed(sizes[index], limits[index])));
    this.updateHandles(limits);
  }

  private updateHandles(limits = this.limits()): void {
    const panels = this.panels;
    const sizes = this.getLayout();
    for (const handle of this.handles) {
      const index = this.boundary(handle);
      handle.orientation = this.orientation === 'vertical' ? 'horizontal' : 'vertical';
      handle.groupDisabled = this.disabled || index < 0;
      if (index < 0) {
        handle.values = undefined;
        continue;
      }
      const spare = total(sizes.slice(index + 1).map((size, i) => size - floor(limits[index + 1 + i])));
      const lowest = floor(limits[index]);
      const highest = Math.max(sizes[index], Math.min(limits[index].max, sizes[index] + spare));
      handle.values = { min: lowest, max: highest, now: sizes[index], controls: panels[index] };
    }
  }

  /** The current sizes of the panels, as percentages. */
  getLayout(): number[] {
    return this.panels.map((panel) => panel.size);
  }

  /** Sizes the panels. The numbers are shares, brought to a total of 100 and within each panel's limits. */
  setLayout(sizes: number[]): void {
    const panels = this.panels;
    if (sizes.length !== panels.length || sizes.some((size) => !Number.isFinite(size) || size < 0)) {
      throw new TypeError(`Expected ${panels.length} finite, non-negative panel sizes.`);
    }
    const sum = total(sizes);
    if (sum <= 0) throw new TypeError('Panel sizes must have a positive total.');
    this.unsized = false;
    panels.forEach((panel, index) => (panel.wanted = (sizes[index] / sum) * 100));
    this.sync();
    this.save();
  }

  /** @internal A script sizes one panel; its neighbours make room. */
  resizePanel(panel: ResizablePanel, size: ResizableSize): void {
    this.sync();
    const panels = this.panels;
    const index = panels.indexOf(panel);
    const target = this.percent(size);
    if (index < 0 || target === undefined || panels.length < 2) return;
    const layout = this.getLayout();
    const last = index === panels.length - 1;
    const delta = last ? layout[index] - target : target - layout[index];
    this.keep(move(layout, last ? index - 1 : index, delta, this.limits()));
    this.save();
  }

  private keep(sizes: number[]): void {
    this.panels.forEach((panel, index) => (panel.wanted = sizes[index]));
    this.show(sizes);
  }

  /** A change a user asked for. Returns whether the layout changed. */
  private request(sizes: number[]): boolean {
    if (same(sizes.map(rounded), this.getLayout())) return false;
    const init = { bubbles: true, composed: true, detail: { sizes: sizes.map(rounded) } };
    const event = new CustomEvent<ResizableChangeDetail>('resizable-value-change', { ...init, cancelable: true });
    if (!this.dispatchEvent(event)) return false;
    this.keep(sizes);
    this.dispatchEvent(new CustomEvent<ResizableChangeDetail>('resizable-change', init));
    return true;
  }

  private commit(): void {
    this.save();
    this.dispatchEvent(
      new CustomEvent<ResizableChangeDetail>('resizable-commit', {
        bubbles: true,
        composed: true,
        detail: { sizes: this.getLayout() },
      }),
    );
  }

  /** @internal A drag begins. Returns how to follow and end it. */
  drag(handle: ResizableHandle): { to: (pixels: number) => void; end: () => void } | undefined {
    const index = this.boundary(handle);
    const room = this.room;
    if (this.disabled || index < 0 || !room) return undefined;
    const start = this.getLayout();
    const limits = this.limits(room);
    const sign = this.orientation !== 'vertical' && isRtl(this) ? -1 : 1;
    return {
      to: (pixels) => void this.request(move(start, index, (sign * pixels * 100) / room, limits)),
      end: () => {
        if (!same(start, this.getLayout())) this.commit();
      },
    };
  }

  /** @internal A key on a handle. Returns whether it was one of the handle's keys. */
  key(handle: ResizableHandle, event: KeyboardEvent): boolean {
    const index = this.boundary(handle);
    if (this.disabled || index < 0) return false;
    const layout = this.getLayout();
    const limits = this.limits();
    const panels = this.panels;

    if (event.key === 'Enter') {
      const panel = [index, index + 1].find((i) => panels[i].collapsible);
      if (panel === undefined) return false;
      const target = isCollapsed(layout[panel], limits[panel])
        ? this.openSize(panels[panel], limits[panel])
        : limits[panel].collapsed!;
      const delta = panel === index ? target - layout[panel] : layout[panel] - target;
      if (this.request(move(layout, index, delta, limits))) this.commit();
      return true;
    }

    const across = this.orientation !== 'vertical';
    let [forward, back] = across ? ['ArrowRight', 'ArrowLeft'] : ['ArrowDown', 'ArrowUp'];
    if (across && isRtl(this)) [forward, back] = [back, forward];

    let delta: number;
    if (event.key === forward || event.key === back) {
      const sign = event.key === forward ? 1 : -1;
      delta = sign * (event.shiftKey ? 10 : 1);
      // A step is too small to carry a panel over the gap between closed and smallest.
      const [grows, shrinks] = sign > 0 ? [index, index + 1] : [index + 1, index];
      if (isCollapsed(layout[grows], limits[grows])) {
        delta = sign * Math.max(Math.abs(delta), limits[grows].min - layout[grows]);
      } else if (limits[shrinks].collapsed !== undefined && layout[shrinks] <= limits[shrinks].min + 0.001) {
        delta = sign * Math.max(Math.abs(delta), layout[shrinks] - limits[shrinks].collapsed);
      }
    } else if (event.key === 'Home') {
      delta = floor(limits[index]) - layout[index];
    } else if (event.key === 'End') {
      delta = limits[index].max - layout[index];
    } else {
      return false;
    }
    if (this.request(move(layout, index, delta, limits))) this.commit();
    return true;
  }

  /** @internal Back to the sizes the panels ask for, at one handle. */
  reset(handle: ResizableHandle): void {
    const index = this.boundary(handle);
    if (this.disabled || index < 0) return;
    const layout = this.getLayout();
    const limits = this.limits();
    const usual = fit(this.defaults(), limits);
    const delta = total(usual.slice(0, index + 1)) - total(layout.slice(0, index + 1));
    if (this.request(move(layout, index, delta, limits))) this.commit();
  }

  /** @internal The size a closed panel opens to. */
  openSize(panel: ResizablePanel, limits = this.limits()[this.panels.indexOf(panel)]): number {
    return Math.max(limits.min, panel.lastOpen ?? this.percent(panel.defaultSize) ?? limits.min);
  }

  private resized = (): void => {
    if (this.unsized && this.room) {
      for (const panel of this.panels) panel.wanted = undefined;
    }
    this.sync();
  };

  override connectedCallback(): void {
    super.connectedCallback();
    this.childObserver = new MutationObserver(() => this.requestUpdate());
    this.childObserver.observe(this, { childList: true });
    this.sizeObserver = new ResizeObserver(this.resized);
    this.sizeObserver.observe(this);
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.childObserver?.disconnect();
    this.sizeObserver?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.orientation = this.orientation;
    this.sync();
  }

  override render() {
    return html`<slot @slotchange=${() => this.requestUpdate()}></slot>`;
  }
}

/**
 * One panel of a resizable group. Sizes are percentages of the room the panels
 * share, or text ending in `%`, `px` or `rem`.
 *
 * The element has `data-collapsed` while closed.
 *
 * @element shadcn-resizable-panel
 *
 * @slot - The content.
 *
 * @csspart panel - The box around the content, which scrolls.
 */
@customElement('shadcn-resizable-panel')
export class ResizablePanel extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: block;
        flex: var(--resizable-panel-size, 1) 1 0;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
      }

      .panel {
        width: 100%;
        height: 100%;
        overflow: auto;
      }
    `,
  ];

  /** The size at first, and after a double click on the handle. Left out, it takes a share of what is left. */
  @property({ attribute: 'default-size', converter: sizeConverter(0) }) defaultSize: ResizableSize = 0;

  /** The smallest it can be made. */
  @property({ attribute: 'min-size', converter: sizeConverter(10) }) minSize: ResizableSize = 10;

  /** The largest it can be made. */
  @property({ attribute: 'max-size', converter: sizeConverter(100) }) maxSize: ResizableSize = 100;

  /** Whether dragging well past `min-size` closes it. */
  @property({ type: Boolean, reflect: true }) collapsible = false;

  /** Its size while closed. */
  @property({ attribute: 'collapsed-size', converter: sizeConverter(0) }) collapsedSize: ResizableSize = 0;

  /** @internal The share asked for, before limits. */
  wanted?: number;

  /** @internal The size to open to. */
  lastOpen?: number;

  private _size = 0;
  private _collapsed = false;

  private get group(): ResizablePanelGroup | undefined {
    return this.parentElement instanceof ResizablePanelGroup ? this.parentElement : undefined;
  }

  /** The current size as a percentage. Setting it resizes the neighbours to suit. */
  get size(): number {
    return this._size;
  }

  set size(value: number) {
    if (this.group && this.wanted !== undefined) this.group.resizePanel(this, value);
    else this.show(Number.isFinite(value) ? Math.max(0, value) : 0, false);
  }

  /** Whether it is closed. */
  get collapsed(): boolean {
    return this._collapsed;
  }

  /** Sizes it: a percentage, or text ending in `%`, `px` or `rem`. */
  resize(size: ResizableSize): void {
    this.group?.resizePanel(this, size);
  }

  /** Closes it, if it is `collapsible`. */
  collapse(): void {
    if (this.collapsible) this.group?.resizePanel(this, this.collapsedSize);
  }

  /** Opens it to the size it had. */
  expand(): void {
    const group = this.group;
    if (group && this.collapsed) group.resizePanel(this, group.openSize(this));
  }

  /** @internal */
  show(size: number, collapsed: boolean): void {
    this._size = size;
    this._collapsed = collapsed;
    if (!collapsed && size > 0) this.lastOpen = size;
    this.style.setProperty('--resizable-panel-size', String(size));
    this.toggleAttribute('data-collapsed', collapsed);
    // Closed to nothing, what is inside must not be reached.
    const panel = this.renderRoot?.querySelector<HTMLElement>('.panel');
    if (panel) panel.inert = size === 0;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.group?.sync();
  }

  override render() {
    return html`<div part="panel" class="panel"><slot></slot></div>`;
  }
}

interface HandleValues {
  min: number;
  max: number;
  now: number;
  controls: ResizablePanel;
}

/**
 * The line between two panels. Drag it, or use the keys: the arrows along the
 * group move it by 1%, with Shift by 10%; Home and End take the panel before it
 * to its smallest and largest; Enter closes or opens a `collapsible` panel. A
 * double click goes back to the default sizes.
 *
 * It is a focusable `separator` whose value is the size of the panel before it,
 * named "Resize panels"; say otherwise with `aria-label`, `aria-labelledby` or
 * `label`.
 *
 * The element has `data-orientation`, and `data-separator`: `inactive`, `active`
 * or `disabled`.
 *
 * @element shadcn-resizable-handle
 *
 * @csspart handle - The box inside the line.
 * @csspart grip - The grip shown by `with-handle`.
 *
 * @cssprop --resizable-handle-color - Color of the line.
 * @cssprop --resizable-handle-size - Thickness of the line.
 */
@customElement('shadcn-resizable-handle')
export class ResizableHandle extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        position: relative;
        z-index: 1;
        display: flex;
        flex: 0 0 var(--resizable-handle-size, 1px);
        /* The grip is wider than the line and must not widen it. */
        min-width: 0;
        min-height: 0;
        align-items: center;
        justify-content: center;
        background: var(--resizable-handle-color, var(--border));
        outline: none;
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
      }

      :host([orientation='vertical']) {
        cursor: col-resize;
      }

      :host([orientation='horizontal']) {
        cursor: row-resize;
      }

      /* The part that is easy to hit, wider than the line. */
      :host::after {
        content: '';
        position: absolute;
      }

      :host([orientation='vertical'])::after {
        inset-block: 0;
        inset-inline: -0.25rem;
      }

      :host([orientation='horizontal'])::after {
        inset-block: -0.25rem;
        inset-inline: 0;
      }

      @media (pointer: coarse) {
        :host([orientation='vertical'])::after {
          inset-inline: -0.75rem;
        }

        :host([orientation='horizontal'])::after {
          inset-block: -0.75rem;
        }
      }

      :host(:focus-visible) {
        /* Forced colours drop box shadows but paint this outline. */
        outline: 2px solid transparent;
        box-shadow: 0 0 0 1px var(--ring);
      }

      :host([data-separator='disabled']) {
        cursor: default;
      }

      .grip {
        display: none;
        flex-shrink: 0;
        width: 0.25rem;
        height: 1.5rem;
        border-radius: var(--radius-lg);
        background: var(--resizable-handle-color, var(--border));
      }

      :host([with-handle]) .grip {
        display: block;
      }

      :host([orientation='horizontal']) .grip {
        width: 1.5rem;
        height: 0.25rem;
      }

      /* Forced colours drop the background, and the line with it. */
      @media (forced-colors: active) {
        :host,
        .grip {
          background: CanvasText;
        }
      }
    `,
  ];

  /** Shows a grip on the line. */
  @property({ type: Boolean, reflect: true, attribute: 'with-handle' }) withHandle = false;

  /** Stops a user from resizing with this handle. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The name, when there is no `aria-label`. */
  @property({ type: String }) label = 'Resize panels';

  /** Set by the group: which way the line runs. */
  @property({ type: String, reflect: true }) orientation: 'horizontal' | 'vertical' = 'vertical';

  /** Set while it is dragged. */
  @property({ type: Boolean, reflect: true }) active = false;

  /** @internal */
  @property({ attribute: false }) groupDisabled = false;

  /** @internal */
  @property({ attribute: false }) values?: HandleValues;

  private dragging?: { pointer: number; origin: number; to: (pixels: number) => void; end: () => void };
  private ownName?: string;

  constructor() {
    super();
    this.addEventListener('pointerdown', this.handlePointerDown);
    this.addEventListener('pointermove', this.handlePointerMove);
    this.addEventListener('pointerup', this.stopDragging);
    this.addEventListener('pointercancel', this.stopDragging);
    this.addEventListener('lostpointercapture', this.stopDragging);
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('dblclick', () => this.group?.reset(this));
  }

  private get group(): ResizablePanelGroup | undefined {
    return this.parentElement instanceof ResizablePanelGroup ? this.parentElement : undefined;
  }

  private get inactive(): boolean {
    return this.disabled || this.groupDisabled;
  }

  private position(event: PointerEvent): number {
    return this.orientation === 'vertical' ? event.clientX : event.clientY;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (this.inactive || event.button !== 0 || this.dragging) return;
    const drag = this.group?.drag(this);
    if (!drag) return;
    // No text selection while dragging.
    event.preventDefault();
    this.focus({ preventScroll: true });
    this.setPointerCapture(event.pointerId);
    this.dragging = { pointer: event.pointerId, origin: this.position(event), ...drag };
    this.active = true;
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.dragging?.pointer !== event.pointerId) return;
    this.dragging.to(this.position(event) - this.dragging.origin);
  };

  private stopDragging = (event: PointerEvent): void => {
    if (this.dragging?.pointer !== event.pointerId) return;
    const { end } = this.dragging;
    this.dragging = undefined;
    this.active = false;
    end();
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (this.inactive || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.group?.key(this, event)) event.preventDefault();
  };

  private nameIt(): void {
    // A name the page wrote is left alone.
    const current = this.getAttribute('aria-label');
    if (this.hasAttribute('aria-labelledby') || (current !== null && current !== this.ownName)) return;
    this.ownName = this.label;
    this.setAttribute('aria-label', this.label);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.nameIt();
    this.setAttribute('role', 'separator');
    this.setAttribute('aria-orientation', this.orientation);
    this.tabIndex = this.inactive ? -1 : 0;
    this.dataset.orientation = this.orientation;
    this.dataset.separator = this.inactive ? 'disabled' : this.active ? 'active' : 'inactive';
    mirrorAttribute(this, 'aria-disabled', this.inactive ? 'true' : null);

    const { values } = this;
    mirrorAttribute(this, 'aria-valuemin', values ? String(Math.round(values.min)) : null);
    mirrorAttribute(this, 'aria-valuemax', values ? String(Math.round(values.max)) : null);
    mirrorAttribute(this, 'aria-valuenow', values ? String(Math.round(values.now)) : null);
    const panel = values?.controls;
    if (panel && !panel.id) panel.id = `shadcn-resizable-panel-${(panelIds += 1)}`;
    mirrorAttribute(this, 'aria-controls', panel?.id ?? null);
  }

  override render() {
    return html`<div part="handle">
      <div part="grip" class="grip" aria-hidden="true"></div>
    </div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-resizable-panel-group': ResizablePanelGroup;
    'shadcn-resizable-panel': ResizablePanel;
    'shadcn-resizable-handle': ResizableHandle;
  }
}
