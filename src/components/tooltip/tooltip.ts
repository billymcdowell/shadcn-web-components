import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { floatingStyles, type Side } from '../_internal/floating.js';
import { HoverContent, HoverRoot, hoverStyles, HoverTrigger } from '../_internal/hover-overlay.js';
import type { OpenChangeDetail, OpenChangeReason } from '../_internal/overlay-root.js';

export type { OpenChangeDetail, OpenChangeReason };
export type TooltipSide = Side;

const providerContext = createContext<TooltipProvider>('shadcn-tooltip-provider');
const tooltipContext = createContext<{ root: Tooltip }>('shadcn-tooltip');

/** The tooltip a user opened last. Opening another closes it at once. */
let current: Tooltip | undefined;
let contentIds = 0;

/**
 * Sets the delay of the tooltips inside it. Once one has shown, moving to the
 * next shows that one at once.
 *
 * @element shadcn-tooltip-provider
 *
 * @slot - Anything with tooltips in it.
 */
@customElement('shadcn-tooltip-provider')
export class TooltipProvider extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }
  `;

  /** How long the pointer rests on a trigger before its tooltip opens, in milliseconds. */
  @property({ type: Number }) delay = 0;

  /** How long after one closed the next still opens at once, in milliseconds. */
  @property({ type: Number }) timeout = 400;

  private readonly shown = new Set<Tooltip>();
  private lastClosed = -Infinity;

  constructor() {
    super();
    new ContextProvider(this, { context: providerContext, initialValue: this });
  }

  /** Whether the next tooltip opens without waiting. */
  get skipsDelay(): boolean {
    return this.shown.size > 0 || performance.now() - this.lastClosed < this.timeout;
  }

  /** @internal Its tooltips say when they show and hide. */
  track(tooltip: Tooltip, open: boolean): void {
    if (open) this.shown.add(tooltip);
    else if (this.shown.delete(tooltip)) this.lastClosed = performance.now();
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A short label for a control, shown when the pointer rests on it or keyboard
 * focus reaches it. It has no box of its own. The text describes the control
 * whether it is shown or not, so put nothing in it that is only visual, and
 * nothing to press.
 *
 * A press on the trigger, Escape and a press outside close it. The pointer can
 * move onto it. A finger opens nothing.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `tooltip-open-change` first, on this element; `preventDefault()` keeps it as
 * it is.
 *
 * @element shadcn-tooltip
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} tooltip-open-change - Before a user
 * action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-hover`, `trigger-focus`, `trigger-press`, `escape-key`,
 * `outside-press` or `focus-out`.
 */
@customElement('shadcn-tooltip')
export class Tooltip extends HoverRoot {
  protected readonly openChangeEvent: string = 'tooltip-open-change';

  /**
   * How long the pointer rests on the trigger before it opens, in
   * milliseconds. Without it, the provider's delay, or 300.
   */
  @property({ type: Number }) delay?: number;

  private readonly provider = new ContextConsumer(this, { context: providerContext });
  private readonly context = new ContextProvider(this, { context: tooltipContext, initialValue: { root: this } });

  protected get openWait(): number {
    const provider = this.provider.value;
    if (provider?.skipsDelay) return 0;
    return this.delay ?? provider?.delay ?? 300;
  }

  protected get closeWait(): number {
    return 100;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.provider.value?.track(this, false);
    if (current === this) current = undefined;
  }

  protected override openChangedByUser(open: boolean): void {
    if (!open) return;
    if (current !== this) current?.requestOpenChange(false, 'trigger-hover');
    current = this;
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('open')) this.provider.value?.track(this, this.open);
    // A new value each time, so the parts render again.
    this.context.setValue({ root: this });
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/** Adds or removes `id` in the element's `aria-describedby`, leaving the page's own there. */
function describe(element: Element, id: string, on: boolean): void {
  const ids = (element.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((each) => each && each !== id);
  if (on) ids.push(id);
  const value = ids.join(' ');
  if (!value) element.removeAttribute('aria-describedby');
  else if (element.getAttribute('aria-describedby') !== value) element.setAttribute('aria-describedby', value);
}

/**
 * Shows its tooltip on hover and keyboard focus. Wrap your own control, such as
 * a `shadcn-button`, or put text in it and it becomes a button itself. The
 * control is described by the tooltip's text.
 *
 * A disabled control still shows the tooltip on hover. It cannot take focus; use
 * `aria-disabled="true"` on a native button to keep keyboard users able to reach
 * it. `disabled` on this element turns the tooltip off.
 *
 * @element shadcn-tooltip-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-tooltip-trigger')
export class TooltipTrigger extends HoverTrigger {
  static override styles = [
    HoverTrigger.styles,
    css`
      /* A disabled control takes no pointer events; this lets the wrapper have them. */
      ::slotted(:disabled),
      ::slotted([disabled]) {
        pointer-events: none;
      }
    `,
  ];

  private readonly consumer = new ContextConsumer(this, { context: tooltipContext, subscribe: true });
  private describes?: { element: Element; id: string };

  constructor() {
    super();
    this.addEventListener('pointerdown', () => this.root?.closeByPress());
  }

  protected get root(): Tooltip | undefined {
    return this.consumer.value?.root;
  }

  /**
   * Whether the tooltip is open.
   *
   * @deprecated Read `open` on the `shadcn-tooltip`.
   */
  get open(): boolean {
    return this.root?.open === true;
  }

  protected override press(): void {
    this.root?.closeByPress();
  }

  protected override ariaFor(): Record<string, string | null> {
    this.describeControl();
    return {};
  }

  private describeControl(): void {
    const content = this.root?.contentElement;
    if (content && !content.id) content.id = `shadcn-tooltip-content-${(contentIds += 1)}`;
    const next = content && { element: this.control, id: content.id };
    const before = this.describes;
    if (before && (before.element !== next?.element || before.id !== next.id)) {
      describe(before.element, before.id, false);
    }
    if (next) describe(next.element, next.id, true);
    this.describes = next;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.describes) describe(this.describes.element, this.describes.id, false);
    this.describes = undefined;
  }
}

/**
 * The bubble, with an arrow to the trigger. It is in the browser's top layer, so
 * no ancestor clips it. `role="tooltip"`; it never takes focus.
 *
 * @element shadcn-tooltip-content
 *
 * @slot - Short text, and `shadcn-kbd` for a shortcut. Nothing to press.
 *
 * @csspart content - The bubble. Style this, not the element.
 *
 * @cssprop --available-width - Set on the bubble: room to the viewport's edge.
 * @cssprop --transform-origin - Set on the bubble: the point nearest the trigger.
 */
@customElement('shadcn-tooltip-content')
export class TooltipContent extends HoverContent {
  static override styles = [
    floatingStyles,
    hoverStyles,
    css`
      /*
       * A description is read from a hidden element that is referred to, but not
       * from hidden content inside a shown one. So while the bubble is gone, the
       * element is hidden as a whole, and the control keeps its description.
       */
      :host([data-gone]) {
        display: none;
      }

      .surface {
        --_fill: var(--foreground);
        max-width: min(20rem, var(--available-width, 20rem));
        padding: 0.375rem 0.75rem;
        border-radius: var(--radius-md);
        background: var(--_fill);
        color: var(--background);
        font-family: var(--font-sans);
        font-size: var(--font-size-xs);
        line-height: 1rem;
        --kbd-bg: light-dark(
          color-mix(in oklab, var(--background) 20%, transparent),
          color-mix(in oklab, var(--background) 10%, transparent)
        );
        --kbd-color: var(--background);
        --kbd-border: transparent;
      }

      .surface.has-kbd {
        padding-inline-end: 0.375rem;
      }

      .surface:popover-open {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
      }

      ::slotted(shadcn-kbd) {
        --border: transparent;
      }

      .arrow {
        width: 0.625rem;
        height: 0.625rem;
        border-radius: 2px;
        background: var(--_fill);
        transform: rotate(45deg);
      }

      /* Sits a little into the bubble, so less of the point shows. */
      .surface[data-physical-side='top'] .arrow {
        transform: translateY(-2px) rotate(45deg);
      }

      .surface[data-physical-side='bottom'] .arrow {
        transform: translateY(2px) rotate(45deg);
      }

      .surface[data-physical-side='left'] .arrow {
        transform: translateX(-2px) rotate(45deg);
      }

      .surface[data-physical-side='right'] .arrow {
        transform: translateX(2px) rotate(45deg);
      }
    `,
  ];

  protected override readonly surfaceRole = 'tooltip';

  private readonly consumer = new ContextConsumer(this, { context: tooltipContext, subscribe: true });

  constructor() {
    super();
    this.side = 'top';
  }

  protected get root(): Tooltip | undefined {
    return this.consumer.value?.root;
  }

  /**
   * Whether the tooltip is open.
   *
   * @deprecated Set `open` on the `shadcn-tooltip`.
   */
  get open(): boolean {
    return this.root?.open === true;
  }

  set open(value: boolean) {
    const { root } = this;
    if (root) root.open = value;
  }

  /**
   * The id that the trigger is described by.
   *
   * @deprecated Use `id`.
   */
  get contentId(): string {
    return this.id;
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    this.surface?.addEventListener('toggle', () => this.hideWhenGone());
  }

  protected override updated(changed: PropertyValues): void {
    // Before it shows: nothing inside a hidden element can be measured.
    if (this.root?.open) this.removeAttribute('data-gone');
    super.updated(changed);
    this.hideWhenGone();
  }

  /** Once the exit animation has run and the bubble has left the top layer. */
  private hideWhenGone(): void {
    this.toggleAttribute('data-gone', !this.surface?.matches(':popover-open'));
  }

  private onSlotChange(event: Event): void {
    const slot = event.currentTarget as HTMLSlotElement;
    const kbd = slot.assignedElements({ flatten: true }).some((each) => each.localName === 'shadcn-kbd');
    this.surface?.classList.toggle('has-kbd', kbd);
  }

  protected override renderSurface() {
    return html`<slot @slotchange=${this.onSlotChange}></slot
      ><span class="arrow" aria-hidden="true"></span><span class="bridge" aria-hidden="true"></span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-tooltip-provider': TooltipProvider;
    'shadcn-tooltip': Tooltip;
    'shadcn-tooltip-trigger': TooltipTrigger;
    'shadcn-tooltip-content': TooltipContent;
  }
}
