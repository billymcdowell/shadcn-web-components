/**
 * The scrolling of a transcript: where it opens, what stays in place while the
 * layout changes, when new output is followed and when the reader has taken
 * over. The elements hand it their parts; `layout.ts` does the arithmetic.
 *
 * The rules are those of `@shadcn/react/message-scroller` (MIT License,
 * Copyright (c) 2023 shadcn). The code is this library's own.
 *
 * The browser's scroll anchoring is turned off, so that every engine behaves the
 * same: the engine remembers what the reader is looking at and puts it back.
 */
import { rendered } from '../_internal/focus.js';
import {
  firstWhere,
  followTarget,
  itemChanges,
  modeAfterReaderScroll,
  openingPosition,
  scrollableEdges,
  scrollTarget,
  spacerHeight,
  type ScrollAlign,
  type ScrollMode,
  type ScrollPosition,
} from './layout.js';

export interface ScrollOptions {
  /** Where in the view a message ends up. Default `start`. */
  align?: ScrollAlign;
  /** `smooth` animates, unless the reader asks for reduced motion. Default `auto`. */
  behavior?: ScrollBehavior;
  /** Room left between the message and the edge, instead of `scroll-margin`. */
  scrollMargin?: number;
}

export interface Scrollable {
  /** There is something to scroll to above. */
  start: boolean;
  /** There is something to scroll to below. */
  end: boolean;
}

export interface Visibility {
  /** The turn the reader is in: the last row with `scroll-anchor` at or above the top. */
  currentAnchorId: string | null;
  /** The rows with a `message-id` that are in view, in order. */
  visibleMessageIds: string[];
}

export interface Settings {
  readonly autoScroll: boolean;
  readonly defaultScrollPosition: ScrollPosition;
  readonly scrollEdgeThreshold: number;
  readonly scrollPreviousItemPeek: number;
  readonly scrollMargin: number;
}

export interface Row extends HTMLElement {
  readonly messageId?: string | null;
  readonly scrollAnchor?: boolean;
}

export interface ViewportPart {
  readonly host: HTMLElement & { readonly preserveScrollOnPrepend: boolean; updateComplete: Promise<unknown> };
  /** The element that scrolls. */
  readonly scroller: HTMLElement;
}

export interface ContentPart {
  readonly host: HTMLElement & { updateComplete: Promise<unknown> };
  /** The column the rows lie in. */
  readonly body: HTMLElement;
  /** Room after the rows. */
  readonly spacer: HTMLElement;
}

export interface ButtonPart {
  sync(scrollable: Scrollable): void;
}

/** Something that is to stay where it is, `offset` below the top of the view. */
interface Hold {
  element: Element;
  offset: number;
}

/** How long without a scroll event before an animated scroll counts as over. */
const stillness = 150;
/** How long `data-autoscrolling` stays after the last move to the end. */
const autoscrollLinger = 180;
/**
 * How far apart, in pixels, Safari's `scrollTop` and the place of a row may be
 * while it scrolls, because it rounds them apart. A row that is off by no more has
 * not moved. Putting it back would stop the scroll that Safari is still animating
 * for a key or the wheel.
 */
const rounding = 1;

const upwardKeys = new Set(['ArrowUp', 'PageUp', 'Home']);
const downwardKeys = new Set(['ArrowDown', 'PageDown', 'End']);

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class ScrollerEngine {
  private viewport?: ViewportPart;
  private content?: ContentPart;
  private frame?: HTMLElement;
  private readonly rows = new Set<Row>();
  private readonly buttons = new Set<ButtonPart>();
  /** The rows at the last look, in order. */
  private known: Row[] = [];

  private mode: ScrollMode = 'free';
  private holds: Hold[] = [];
  /** A scroll position that the spacer keeps within reach, or 0. */
  private room = 0;
  /** Where the transcript was last seen or put. Anything else is the reader's doing. */
  private position = 0;
  /** The height of the view at the last look; 0 while it is not laid out. */
  private viewHeight = 0;
  private atEnd = true;
  /** The opening position has not been applied yet. */
  private pending = true;
  /** A message asked for before it could be scrolled to. */
  private wanted?: { id: string; options: ScrollOptions };
  private smooth?: { target: number; timer: number };
  private autoscrolling = false;
  private autoscrollTimer = 0;
  private selecting = false;
  private touchY = 0;
  private queued = false;

  private resize?: ResizeObserver;
  private near?: IntersectionObserver;
  private mutations?: MutationObserver;
  private listeners?: AbortController;

  private lastScrollable: Scrollable = { start: false, end: false };
  private lastVisibility: Visibility = { currentAnchorId: null, visibleMessageIds: [] };

  constructor(
    private readonly host: HTMLElement & Settings,
    private readonly rowSelector: string,
  ) {}

  /* The parts of the page */

  connect(): void {
    this.resize = new ResizeObserver(() => this.reconcile());
    this.mutations = new MutationObserver(() => {
      this.observeContent();
      this.schedule();
    });
    document.addEventListener('selectionchange', this.handleSelection);
    if (this.viewport) this.attachViewport(this.viewport);
    if (this.content) this.attachContent(this.content);
  }

  disconnect(): void {
    this.listeners?.abort();
    this.resize?.disconnect();
    this.near?.disconnect();
    this.mutations?.disconnect();
    document.removeEventListener('selectionchange', this.handleSelection);
    this.cancelSmooth();
    clearTimeout(this.autoscrollTimer);
    this.autoscrolling = false;
    this.viewHeight = 0;
  }

  attachViewport(part: ViewportPart): void {
    this.listeners?.abort();
    this.near?.disconnect();
    this.viewport = part;
    // Wherever it is now, the reader did not put it there.
    this.viewHeight = 0;
    const { scroller } = part;
    this.listeners = new AbortController();
    const options = { signal: this.listeners.signal, passive: true };
    scroller.addEventListener('scroll', this.handleScroll, options);
    scroller.addEventListener('scrollend', this.handleScrollEnd, options);
    scroller.addEventListener('wheel', this.handleWheel, options);
    scroller.addEventListener('touchstart', this.handleTouchStart, options);
    scroller.addEventListener('touchmove', this.handleTouchMove, options);
    scroller.addEventListener('keydown', this.handleKey, options);
    scroller.addEventListener('pointerdown', this.handlePointerDown, options);
    this.resize?.observe(scroller);
    this.near = new IntersectionObserver(this.handleNear, { root: scroller, rootMargin: '100% 0px' });
    this.rows.forEach((row) => this.near!.observe(row));
    this.veil(this.pending && this.host.defaultScrollPosition !== 'start');
    this.schedule();
  }

  detachViewport(part: ViewportPart): void {
    if (this.viewport !== part) return;
    this.listeners?.abort();
    this.near?.disconnect();
    this.resize?.unobserve(part.scroller);
    this.cancelSmooth();
    this.viewport = undefined;
    this.viewHeight = 0;
  }

  attachContent(part: ContentPart): void {
    this.content = part;
    this.mutations?.observe(part.host, { childList: true });
    this.observeContent();
    this.schedule();
  }

  detachContent(part: ContentPart): void {
    if (this.content !== part) return;
    this.mutations?.disconnect();
    this.content = undefined;
  }

  attachFrame(frame: HTMLElement): void {
    this.frame = frame;
    this.veil(this.pending && this.host.defaultScrollPosition !== 'start' && Boolean(this.viewport));
    this.schedule();
  }

  addRow(row: Row): void {
    this.rows.add(row);
    this.resize?.observe(row);
    this.near?.observe(row);
    this.schedule();
  }

  removeRow(row: Row): void {
    this.rows.delete(row);
    this.resize?.unobserve(row);
    this.near?.unobserve(row);
    this.schedule();
  }

  addButton(button: ButtonPart): void {
    this.buttons.add(button);
    button.sync(this.lastScrollable);
  }

  removeButton(button: ButtonPart): void {
    this.buttons.delete(button);
  }

  /** A row has another id, or has become an anchor or stopped being one. */
  rowChanged(): void {
    if (!this.pending) this.publish();
  }

  // What is not a row, such as the box of a virtualizer, changes size too.
  private observeContent(): void {
    for (const child of this.content?.host.children ?? []) this.resize?.observe(child);
  }

  /* What a script asks for */

  scrollToEnd({ behavior = 'auto' }: ScrollOptions = {}): boolean {
    if (!this.isLaidOut()) return false;
    this.wanted = undefined;
    this.begin();
    this.toEnd(behavior);
    this.publish();
    return true;
  }

  scrollToStart({ behavior = 'auto' }: ScrollOptions = {}): boolean {
    if (!this.isLaidOut()) return false;
    this.wanted = undefined;
    this.begin();
    this.draw(0);
    this.room = 0;
    this.setSpacer(0);
    this.mode = 'free';
    const first = this.known[0];
    this.holds = first ? [{ element: first, offset: this.topOf(first) }] : [];
    this.scrollTo(0, behavior);
    this.publish();
    return true;
  }

  scrollToMessage(id: string, options: ScrollOptions = {}): boolean {
    const row = this.find(id);
    if (row && this.known.includes(row) && this.isLaidOut()) {
      this.wanted = undefined;
      this.begin();
      this.jump(row, options);
      this.publish();
      return true;
    }
    // Before there are rows, or before this one has been looked at.
    if (row || !this.known.length) {
      this.wanted = { id, options };
      this.schedule();
      return true;
    }
    return false;
  }

  get scrollable(): Scrollable {
    return { ...this.lastScrollable };
  }

  get visibility(): Visibility {
    return this.isLaidOut() && !this.pending
      ? this.measureVisibility()
      : { currentAnchorId: null, visibleMessageIds: [] };
  }

  settingsChanged(name: keyof Settings): void {
    if (!this.viewport || !this.content) return;
    if (name === 'defaultScrollPosition') {
      this.pending = true;
    } else if (name === 'autoScroll') {
      if (this.host.autoScroll && this.atEnd) this.mode = 'following';
      else if (!this.host.autoScroll && this.mode === 'following') this.mode = 'end';
    } else if (this.mode === 'anchored' && this.isLaidOut()) {
      const anchor = this.holds[0]?.element as Row | undefined;
      if (anchor?.isConnected) this.anchorTo(anchor);
    }
    this.reconcile();
  }

  /* Looking again */

  /** Looks at the rows again, once the elements that changed have rendered. */
  schedule(): void {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => void this.run());
  }

  private async run(): Promise<void> {
    this.queued = false;
    const known = new Set(this.known);
    await Promise.all([this.viewport?.host.updateComplete, this.content?.host.updateComplete]);
    await Promise.all(
      [...this.rows]
        .filter((row) => !known.has(row))
        .map(async (row) => {
          await (row as Row & { updateComplete?: Promise<unknown> }).updateComplete;
          await rendered(row);
        }),
    );
    this.sync();
  }

  private sync(): void {
    if (!this.viewport || !this.content) {
      // With no content there will be nothing to position.
      this.veil(false);
      return;
    }
    const previous = this.known;
    const next = [...this.content.host.querySelectorAll<Row>(this.rowSelector)].filter((row) => this.rows.has(row));
    this.known = next;
    if (this.pending || !next.length || !this.isLaidOut()) {
      this.reconcile();
      return;
    }

    const change = itemChanges(previous, next);
    // A virtualizer that has moved on from all of its rows has not opened another thread.
    if (change.initial && !(previous.length && getComputedStyle(next[0]).position === 'absolute')) {
      this.pending = true;
      this.reconcile();
      return;
    }
    if (this.viewHeight) this.absorb();
    const before = new Set(previous);
    const added = next.filter((row) => !before.has(row));
    // New rows are drawn at their real size, not an estimate, before anything is
    // moved for them. Those far from view are skipped again afterwards.
    added.forEach((row) => row.toggleAttribute('data-near', true));
    // Added above the end: earlier messages, perhaps under a row that stays first.
    if (added.length > change.appended.length && !this.viewport.host.preserveScrollOnPrepend) this.capture();

    const anchors = change.appended.filter((row) => row.scrollAnchor);
    if (anchors.length) {
      // Several turns at once are a catch-up, not one new turn.
      if (this.mode === 'following' && this.host.autoScroll && anchors.length > 1) this.toEnd('auto');
      else this.anchorTo(anchors[0]);
    } else if (change.appended.length && this.mode === 'end') {
      this.mode = 'free';
      this.capture();
    }
    this.takeWanted();
    this.reconcile();
  }

  /** Puts back what the layout has moved, or follows the end of it. */
  private reconcile(): void {
    const scroller = this.viewport?.scroller;
    if (!scroller || !this.content) return;
    const height = scroller.clientHeight;
    if (!height) {
      this.viewHeight = 0;
      return;
    }
    if (this.pending) {
      this.open();
      return;
    }
    if (this.smooth) {
      this.retarget();
      this.publish();
      return;
    }

    const resized = this.viewHeight > 0 && height !== this.viewHeight;
    // A box that was hidden or moved has lost its place by itself.
    if (this.viewHeight) this.absorb();
    this.viewHeight = height;
    // A keyboard that opens, or a box that shrinks, leaves a reader at the end there.
    if (resized && this.atEnd && this.mode === 'free') this.mode = 'end';

    const content = this.contentHeight();
    const top = scroller.scrollTop;
    const moved = this.mode === 'following' || this.mode === 'end' ? 0 : this.holdDelta();
    if (this.room) {
      this.room = Math.max(0, this.room + moved);
      // The reply has filled the room made for it.
      if (content - height >= this.room) {
        this.room = 0;
        if (this.mode === 'anchored' && this.host.autoScroll) this.mode = 'following';
      }
    }
    this.setSpacer(spacerHeight(this.room, height, content));

    if (this.mode === 'following' || this.mode === 'end') {
      const target = followTarget(content, height, this.room);
      if (Math.abs(target - scroller.scrollTop) > 0.5) {
        this.put(target);
        this.markAutoscrolling();
      } else this.position = scroller.scrollTop;
    } else {
      if (Math.abs(moved) > rounding) this.moveHeld(top + moved);
      else this.position = scroller.scrollTop;
      if (!this.holds.some((hold) => hold.element.isConnected)) this.capture();
    }
    this.publish();
  }

  private open(): void {
    const scroller = this.viewport!.scroller;
    if (!this.known.length) {
      this.veil(false);
      this.position = scroller.scrollTop;
      return;
    }
    this.begin();
    this.room = 0;
    this.setSpacer(0);
    if (this.takeWanted()) {
      this.publish();
      return;
    }
    const anchor = [...this.known].reverse().find((row) => row.scrollAnchor);
    if (this.host.defaultScrollPosition === 'last-anchor' && anchor) this.draw(this.known.indexOf(anchor));
    this.draw(this.host.defaultScrollPosition === 'start' ? 0 : this.known.length - 1);
    const where = openingPosition(
      this.host.defaultScrollPosition,
      anchor && this.topOf(anchor),
      this.contentHeight(),
      scroller.clientHeight,
    );
    if (where === 'anchor') this.anchorTo(anchor!);
    else if (where === 'end') this.toEnd('auto');
    else {
      this.mode = 'free';
      this.put(0);
      this.capture();
    }
    this.publish();
  }

  // Something is about to be positioned, so the opening position is settled.
  private begin(): void {
    const scroller = this.viewport!.scroller;
    this.pending = false;
    this.viewHeight = scroller.clientHeight;
    this.position = scroller.scrollTop;
    this.veil(false);
  }

  /**
   * A row the browser has not drawn has only an estimated height. Draws those
   * within a view of the row at `index` before anything there is measured.
   */
  private draw(index: number): void {
    const height = this.viewport!.scroller.clientHeight;
    for (const step of [1, -1]) {
      let drawn = 0;
      for (let each = step > 0 ? index : index - 1; this.known[each] && drawn < height; each += step) {
        this.known[each].toggleAttribute('data-near', true);
        drawn += this.known[each].offsetHeight;
      }
    }
  }

  private takeWanted(): boolean {
    if (!this.wanted) return false;
    const row = this.find(this.wanted.id);
    if (!row || !this.known.includes(row)) return false;
    const { options } = this.wanted;
    this.wanted = undefined;
    this.jump(row, options);
    return true;
  }

  private find(id: string): Row | undefined {
    return [...this.rows].find((row) => row.messageId === id);
  }

  /* Moving */

  private anchorTo(row: Row): void {
    const offset = this.host.scrollMargin + this.host.scrollPreviousItemPeek;
    this.mode = 'anchored';
    this.settle(row, Math.max(0, this.topOf(row) - offset), 'auto');
  }

  private jump(row: Row, { align = 'start', behavior = 'auto', scrollMargin }: ScrollOptions): void {
    this.draw(this.known.indexOf(row));
    const scroller = this.viewport!.scroller;
    const { padStart, padEnd } = this.padding();
    const target = scrollTarget(
      { top: this.topOf(row), height: this.heightOf(row) },
      { top: scroller.scrollTop, height: scroller.clientHeight, padStart, padEnd },
      align,
      scrollMargin ?? this.host.scrollMargin,
    );
    this.mode = 'jump';
    this.settle(row, target, behavior);
  }

  /** Scrolls so that `row` is at `target`, making room after the content if it must. */
  private settle(row: Row, target: number, behavior: ScrollBehavior): void {
    const height = this.viewport!.scroller.clientHeight;
    const content = this.contentHeight();
    this.room = target + height > content ? target : 0;
    this.setSpacer(spacerHeight(this.room, height, content));
    this.holds = [{ element: row, offset: this.topOf(row) - target }];
    this.scrollTo(target, behavior);
  }

  private toEnd(behavior: ScrollBehavior): void {
    const height = this.viewport!.scroller.clientHeight;
    this.draw(this.known.length - 1);
    this.room = 0;
    this.setSpacer(0);
    this.mode = this.host.autoScroll ? 'following' : 'end';
    this.holds = [];
    this.markAutoscrolling();
    this.scrollTo(followTarget(this.contentHeight(), height, 0), behavior);
  }

  private scrollTo(target: number, behavior: ScrollBehavior): void {
    const scroller = this.viewport!.scroller;
    this.cancelSmooth();
    const to = Math.max(0, Math.min(target, scroller.scrollHeight - scroller.clientHeight));
    if (behavior === 'smooth' && !reducedMotion() && Math.abs(scroller.scrollTop - to) > 1) {
      this.smooth = { target: to, timer: 0 };
      this.awaitStillness();
      scroller.scrollTo({ top: to, behavior: 'smooth' });
      return;
    }
    this.moveHeld(to);
  }

  // What is held keeps the offset it is meant to have, so that a row that is
  // only now drawn, and changes size for it, is corrected on the next look. If
  // the scroller cannot go that far, where things ended up is what is held.
  private moveHeld(top: number): void {
    this.put(top);
    if (Math.abs(this.position - top) > 1) this.refreshHolds();
  }

  private put(top: number): void {
    const scroller = this.viewport!.scroller;
    scroller.scrollTo({ top, behavior: 'instant' });
    this.position = scroller.scrollTop;
  }

  private awaitStillness(): void {
    if (!this.smooth) return;
    clearTimeout(this.smooth.timer);
    this.smooth.timer = window.setTimeout(this.finishSmooth, stillness);
  }

  // The layout may have changed on the way, so the last step is checked.
  private finishSmooth = (): void => {
    if (!this.smooth || !this.viewport) return;
    this.cancelSmooth();
    this.position = this.viewport.scroller.scrollTop;
    this.reconcile();
  };

  private retarget(): void {
    if (!this.smooth || (this.mode !== 'following' && this.mode !== 'end')) return;
    const scroller = this.viewport!.scroller;
    this.setSpacer(0);
    const target = followTarget(this.contentHeight(), scroller.clientHeight, 0);
    if (Math.abs(target - this.smooth.target) <= 1) return;
    this.smooth.target = target;
    scroller.scrollTo({ top: target, behavior: 'smooth' });
  }

  private cancelSmooth(): void {
    if (!this.smooth) return;
    clearTimeout(this.smooth.timer);
    this.smooth = undefined;
  }

  private markAutoscrolling(): void {
    this.autoscrolling = true;
    clearTimeout(this.autoscrollTimer);
    this.autoscrollTimer = window.setTimeout(() => {
      this.autoscrolling = false;
      this.mark();
    }, autoscrollLinger);
    this.mark();
  }

  /* What the reader does */

  /** Takes a scroll that the engine did not make as the reader's. */
  private absorb(): void {
    if (this.smooth || this.pending) return;
    const scroller = this.viewport!.scroller;
    const top = scroller.scrollTop;
    if (Math.abs(top - this.position) < 1) return;
    const atLimit = top >= scroller.scrollHeight - scroller.clientHeight - 1;
    const clamped = atLimit && top <= this.position;
    const atEnd = this.contentHeight() - top - scroller.clientHeight <= this.host.scrollEdgeThreshold;
    this.mode = modeAfterReaderScroll({
      mode: this.mode,
      top,
      last: this.position,
      atEnd,
      atLimit,
      autoScroll: this.host.autoScroll,
    });
    // The rows this very scroll brought into view may have been drawn, and have
    // changed size, before we hear of it. What was held says by how much.
    const held = this.holds[this.holds.length - 1];
    const shifted =
      held?.element.isConnected && this.mode !== 'following'
        ? this.offsetOf(held.element) - (held.offset - (top - this.position))
        : 0;
    this.position = top;
    if (clamped) return;
    this.wanted = undefined;
    // The room below is only for what the reader has not left.
    this.room = Math.min(this.room, top);
    this.capture();
    if (Math.abs(shifted) <= rounding || atLimit) return;
    this.holds.forEach((hold) => (hold.offset -= shifted));
    this.moveHeld(top + shifted);
  }

  /** The reader takes over, whether or not anything has moved yet. */
  private release(): void {
    if (this.pending || !this.viewport) return;
    const scroller = this.viewport.scroller;
    if (this.smooth) {
      this.cancelSmooth();
      this.put(scroller.scrollTop);
    } else if (this.viewHeight) this.absorb();
    this.wanted = undefined;
    this.mode = 'free';
    this.room = Math.min(this.room, scroller.scrollTop);
    this.capture();
  }

  private resume(): void {
    if (this.mode !== 'free' || !this.atEnd || !this.host.autoScroll) return;
    this.mode = 'following';
    this.reconcile();
  }

  private handleScroll = (): void => {
    if (this.pending || !this.viewHeight || !this.viewport?.scroller.clientHeight) return;
    if (this.smooth) {
      this.position = this.viewport.scroller.scrollTop;
      this.awaitStillness();
    } else this.absorb();
    this.publish();
  };

  private handleScrollEnd = (): void => {
    const smooth = this.smooth;
    // An instant move just before ends a scroll too; only arrival counts.
    if (smooth && Math.abs(this.viewport!.scroller.scrollTop - smooth.target) <= 1) this.finishSmooth();
  };

  /** Whether something between the target and the view takes an upward wheel itself. */
  private scrollsInside(event: Event): boolean {
    for (const target of event.composedPath()) {
      if (target === this.viewport?.scroller) return false;
      if (!(target instanceof Element) || target.scrollTop <= 0) continue;
      const { overflowY } = getComputedStyle(target);
      if (overflowY === 'auto' || overflowY === 'scroll') return true;
    }
    return false;
  }

  private handleWheel = (event: WheelEvent): void => {
    // With Control the wheel zooms.
    if (event.ctrlKey || !event.deltaY) return;
    if (event.deltaY > 0) {
      if (this.smooth) this.release();
      this.resume();
    } else if ((this.smooth || this.viewport!.scroller.scrollTop > 0) && !this.scrollsInside(event)) {
      this.release();
    }
  };

  private handleTouchStart = (event: TouchEvent): void => {
    this.touchY = event.touches[0]?.clientY ?? 0;
    // A finger stops a moving list.
    if (this.smooth) this.release();
  };

  private handleTouchMove = (event: TouchEvent): void => {
    const y = event.touches[0]?.clientY ?? 0;
    const moved = y - this.touchY;
    this.touchY = y;
    // A finger going down pulls earlier messages into view.
    if (moved > 0 && this.viewport!.scroller.scrollTop > 0 && !this.scrollsInside(event)) this.release();
    else if (moved < 0) this.resume();
  };

  private handleKey = (event: KeyboardEvent): void => {
    const target = event.composedPath()[0] as Element;
    if (event.defaultPrevented || target.matches?.('input, textarea, select, [contenteditable]')) return;
    const space = event.key === ' ' && !target.matches?.('button, summary, a, [role="button"]');
    if (upwardKeys.has(event.key) || (space && event.shiftKey)) {
      if (this.smooth || this.viewport!.scroller.scrollTop > 0) this.release();
    } else if (downwardKeys.has(event.key) || space) {
      this.resume();
    }
  };

  // Dragging the scroll bar: hold still until it is let go.
  private handlePointerDown = (event: PointerEvent): void => {
    const scroller = this.viewport!.scroller;
    if (this.smooth) this.release();
    if (event.composedPath()[0] !== scroller) return;
    const box = scroller.getBoundingClientRect();
    const x = event.clientX - box.left;
    const gutter = scroller.offsetWidth - scroller.clientWidth;
    const onBar = getComputedStyle(scroller).direction === 'rtl' ? x < gutter : x > scroller.clientWidth;
    if (!onBar) return;
    this.release();
    window.addEventListener(
      'pointerup',
      () => {
        this.publish();
        this.resume();
      },
      { once: true, signal: this.listeners?.signal },
    );
  };

  private handleSelection = (): void => {
    const selection = document.getSelection();
    const node = selection && !selection.isCollapsed ? selection.anchorNode : null;
    if (node && this.content?.host.contains(node)) {
      if (this.mode === 'free') return;
      this.selecting = true;
      this.release();
    } else if (this.selecting) {
      this.selecting = false;
      this.resume();
    }
  };

  // Rows far from the view are skipped by the browser; those near are drawn
  // without containment, so nothing that hangs over their edge is cut off.
  private handleNear = (entries: IntersectionObserverEntry[]): void => {
    for (const { target, isIntersecting } of entries) target.toggleAttribute('data-near', isIntersecting);
  };

  /* Measuring */

  private isLaidOut(): boolean {
    return Boolean(this.content && this.viewport?.scroller.clientHeight);
  }

  private scale(): number {
    const scroller = this.viewport!.scroller;
    const scale = scroller.getBoundingClientRect().height / scroller.offsetHeight;
    // Rounding of `offsetHeight` alone must not count as a zoom.
    return Math.abs(scale - 1) < 0.01 || !Number.isFinite(scale) ? 1 : scale;
  }

  /** How far a row is drawn from where it lies, as during an entrance animation. */
  private shiftOf(element: Element): number {
    const row = element.closest<HTMLElement>(this.rowSelector);
    if (!row) return 0;
    const { position, transform, translate } = getComputedStyle(row);
    // A virtualizer places its rows with a transform. That is where they are.
    if (position === 'absolute') return 0;
    let shift = transform && transform !== 'none' ? new DOMMatrix(transform).m42 : 0;
    const y = translate && translate !== 'none' ? translate.split(' ')[1] : undefined;
    if (y) shift += y.endsWith('%') ? (parseFloat(y) / 100) * row.offsetHeight : parseFloat(y);
    return shift;
  }

  /** From the top of the view to the top of `element`. */
  private offsetOf(element: Element): number {
    const view = this.viewport!.scroller.getBoundingClientRect().top;
    return (element.getBoundingClientRect().top - view) / this.scale() - this.shiftOf(element);
  }

  /** From the top of what scrolls to the top of `element`. */
  private topOf(element: Element): number {
    return this.offsetOf(element) + this.viewport!.scroller.scrollTop;
  }

  private heightOf(element: Element): number {
    return element.getBoundingClientRect().height / this.scale();
  }

  private padding(): { padStart: number; padEnd: number } {
    const { paddingTop, paddingBottom } = getComputedStyle(this.content!.body);
    return { padStart: parseFloat(paddingTop) || 0, padEnd: parseFloat(paddingBottom) || 0 };
  }

  /** The height of the content, without the spacer. */
  private contentHeight(): number {
    const { padStart, padEnd } = this.padding();
    for (let last = this.content!.host.lastElementChild; last; last = last.previousElementSibling) {
      const { position, marginBottom } = getComputedStyle(last);
      if (position === 'absolute' || position === 'fixed' || !last.getClientRects().length) continue;
      return this.topOf(last) + this.heightOf(last) + (parseFloat(marginBottom) || 0) + padEnd;
    }
    return padStart + padEnd;
  }

  private setSpacer(height: number): void {
    const { spacer, body } = this.content!;
    if (spacer.hidden === !height && spacer.style.height === `${height}px`) return;
    spacer.hidden = height === 0;
    spacer.style.height = `${height}px`;
    // It adds its own height and no gap.
    spacer.style.marginTop = `${-(parseFloat(getComputedStyle(body).rowGap) || 0)}px`;
  }

  /** The first row for which `holds`. Few rows may be laid out in any order. */
  private firstRow(rows: readonly Element[], holds: (row: Element) => boolean): number {
    if (rows.length > 64) return firstWhere(rows.length, (index) => holds(rows[index]));
    const index = rows.findIndex(holds);
    return index < 0 ? rows.length : index;
  }

  /** Remembers what is at the top of the view. */
  private capture(): void {
    this.holds = [];
    if (!this.isLaidOut()) return;
    const rows: Element[] = this.known.length
      ? this.known.filter((row) => row.isConnected)
      : [...this.content!.host.children];
    const first = this.firstRow(rows, (row) => this.offsetOf(row) + this.heightOf(row) > 0);
    let row = rows[first] as Row | undefined;
    // Rows that a virtualizer places are its to keep still, and it may reuse them.
    if (!row || getComputedStyle(row).position === 'absolute') return;
    // A row with no id, such as one that loads earlier messages, stays where
    // those arrive; hold the message under it.
    if (!row.messageId) {
      const message = (rows as Row[]).slice(first + 1).find((each) => each.messageId);
      if (message && this.offsetOf(message) < this.viewport!.scroller.clientHeight) row = message;
    }
    const deepest = this.deepestAtTop(row);
    this.holds = (deepest === row ? [row] : [deepest, row]).map((element) => ({ element, offset: this.offsetOf(element) }));
  }

  // As the browser anchors: what grows above this inside a tall row does not move it.
  private deepestAtTop(element: Element): Element {
    for (;;) {
      // What is out of the flow, such as a row a virtualizer places, is no anchor.
      const child: Element | undefined = [...element.children].find(
        (each) =>
          each.getClientRects().length > 0 &&
          this.offsetOf(each) + this.heightOf(each) > 0 &&
          !['absolute', 'fixed'].includes(getComputedStyle(each).position),
      );
      if (!child) return element;
      if (this.offsetOf(child) >= 0) return child;
      element = child;
    }
  }

  private holdDelta(): number {
    const hold = this.holds.find(({ element }) => element.isConnected && element.getClientRects().length > 0);
    return hold ? this.offsetOf(hold.element) - hold.offset : 0;
  }

  private refreshHolds(): void {
    for (const hold of this.holds) {
      if (hold.element.isConnected) hold.offset = this.offsetOf(hold.element);
    }
  }

  private measureVisibility(): Visibility {
    const height = this.viewport!.scroller.clientHeight;
    // Under this line is the part of the view that a new turn is put in.
    const line = this.host.scrollMargin + this.host.scrollPreviousItemPeek;
    const rows = this.known.filter((row) => row.isConnected);
    const visibleMessageIds: string[] = [];
    for (let index = this.firstRow(rows, (row) => this.offsetOf(row) + this.heightOf(row) > line); index < rows.length; index += 1) {
      if (this.offsetOf(rows[index]) >= height) break;
      const id = (rows[index] as Row).messageId;
      if (id) visibleMessageIds.push(id);
    }
    let currentAnchorId: string | null = null;
    for (let index = this.firstRow(rows, (row) => this.offsetOf(row) > line + 0.5) - 1; index >= 0; index -= 1) {
      const row = rows[index] as Row;
      if (row.scrollAnchor && row.messageId) {
        currentAnchorId = row.messageId;
        break;
      }
    }
    return { currentAnchorId, visibleMessageIds };
  }

  /* Telling the page */

  private veil(hidden: boolean): void {
    this.frame?.toggleAttribute('data-pending-scroll', hidden);
    this.viewport?.host.toggleAttribute('data-pending-scroll', hidden);
  }

  private mark(): void {
    const { start, end } = this.lastScrollable;
    const value = [start && 'start', end && 'end'].filter(Boolean).join(' ');
    for (const element of [this.frame, this.viewport?.host]) {
      if (!element) continue;
      if (value) element.setAttribute('data-scrollable', value);
      else element.removeAttribute('data-scrollable');
      element.toggleAttribute('data-autoscrolling', this.autoscrolling);
    }
  }

  private publish(): void {
    const scroller = this.viewport?.scroller;
    if (!scroller?.clientHeight || !this.content) return;
    const edges = scrollableEdges(
      scroller.scrollTop,
      scroller.clientHeight,
      this.contentHeight(),
      this.host.scrollEdgeThreshold,
    );
    this.atEnd = !edges.end;
    // While following, what has just arrived is on its way into view.
    const scrollable = { start: edges.start, end: edges.end && this.mode !== 'following' };
    const changed = scrollable.start !== this.lastScrollable.start || scrollable.end !== this.lastScrollable.end;
    this.lastScrollable = scrollable;
    this.mark();
    this.buttons.forEach((button) => button.sync(scrollable));
    // Told after this pass, so that what a listener changes is laid out in another.
    if (changed) this.tell('message-scroller-scrollable-change', { ...scrollable });

    const visibility = this.measureVisibility();
    const last = this.lastVisibility;
    if (
      visibility.currentAnchorId === last.currentAnchorId &&
      visibility.visibleMessageIds.join('\n') === last.visibleMessageIds.join('\n')
    ) {
      return;
    }
    this.lastVisibility = visibility;
    this.tell('message-scroller-visibility-change', visibility);
  }

  private tell(name: string, detail: Scrollable | Visibility): void {
    queueMicrotask(() => this.host.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail })));
  }
}
