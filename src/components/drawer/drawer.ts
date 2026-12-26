import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { closestOfType, flatContains, focusInitial, tabbableElements } from '../_internal/focus.js';
import { dimmedOverlayStyles, LabelledModalContent, modalStyles } from '../_internal/modal.js';
import { Dialog } from '../dialog/dialog-core.js';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog-parts.js';
import { Swipe, type SwipeDirection } from './swipe.js';

export type { SwipeDirection };

/** The edge of the `direction` attribute of 0.2.1. */
export type DrawerDirection = 'top' | 'right' | 'bottom' | 'left';

/**
 * A height, or for a drawer at the side a width, that a drawer rests at: a
 * number up to 1 is a fraction of the viewport, a larger one is pixels, and a
 * string is in `px` or `rem`.
 */
export type DrawerSnapPoint = number | string;

export interface SnapPointChangeDetail {
  snapPoint: DrawerSnapPoint;
  /** `focus`: focus went to something the snap point hid. */
  reason: 'swipe' | 'handle-press' | 'focus';
}

const directionToSwipe = { top: 'up', right: 'right', bottom: 'down', left: 'left' } as const;
const swipeToDirection = { up: 'top', right: 'right', down: 'bottom', left: 'left' } as const;

/** A swipe without snap points closes it past this much of it, or faster than this. */
const closeFraction = 0.5;
const flickVelocity = 0.5;
/** How far ahead a swipe's velocity carries it between snap points, in ms. */
const projection = 300;
/** A nested drawer makes the one behind this much smaller, and shows this much of it. */
const stackStep = 0.05;
const stackPeek = 16;

function parseSnapPoint(value: string): DrawerSnapPoint | null {
  const text = value.trim();
  if (/^[\d.]+(px|rem)$/.test(text)) return text;
  const number = Number(text);
  return text && Number.isFinite(number) ? number : null;
}

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
/** Movement past a limit follows the finger less and less. */
const damp = (excess: number) => Math.min(Math.sqrt(excess) * 2, 48);

/**
 * Holds the open state of a drawer, and how it can be swiped.
 *
 * With `snap-points` the drawer rests at several sizes. It opens at `snapPoint`,
 * or at the first of `snapPoints`.
 *
 * @element shadcn-drawer
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} drawer-open-change - Before a
 * user action opens or closes it. Cancelable. Detail `{ open, reason }`.
 * @fires {CustomEvent<SnapPointChangeDetail>} drawer-snap-point-change - Before a
 * user moves it to another snap point. Cancelable. Detail `{ snapPoint, reason }`,
 * where `reason` is `swipe`, `handle-press` or `focus`.
 * @fires open - Deprecated: use `drawer-open-change`. Does not bubble.
 * @fires close - Deprecated: use `drawer-open-change`. Does not bubble.
 */
@customElement('shadcn-drawer')
export class Drawer extends Dialog {
  protected override readonly openChangeEvent = 'drawer-open-change';

  /**
   * Whether a swipe, Escape and a press outside may close the drawer. Turn it off
   * with `dismissible="false"`.
   */
  @property({ reflect: true, converter: onByDefault }) dismissible = true;

  /**
   * Whether the rest of the page is inert while it is open. With `modal="false"`
   * there is no overlay and the page stays usable.
   */
  @property({ converter: onByDefault }) modal = true;

  /** The way a swipe closes it, which is the edge it is on. */
  @property({ type: String, attribute: 'swipe-direction' }) swipeDirection: SwipeDirection = 'down';

  /** Shows the bar that shows it can be swiped. It is always shown with several snap points. */
  @property({ type: Boolean, attribute: 'show-swipe-handle' }) showSwipeHandle = false;

  /** The sizes it rests at. In the attribute, separated by spaces: `snap-points="20rem 1"`. */
  @property({
    attribute: 'snap-points',
    converter: (value) => value?.split(/[\s,]+/).map(parseSnapPoint).filter((point) => point !== null),
  })
  snapPoints?: DrawerSnapPoint[];

  /** Keeps a fast swipe from passing over a snap point: distance alone decides where it stops. */
  @property({ type: Boolean, attribute: 'snap-to-sequential-points' }) snapToSequentialPoints = false;

  /** Where it was last put by a script, which is where it opens again. */
  private startSnapPoint: DrawerSnapPoint | null = null;
  private currentSnapPoint: DrawerSnapPoint | null = null;

  /** The snap point it is at, or `null` if it has none. */
  @property({
    attribute: 'snap-point',
    converter: (value) => (value === null ? null : parseSnapPoint(value)),
  })
  get snapPoint(): DrawerSnapPoint | null {
    return this.currentSnapPoint ?? this.snapPoints?.[0] ?? null;
  }

  set snapPoint(value: DrawerSnapPoint | null) {
    this.startSnapPoint = this.currentSnapPoint = value;
  }

  /** Moves to a snap point as a user action would, with its event. Returns whether it did. */
  requestSnapPoint(snapPoint: DrawerSnapPoint, reason: SnapPointChangeDetail['reason']): boolean {
    const previous = this.snapPoint;
    if (snapPoint === previous) return false;
    const event = new CustomEvent<SnapPointChangeDetail>('drawer-snap-point-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { snapPoint, reason },
    });
    if (!this.dispatchEvent(event)) return false;
    this.currentSnapPoint = snapPoint;
    this.requestUpdate('snapPoint', previous);
    return true;
  }

  /** Goes back to where a script last put it, once it has closed. */
  resetSnapPoint(): void {
    const previous = this.currentSnapPoint;
    this.currentSnapPoint = this.startSnapPoint;
    this.requestUpdate('snapPoint', previous);
  }
}

/**
 * Opens its drawer.
 *
 * @element shadcn-drawer-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-drawer-trigger')
export class DrawerTrigger extends DialogTrigger {}

/**
 * Closes its drawer.
 *
 * @element shadcn-drawer-close
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-drawer-close')
export class DrawerClose extends DialogClose {}

/**
 * The panel on one edge of the viewport. A swipe toward that edge closes it.
 *
 * A finger can swipe it from anywhere: content that can scroll scrolls first,
 * and the drawer moves only from the end of it. A mouse drags it by the handle
 * and the edge around the content, so that text can still be selected. Inputs,
 * sliders and anything inside `data-swipe-ignore` never start a swipe.
 *
 * A drawer written inside another one stacks on it.
 *
 * @element shadcn-drawer-content
 *
 * @slot - Header, content and footer. Only the header and footer have padding.
 *
 * @csspart overlay - The dimmed layer behind a modal drawer.
 * @csspart content - The panel.
 * @csspart body - The area inside the panel that scrolls.
 * @csspart swipe-handle - The bar to drag. A button when there are snap points.
 *
 * @cssprop --drawer-size - Width of a drawer at the side, 75% and at most 24rem
 * by default; greatest height of one at the top or bottom, and its height when it
 * has snap points.
 */
@customElement('shadcn-drawer-content')
export class DrawerContent extends LabelledModalContent {
  static override styles = [
    modalStyles,
    dimmedOverlayStyles,
    css`
      /* Or focusing the panel while it is still off screen would scroll it into place. */
      dialog,
      dialog:modal {
        overflow: clip;
        --_duration: 450ms;
      }

      /* Set afresh, or a nested drawer would inherit where the one around it is. */
      .panel {
        --_offset: 0px;
        --_rest: 0px;
        --_shift: 0px;
        --_scale: 1;
        position: absolute;
        display: flex;
        flex-direction: column;
        background: var(--popover);
        color: var(--popover-foreground);
        border: 0 solid var(--border);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
        transition:
          translate var(--_duration) cubic-bezier(0.22, 1, 0.36, 1),
          scale var(--_duration) cubic-bezier(0.22, 1, 0.36, 1),
          filter var(--_duration) ease;
        scale: var(--_scale);
      }

      /* What a swipe past the open position would otherwise uncover. */
      .panel::after {
        content: '';
        position: absolute;
        pointer-events: none;
        background: var(--popover);
      }

      :host(:is([data-swipe-direction='down'], [data-swipe-direction='up'])) .panel {
        --_drawer-header-align: center;
        left: 0;
        right: 0;
        max-height: var(--drawer-size, calc(100% - 6rem));
      }

      :host(:is([data-swipe-direction='down'], [data-swipe-direction='up'])) .panel[data-snaps] {
        height: var(--drawer-size, calc(100% - 6rem));
      }

      :host(:is([data-swipe-direction='down'], [data-swipe-direction='up'])) .panel::after {
        left: 0;
        right: 0;
        height: 3rem;
      }

      :host([data-swipe-direction='down']) .panel {
        bottom: 0;
        border-top-width: 1px;
        border-radius: var(--radius-xl) var(--radius-xl) 0 0;
        translate: 0 calc(var(--_offset) + var(--_shift));
        transform-origin: 50% calc(100% - var(--_rest));
        --_closed: 0 100%;
      }

      :host([data-swipe-direction='down']) .panel::after {
        top: 100%;
      }

      :host([data-swipe-direction='up']) .panel {
        top: 0;
        border-bottom-width: 1px;
        border-radius: 0 0 var(--radius-xl) var(--radius-xl);
        translate: 0 calc(-1 * (var(--_offset) + var(--_shift)));
        transform-origin: 50% var(--_rest);
        --_closed: 0 -100%;
      }

      :host([data-swipe-direction='up']) .panel::after {
        bottom: 100%;
      }

      :host(:is([data-swipe-direction='left'], [data-swipe-direction='right'])) .panel {
        --_drawer-header-align: start;
        top: 0;
        bottom: 0;
        width: var(--drawer-size, 75%);
        max-width: 100%;
      }

      @media (min-width: 640px) {
        :host(:is([data-swipe-direction='left'], [data-swipe-direction='right'])) .panel {
          width: var(--drawer-size, 24rem);
        }
      }

      :host(:is([data-swipe-direction='left'], [data-swipe-direction='right'])) .panel::after {
        top: 0;
        bottom: 0;
        width: 3rem;
      }

      :host([data-swipe-direction='right']) .panel {
        right: 0;
        border-left-width: 1px;
        border-radius: var(--radius-xl) 0 0 var(--radius-xl);
        translate: calc(var(--_offset) + var(--_shift)) 0;
        transform-origin: calc(100% - var(--_rest)) 50%;
        --_closed: 100% 0;
      }

      :host([data-swipe-direction='right']) .panel::after {
        left: 100%;
      }

      :host([data-swipe-direction='left']) .panel {
        left: 0;
        border-right-width: 1px;
        border-radius: 0 var(--radius-xl) var(--radius-xl) 0;
        translate: calc(-1 * (var(--_offset) + var(--_shift))) 0;
        transform-origin: var(--_rest) 50%;
        --_closed: -100% 0;
      }

      :host([data-swipe-direction='left']) .panel::after {
        right: 100%;
      }

      .body {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
        border-radius: inherit;
        overflow-y: auto;
        overscroll-behavior: contain;
        transition: opacity 300ms ease;
      }

      .handle {
        position: absolute;
        z-index: 1;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        box-sizing: border-box;
        margin: 0;
        border: 0;
        border-radius: var(--radius-md);
        padding: 0;
        background: none;
        cursor: grab;
        touch-action: none;
        outline: none;
        transition: opacity 200ms ease;
      }

      .handle::after {
        content: '';
        border-radius: var(--radius-full);
        background: var(--muted);
      }

      /* A control has to be seen: upstream's muted bar is 1.1:1 on the panel. */
      button.handle::after {
        background: color-mix(in oklab, var(--muted-foreground) 80%, var(--popover));
      }

      button.handle:focus-visible {
        /* Forced colours drop box shadows but paint this outline. */
        outline: 2px solid transparent;
        box-shadow: inset 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
      }

      button.handle:focus-visible::after {
        background: var(--ring);
      }

      /* The strip is wider than what it shows, to be easy to hit. */
      :host(:is([data-swipe-direction='down'], [data-swipe-direction='up'])) .handle {
        left: 0;
        right: 0;
        width: 100%;
        height: 1.5rem;
      }

      :host(:is([data-swipe-direction='down'], [data-swipe-direction='up'])) .handle::after {
        width: 6rem;
        height: 0.25rem;
      }

      :host([data-swipe-direction='down']) .handle {
        top: 0;
        padding-top: 0.5rem;
      }

      :host([data-swipe-direction='down']) .panel[data-handle] {
        padding-top: 0.75rem;
      }

      :host([data-swipe-direction='up']) .handle {
        bottom: 0;
        align-items: flex-end;
        padding-bottom: 0.5rem;
      }

      :host([data-swipe-direction='up']) .panel[data-handle] {
        padding-bottom: 0.75rem;
      }

      :host(:is([data-swipe-direction='left'], [data-swipe-direction='right'])) .handle {
        top: 0;
        bottom: 0;
        flex-direction: column;
        width: 1.5rem;
      }

      :host(:is([data-swipe-direction='left'], [data-swipe-direction='right'])) .handle::after {
        width: 0.25rem;
        height: 6rem;
      }

      /* A column, so the align axis runs across it. */
      :host([data-swipe-direction='right']) .handle {
        left: 0;
        padding-left: 0.5rem;
      }

      :host([data-swipe-direction='right']) .panel[data-handle] {
        padding-left: 0.75rem;
      }

      :host([data-swipe-direction='left']) .handle {
        right: 0;
        align-items: flex-end;
        padding-right: 0.5rem;
      }

      :host([data-swipe-direction='left']) .panel[data-handle] {
        padding-right: 0.75rem;
      }

      /* Behind a nested drawer. */
      .panel[data-nested] {
        filter: brightness(0.95);
        overflow: hidden;
      }

      .panel[data-nested]:not([data-front-swiping]) :is(.body, .handle) {
        opacity: 0;
      }

      .panel[data-swiping],
      .panel[data-front-swiping],
      .panel[data-instant] {
        transition: none;
      }

      .panel[data-swiping] {
        cursor: grabbing;
        -webkit-user-select: none;
        user-select: none;
      }

      .panel[data-swiping] .handle {
        cursor: grabbing;
      }

      .overlay {
        transition: opacity var(--_duration) cubic-bezier(0.22, 1, 0.36, 1);
      }

      .overlay[data-instant] {
        transition: none;
      }

      @keyframes shadcn-drawer-in {
        from {
          translate: var(--_closed);
        }
      }

      @keyframes shadcn-drawer-out {
        to {
          translate: var(--_closed);
        }
      }

      dialog[data-state='open'] .panel {
        animation: shadcn-drawer-in 450ms cubic-bezier(0.22, 1, 0.36, 1);
      }

      dialog[data-state='closed'] .panel {
        animation: shadcn-drawer-out var(--_duration) cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }

      dialog[data-state='open'] .overlay {
        animation-duration: 450ms;
      }

      dialog[data-state='closed'] .overlay {
        animation-duration: var(--_duration);
      }

      @media (prefers-reduced-motion: reduce) {
        .panel,
        .overlay,
        .body,
        .handle {
          transition: none !important;
        }
      }
    `,
  ];

  /** The `direction` attribute of 0.2.1, which wins over the drawer's `swipe-direction`. */
  @property({ type: String, attribute: 'direction' }) private ownDirection?: DrawerDirection;

  /**
   * The edge the drawer is on.
   *
   * @deprecated Set `swipe-direction` on `shadcn-drawer`.
   */
  get direction(): DrawerDirection {
    return swipeToDirection[this.swipeDirection()];
  }

  set direction(value: DrawerDirection) {
    this.ownDirection = value;
  }

  /**
   * Whether a swipe, Escape and a press outside may close the drawer. Turn it off
   * with `dismissible="false"`.
   */
  @property({ converter: onByDefault }) dismissible = true;

  /** What the handle is called when it is a button. */
  @property({ type: String, attribute: 'handle-label' }) handleLabel = 'Resize drawer';

  protected readonly titleElement = 'shadcn-drawer-title';
  protected readonly descriptionElement = 'shadcn-drawer-description';

  private swipe?: Swipe;
  private shown = false;
  /** How far toward its edge it is when a swipe starts. */
  private swipeBase = 0;
  /** How far toward its edge it is now. */
  private offset = 0;
  /** The drawer this one is stacked on. */
  private behind?: DrawerContent;
  /** The drawer stacked on this one. */
  private front?: DrawerContent;
  private readonly resize = new ResizeObserver(() => this.settle());

  private get drawer(): Drawer | undefined {
    return this.root as Drawer | undefined;
  }

  private get canDismiss() {
    return this.dismissible && this.drawer?.dismissible !== false;
  }

  protected override get dismissOnOutsidePress() {
    return this.canDismiss && super.dismissOnOutsidePress;
  }

  protected override get dismissOnEscape() {
    return this.canDismiss;
  }

  protected override get isModal() {
    return this.drawer?.modal !== false;
  }

  private swipeDirection(): SwipeDirection {
    return this.ownDirection ? directionToSwipe[this.ownDirection] : (this.drawer?.swipeDirection ?? 'down');
  }

  private get vertical(): boolean {
    const direction = this.swipeDirection();
    return direction === 'up' || direction === 'down';
  }

  /** The length of the panel along the swipe. */
  private get size(): number {
    return (this.vertical ? this.panel?.offsetHeight : this.panel?.offsetWidth) ?? 0;
  }

  private get snapPoints(): DrawerSnapPoint[] {
    return this.drawer?.snapPoints ?? [];
  }

  /** How far toward its edge the panel is when it rests at `point`. */
  private restAt(point: DrawerSnapPoint | null): number {
    if (point === null || !this.snapPoints.length) return 0;
    const viewport = (this.vertical ? this.dialog?.clientHeight : this.dialog?.clientWidth) ?? 0;
    let pixels: number;
    if (typeof point === 'number') pixels = point <= 1 ? point * viewport : point;
    else if (point.endsWith('rem')) {
      pixels = parseFloat(point) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    } else pixels = parseFloat(point);
    return Math.max(this.size - pixels, 0);
  }

  private get rest(): number {
    return this.restAt(this.drawer?.snapPoint ?? null);
  }

  /** The rest of the largest snap point, or zero without any. */
  private get leastRest(): number {
    return this.snapPoints.length ? Math.min(...this.snapPoints.map((point) => this.restAt(point))) : 0;
  }

  protected override firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    const target = {
      swipeDirection: () => this.swipeDirection(),
      canSwipe: () => this.shown,
      expandsFirst: () => this.rest > this.leastRest + 1,
      swipeStart: () => this.swipeStart(),
      swipeMove: (distance: number) => this.swipeMove(distance),
      swipeEnd: (distance: number, velocity: number) => this.swipeEnd(distance, velocity),
      swipeCancel: () => this.swipeCancel(),
    };
    this.swipe = new Swipe(target, this.shadowRoot!);
    this.shadowRoot!.addEventListener('focusin', (event) => {
      const path = event.composedPath();
      // Focus in a nested drawer is that drawer's to show.
      if (path.find((node) => node instanceof HTMLDialogElement) === this.dialog) this.reveal(path[0] as Element);
    });
  }

  /** How much of the panel has to show for all of `element` to be seen. */
  private reach(element: Element): number {
    const panel = this.panel!.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return {
      down: box.bottom - panel.top,
      up: panel.bottom - box.top,
      right: box.right - panel.left,
      left: panel.right - box.left,
    }[this.swipeDirection()];
  }

  private hides(element: Element): boolean {
    return this.shown && this.rest > this.leastRest + 1 && this.reach(element) > this.size - this.rest + 1;
  }

  /** Focus on something a snap point hides moves to one that shows it. */
  private reveal(element: Element): void {
    const body = this.renderRoot.querySelector('.body')!;
    // Only the content: the handle and the panel are in view at every snap point.
    if (!flatContains(body, element) || !this.hides(element)) return;
    const needed = this.reach(element);
    const larger = [...this.snapPoints].sort((a, b) => this.restAt(b) - this.restAt(a));
    const point = larger.find((each) => this.size - this.restAt(each) >= needed) ?? larger[larger.length - 1];
    this.drawer?.requestSnapPoint(point, 'focus');
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.dataset.swipeDirection = this.swipeDirection();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.settle();
  }

  /** Lays it out again, unless a finger has it. */
  private settle(): void {
    if (this.shown && !this.panel?.hasAttribute('data-swiping')) this.layout();
  }

  protected override opened(): void {
    const { panel, overlay, dialog } = this;
    if (!panel || !dialog) return;
    this.shown = true;
    this.swipe?.reset();
    this.release();
    dialog.style.removeProperty('--_duration');
    // Put where it rests at once; the entrance runs from off screen to there.
    panel.toggleAttribute('data-instant', true);
    overlay?.toggleAttribute('data-instant', true);
    this.layout();
    void panel.offsetHeight;
    panel.removeAttribute('data-instant');
    overlay?.removeAttribute('data-instant');
    this.resize.observe(panel);
    this.resize.observe(dialog);
    this.behind = closestOfType(this, DrawerContent);
    this.behind?.stack(this);
  }

  protected override closing(): void {
    this.shown = false;
    this.swipe?.reset();
    this.release();
    this.resize.disconnect();
    this.behind?.unstack(this);
    this.behind = undefined;
  }

  protected override closed(): void {
    this.closing();
    this.front = undefined;
    this.drawer?.resetSnapPoint();
  }

  protected override initialFocus(panel: HTMLElement): void {
    const body = this.renderRoot.querySelector('.body')!;
    const first = tabbableElements(body)[0];
    // Opening at a small snap point must not grow it to reach a control.
    if (first && this.hides(first) && !this.querySelector('[autofocus]')) {
      panel.focus();
      return;
    }
    // Not the handle, which comes before the content.
    focusInitial(body, panel);
  }

  private stack(front: DrawerContent): void {
    this.front = front;
    this.layout();
  }

  private unstack(front: DrawerContent): void {
    if (this.front !== front) return;
    this.front = undefined;
    this.panel?.removeAttribute('data-front-swiping');
    if (this.shown) this.layout();
  }

  /** How many drawers this one and those on it are, and the size and swipe of the one in front. */
  private stackInfo(): { depth: number; size: number; progress: number } {
    if (this.front) {
      const info = this.front.stackInfo();
      return { ...info, depth: info.depth + 1 };
    }
    const visible = this.size - this.rest;
    return { depth: 1, size: visible, progress: visible ? clamp((this.offset - this.rest) / visible) : 0 };
  }

  /** Puts the panel where the swipe or the snap point has it, behind any drawer on it. */
  private layout(offset = this.rest): void {
    const { panel, overlay } = this;
    if (!panel) return;
    this.offset = offset;
    const size = this.size;
    const rest = this.rest;
    panel.style.setProperty('--_offset', `${offset}px`);
    panel.style.setProperty('--_rest', `${rest}px`);

    const front = this.front?.stackInfo();
    panel.toggleAttribute('data-nested', !!front);
    if (front) {
      const visible = size - rest;
      const stacked = (count: number) => ({
        scale: 1 - stackStep * count,
        shift: count ? visible * (1 - stackStep * count) - front.size - count * stackPeek : 0,
      });
      const now = stacked(front.depth);
      const next = stacked(front.depth - 1);
      panel.style.setProperty('--_scale', `${mix(now.scale, next.scale, front.progress)}`);
      panel.style.setProperty('--_shift', `${mix(now.shift, next.shift, front.progress)}px`);
    } else {
      panel.style.removeProperty('--_scale');
      panel.style.removeProperty('--_shift');
    }

    if (overlay) {
      // With snap points the page stays dimmed at the smallest of them.
      const least = this.snapPoints.length ? 0.5 : 0;
      const opacity = size ? Math.max(1 - clamp(offset / size), least) : 1;
      if (opacity < 1) overlay.style.opacity = `${opacity}`;
      else overlay.style.removeProperty('opacity');
    }

    this.behind?.layout();
  }

  private swipeStart(): void {
    this.swipeBase = this.rest;
    this.dialog?.style.removeProperty('--_duration');
    this.panel?.toggleAttribute('data-swiping', true);
    this.overlay?.toggleAttribute('data-instant', true);
    this.behind?.panel?.toggleAttribute('data-front-swiping', true);
  }

  private swipeMove(distance: number): void {
    let offset = this.swipeBase + distance;
    // It can be dragged no further than it is allowed to go.
    const limit = this.canDismiss ? this.size : Math.max(0, ...this.snapPoints.map((point) => this.restAt(point)));
    const least = this.leastRest;
    if (offset < least) offset = least - damp(least - offset);
    else if (offset > limit) offset = limit + damp(offset - limit);
    this.layout(offset);
  }

  private swipeEnd(distance: number, velocity: number): void {
    const offset = this.swipeBase + distance;
    const target = this.snapPoints.length ? this.snapTarget(offset, velocity) : this.dismisses(offset, velocity);
    this.release();

    if (target === 'close') {
      // The faster the swipe, the sooner it is gone.
      const left = this.size - offset;
      const duration = velocity > 0 ? Math.min(Math.max(left / velocity, 150), 450) : 450;
      this.dialog?.style.setProperty('--_duration', `${duration}ms`);
      if (this.drawer?.requestOpenChange(false, 'swipe')) return;
      this.dialog?.style.removeProperty('--_duration');
    } else if (target !== null) {
      this.drawer?.requestSnapPoint(target, 'swipe');
    }
    this.layout();
  }

  private swipeCancel(): void {
    this.release();
    this.layout();
  }

  private release(): void {
    this.panel?.removeAttribute('data-swiping');
    this.overlay?.removeAttribute('data-instant');
    this.behind?.panel?.removeAttribute('data-front-swiping');
  }

  private dismisses(offset: number, velocity: number): 'close' | null {
    // Flicked back, it stays, however far it had come.
    if (!this.canDismiss || velocity < -flickVelocity) return null;
    const flicked = velocity > flickVelocity && offset > 0;
    return flicked || offset > this.size * closeFraction ? 'close' : null;
  }

  private snapTarget(offset: number, velocity: number): DrawerSnapPoint | 'close' | null {
    const stops: { at: number; point: DrawerSnapPoint | 'close' }[] = this.snapPoints.map((point) => ({
      at: this.restAt(point),
      point,
    }));
    if (this.canDismiss) stops.push({ at: this.size, point: 'close' });
    stops.sort((a, b) => a.at - b.at);

    const sequential = this.drawer?.snapToSequentialPoints === true;
    const flicked = Math.abs(velocity) > flickVelocity;
    const aim = !sequential && flicked ? offset + velocity * projection : offset;
    let target = stops.reduce((best, stop) => (Math.abs(stop.at - aim) < Math.abs(best.at - aim) ? stop : best));
    // A flick goes on at least to the next one.
    if (flicked && Math.abs(target.at - this.swipeBase) < 1) {
      const onward =
        velocity > 0
          ? stops.find((stop) => stop.at > target.at + 1)
          : [...stops].reverse().find((stop) => stop.at < target.at - 1);
      target = onward ?? target;
    }
    return target.point;
  }

  /** A press on the handle goes to the next larger snap point, and from the largest to the smallest. */
  private stepSnapPoint(step: 1 | -1, wrap: boolean): void {
    const points = [...this.snapPoints].sort((a, b) => this.restAt(b) - this.restAt(a));
    const rest = this.rest;
    const larger = points.find((point) => this.restAt(point) < rest - 1);
    const smaller = [...points].reverse().find((point) => this.restAt(point) > rest + 1);
    const next = step > 0 ? (larger ?? (wrap ? points[0] : undefined)) : smaller;
    if (next !== undefined) this.drawer?.requestSnapPoint(next, 'handle-press');
  }

  private onHandleKeyDown(event: KeyboardEvent): void {
    const away = { down: 'ArrowUp', up: 'ArrowDown', right: 'ArrowLeft', left: 'ArrowRight' }[this.swipeDirection()];
    const toward = { down: 'ArrowDown', up: 'ArrowUp', right: 'ArrowRight', left: 'ArrowLeft' }[this.swipeDirection()];
    if (event.key !== away && event.key !== toward) return;
    event.preventDefault();
    this.stepSnapPoint(event.key === away ? 1 : -1, false);
  }

  private get handle(): 'button' | 'bar' | undefined {
    if (this.snapPoints.length > 1) return 'button';
    return this.drawer?.showSwipeHandle ? 'bar' : undefined;
  }

  protected override renderPanel() {
    const handle = this.handle;
    return html`${handle === 'button'
        ? html`<button
            type="button"
            class="handle"
            part="swipe-handle"
            aria-label=${this.handleLabel}
            @click=${() => this.stepSnapPoint(1, true)}
            @keydown=${this.onHandleKeyDown}
          ></button>`
        : handle
          ? html`<div class="handle" part="swipe-handle" aria-hidden="true"></div>`
          : nothing}
      <div class="body" part="body"><slot></slot></div>`;
  }

  protected override update(changed: PropertyValues): void {
    super.update(changed);
    this.panel?.toggleAttribute('data-handle', this.handle !== undefined);
    this.panel?.toggleAttribute('data-snaps', this.snapPoints.length > 0);
  }
}

/**
 * The heading of a drawer. It names the drawer.
 *
 * @element shadcn-drawer-title
 *
 * @slot - Heading text.
 */
@customElement('shadcn-drawer-title')
export class DrawerTitle extends DialogTitle {
  static override styles = css`
    ${DialogTitle.styles}

    :host {
      color: var(--foreground);
      line-height: 1.5rem;
    }
  `;
}

/**
 * Supporting text. It describes the drawer.
 *
 * @element shadcn-drawer-description
 *
 * @slot - Description text.
 */
@customElement('shadcn-drawer-description')
export class DrawerDescription extends DialogDescription {
  static override styles = css`
    ${DialogDescription.styles}

    :host {
      text-wrap: balance;
    }
  `;
}

/**
 * Groups the title and the description at the top. Centred in a drawer at the top
 * or bottom of a narrow screen.
 *
 * @element shadcn-drawer-header
 *
 * @slot - Title and description.
 */
@customElement('shadcn-drawer-header')
export class DrawerHeader extends DialogHeader {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-0-5);
      padding: var(--spacing-4) var(--spacing-4) 0;
      text-align: var(--_drawer-header-align, start);
    }

    @media (min-width: 768px) {
      .header {
        text-align: start;
      }
    }
  `;

  override render() {
    return html`<div class="header"><slot></slot></div>`;
  }
}

/**
 * The actions, at the bottom of the drawer.
 *
 * @element shadcn-drawer-footer
 *
 * @slot - Actions.
 *
 * @csspart close - The close button shown by `show-close-button`.
 */
@customElement('shadcn-drawer-footer')
export class DrawerFooter extends DialogFooter {
  /* It takes the room that is left and keeps its content at the end of it. */
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
      justify-content: flex-end;
    }

    :host([hidden]) {
      display: none;
    }

    .band {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      padding: 0 var(--spacing-4) var(--spacing-4);
    }
  `;
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-drawer': Drawer;
    'shadcn-drawer-trigger': DrawerTrigger;
    'shadcn-drawer-close': DrawerClose;
    'shadcn-drawer-content': DrawerContent;
    'shadcn-drawer-title': DrawerTitle;
    'shadcn-drawer-description': DrawerDescription;
    'shadcn-drawer-header': DrawerHeader;
    'shadcn-drawer-footer': DrawerFooter;
  }
}
