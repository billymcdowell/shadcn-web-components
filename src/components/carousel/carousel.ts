import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, nothing, svg, type PropertyValues, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../button/index.js';
import type { ButtonSize, ButtonVariant } from '../button/index.js';
import { isRtl } from '../_internal/direction.js';
import { deepActiveElement, flatContains } from '../_internal/focus.js';
import { chevronDownIcon, chevronLeftIcon, chevronRightIcon, chevronUpIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';
import { measure, nearestSnap, type CarouselLayout } from './layout.js';

export type CarouselOrientation = 'horizontal' | 'vertical';

export type CarouselAlign = 'start' | 'center' | 'end';

export interface CarouselChangeDetail {
  /** The current position, from 0. */
  index: number;
  /** The number of positions. */
  count: number;
}

export interface CarouselValueChangeDetail {
  /** The position the user is moving to, from 0. */
  value: number;
  /** The number of positions. */
  count: number;
}

interface CarouselContextValue {
  root: Carousel;
  orientation: CarouselOrientation;
  align: CarouselAlign;
  index: number;
  count: number;
  previous: boolean;
  next: boolean;
  playing: boolean;
  autoplay: boolean;
}

const carouselContext = createContext<CarouselContextValue>('shadcn-carousel');

/** How long a smooth scroll may stall before its target is given up. */
const SCROLL_TIMEOUT = 1000;
/** How long after its last event a user's scroll counts as over. */
const SCROLL_END = 150;
/** How far a pointer moves before it is dragging rather than pressing. */
const DRAG_THRESHOLD = 5;

/** What uses the arrow keys itself, or what a drag would take the pointer from. */
const usesArrows = [
  'input:not([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="image"])',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  'audio[controls]',
  'video[controls]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="textbox"]',
  '[role="combobox"]',
  '[role="searchbox"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="menuitem"]',
  '[role="tablist"]',
  '[role="tab"]',
  '[role="radiogroup"]',
  '[role="radio"]',
  '[role="grid"]',
  '[role="tree"]',
  '[role="separator"][tabindex]',
].join();

/** The elements an event went through before it reached `element`. */
const inside = (event: Event, element: Element): Element[] => {
  const path = event.composedPath();
  return path.slice(0, path.indexOf(element)).filter((node): node is Element => node instanceof Element);
};

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)');

const hostStyles = css`
  :host([hidden]) {
    display: none;
  }
`;

const srOnly = css`
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/**
 * Slides that a user moves through by swiping, dragging with a mouse, with the
 * buttons or with the arrow keys. Scrolling is the browser's own, with scroll
 * snap.
 *
 * Put a `shadcn-carousel-content` of `shadcn-carousel-item` elements in it, and
 * the controls it should have. A position is a place it can stop at: with one
 * slide to a view there is one per slide, with several the last ones share the
 * end. `index` is the current position and `count` their number.
 *
 * A script changing the position fires no `carousel-value-change`. A user's
 * change fires it first, and `preventDefault()` refuses it. `carousel-change`
 * follows every change. The events bubble, so check `event.target` when
 * carousels are nested.
 *
 * `loop` makes the buttons, the keys, a mouse drag and autoplay go from the
 * last position to the first. A swipe or a trackpad stops at the ends.
 *
 * With `autoplay` it moves on by itself. It waits while the pointer is over it
 * or the page is hidden, and stops when focus comes into it or the user moves
 * it. It never does so for a user who asks for reduced motion. Give such a
 * carousel a `shadcn-carousel-autoplay` button, so that it can be stopped.
 *
 * It is a region named by `label`, or `aria-label` or `aria-labelledby`.
 *
 * @element shadcn-carousel
 *
 * @slot - `shadcn-carousel-content` and the controls.
 *
 * @fires {CustomEvent<CarouselValueChangeDetail>} carousel-value-change - Before
 * a user moves to another position. Cancelable. Detail `{ value, count }`.
 * @fires {CustomEvent<CarouselChangeDetail>} carousel-change - After the
 * position or the number of positions changes, for any reason. Detail
 * `{ index, count }`.
 *
 * @csspart carousel - The region.
 */
@customElement('shadcn-carousel')
export class Carousel extends LitElement {
  static override styles = [
    hostStyles,
    srOnly,
    css`
      :host {
        display: block;
        position: relative;
      }

      .carousel {
        position: relative;
      }
    `,
  ];

  /** The direction the slides move in. */
  @property({ type: String, reflect: true }) orientation: CarouselOrientation = 'horizontal';

  /** Where the current slide sits in the view. */
  @property({ type: String, reflect: true }) align: CarouselAlign = 'start';

  /** Goes from the last position to the first, and back. */
  @property({ type: Boolean, reflect: true }) loop = false;

  /** Moves on by itself. */
  @property({ type: Boolean, reflect: true }) autoplay = false;

  /** Milliseconds each position is shown for under `autoplay`. */
  @property({ type: Number, attribute: 'autoplay-delay' }) autoplayDelay = 4000;

  /** The name of the region, when it has no `aria-label`. */
  @property({ type: String }) label = 'Carousel';

  /** The name of each slide. `{index}` and `{count}` are filled in. */
  @property({ type: String, attribute: 'slide-label' }) slideLabel = '{index} of {count}';

  /** What is announced when a user moves. `{index}` and `{count}` are filled in. */
  @property({ type: String, attribute: 'status-label' }) statusLabel = 'Slide {index} of {count}';

  @state() private status = '';

  private _index = 0;
  private content?: CarouselContent;
  private layout?: CarouselLayout;
  /** The first slide of the current position, which stays in view when slides come and go. */
  private anchor?: HTMLElement;
  private told = '';
  private stopped = false;
  private hovered = false;
  private reduced?: MediaQueryList;
  private timer?: ReturnType<typeof setTimeout>;
  private readonly provider = new ContextProvider(this, { context: carouselContext });

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.carousel'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
    this.addEventListener('keydown', this.handleKeyDown);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('pointerenter', () => this.hover(true));
    this.addEventListener('pointerleave', () => this.hover(false));
  }

  /** The current position, from 0. */
  @property({ type: Number, reflect: true, noAccessor: true })
  get index(): number {
    return this._index;
  }

  set index(value: number) {
    const old = this._index;
    this.refresh();
    const wanted = Math.max(0, Math.trunc(Number(value) || 0));
    const next = this.count ? Math.min(wanted, this.count - 1) : wanted;
    this.anchor = undefined;
    this.moveTo(next);
    // Asked for more than there is, the attribute still says something else.
    this.requestUpdate('index', next === old && next !== wanted ? wanted : old);
  }

  /** The number of positions. */
  get count(): number {
    return this.layout?.offsets.length ?? 0;
  }

  get canScrollPrevious(): boolean {
    return this.count > 1 && (this.loop || this._index > 0);
  }

  get canScrollNext(): boolean {
    return this.count > 1 && (this.loop || this._index < this.count - 1);
  }

  /** Whether autoplay is running, or waiting for the pointer to leave. */
  get playing(): boolean {
    return this.autoplay && !this.stopped && !this.reduced?.matches;
  }

  /** Moves to the position before. */
  scrollPrevious(): void {
    this.refresh();
    const next = this.step(-1);
    if (next !== undefined) this.index = next;
  }

  /** Moves to the position after. */
  scrollNext(): void {
    this.refresh();
    const next = this.step(1);
    if (next !== undefined) this.index = next;
  }

  /** Moves to the position that shows the slide, from 0. */
  scrollToSlide(slide: number): void {
    this.refresh();
    const snaps = this.layout?.snapOf;
    if (!snaps?.length) this.index = slide;
    else this.index = snaps[Math.max(0, Math.min(snaps.length - 1, Math.trunc(slide)))];
  }

  /** Starts autoplay again after it was stopped. Needs `autoplay`. */
  play(): void {
    this.stopped = false;
    this.playingChanged();
  }

  /** Stops autoplay until `play()`. */
  pause(): void {
    this.stopped = true;
    this.playingChanged();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.reduced = reducedMotion();
    this.reduced.addEventListener('change', this.playingChanged);
    document.addEventListener('visibilitychange', this.schedule);
    this.playingChanged();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.reduced?.removeEventListener('change', this.playingChanged);
    document.removeEventListener('visibilitychange', this.schedule);
    clearTimeout(this.timer);
    this.hovered = false;
  }

  /** @internal */
  attach(content: CarouselContent): void {
    if (this.content === content) return;
    this.content = content;
    this.refresh();
  }

  /** @internal */
  detach(content: CarouselContent): void {
    if (this.content !== content) return;
    this.content = undefined;
    this.layout = undefined;
    this.changed();
  }

  /**
   * @internal Measures the slides again and, if anything moved, puts the current
   * one back in place. Returns whether it did.
   */
  refresh(): boolean {
    const content = this.content;
    if (!content) return false;
    const layout = measure(content.slides(), content.viewport, this.orientation, this.align);
    // Not shown at the moment: what is known stays.
    if (!layout) return false;
    content.label(layout.items, this.slideLabel);
    if (layout.signature === this.layout?.signature) return false;
    const before = this.count;
    this.layout = layout;

    const count = layout.offsets.length;
    if (count) {
      const slide = this.anchor ? layout.items.indexOf(this.anchor) : -1;
      this._index = slide >= 0 ? layout.snapOf[slide] : Math.min(this._index, count - 1);
      this.anchor = layout.items[layout.snapOf.indexOf(this._index)];
      content.jump(layout.offsets[this._index]);
    }
    content.reveal(layout, layout.offsets[this._index] ?? 0);
    this.changed();
    this.requestUpdate('index');
    if (count !== before) this.schedule();
    return true;
  }

  /** @internal The user's own scrolling has reached `offset`. */
  scrolledTo(offset: number): boolean {
    if (!this.layout?.offsets.length) return true;
    const nearest = nearestSnap(this.layout, offset);
    this.content!.reveal(this.layout, offset);
    return nearest === this._index || this.request(nearest);
  }

  /** @internal Scrolls back to the current position. */
  restore(): void {
    this.moveTo(this._index);
  }

  /** @internal Where the current position is. */
  get offset(): number {
    return this.layout?.offsets[this._index] ?? 0;
  }

  /** @internal A button, a key or a drag asks for the position a step away. */
  userStep(by: number): void {
    this.refresh();
    const next = this.step(by);
    if (next !== undefined) this.userMove(next);
  }

  /** @internal A drag has ended at `offset`, having gone `forward` pixels. */
  dragEnd(offset: number, forward: number): void {
    const layout = this.layout;
    if (!layout?.offsets.length) return;
    let next = nearestSnap(layout, offset);
    const flick = Math.min(50, layout.view * 0.15);
    // Past the threshold a drag means "the next one", even short of half way.
    if (next === this._index && Math.abs(forward) > flick) next = this.step(Math.sign(forward)) ?? next;
    if (next === this._index) this.restore();
    else this.userMove(next);
  }

  private step(by: number): number | undefined {
    const next = this._index + by;
    if (next >= 0 && next < this.count) return next;
    if (!this.loop || this.count < 2) return undefined;
    return (next + this.count) % this.count;
  }

  private userMove(next: number): void {
    if (this.request(next)) this.moveTo(next);
    else this.restore();
  }

  /** Asks the page about a user's move and, unless refused, makes it the current position. */
  private request(next: number): boolean {
    const event = new CustomEvent<CarouselValueChangeDetail>('carousel-value-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { value: next, count: this.count },
    });
    if (!this.dispatchEvent(event)) return false;
    const old = this._index;
    this._index = next;
    this.anchor = this.layout?.items[this.layout.snapOf.indexOf(next)];
    this.stopped = true;
    this.status = this.statusLabel.replace('{index}', String(next + 1)).replace('{count}', String(this.count));
    this.requestUpdate('index', old);
    this.playingChanged();
    this.changed();
    return true;
  }

  private moveTo(next: number): void {
    this._index = next;
    const { layout, content } = this;
    if (layout?.offsets.length && content) {
      this.anchor = layout.items[layout.snapOf.indexOf(next)];
      const offset = layout.offsets[next];
      content.reveal(layout, offset);
      content.scrollToOffset(offset, this.reduced?.matches ? 'instant' : 'smooth');
    }
    this.changed();
    this.schedule();
  }

  private changed(): void {
    this.requestUpdate();
    const detail = { index: this._index, count: this.count };
    const told = `${detail.index}/${detail.count}`;
    if (told === this.told || (!this.told && !detail.count)) return;
    this.told = told;
    const init = { bubbles: true, composed: true, detail };
    this.dispatchEvent(new CustomEvent<CarouselChangeDetail>('carousel-change', init));
    this.content?.dispatchEvent(new CustomEvent<CarouselChangeDetail>('carousel-select', init));
  }

  private hover(hovered: boolean): void {
    this.hovered = hovered;
    this.schedule();
  }

  private playingChanged = (): void => {
    this.requestUpdate();
    this.schedule();
  };

  private schedule = (): void => {
    clearTimeout(this.timer);
    if (!this.isConnected || !this.playing || this.hovered || document.hidden || this.count < 2) return;
    this.timer = setTimeout(() => this.moveTo((this._index + 1) % this.count), Math.max(0, this.autoplayDelay));
  };

  private handleFocusIn = (event: FocusEvent): void => {
    // The button that stops it must not change what it says as it is reached.
    if (inside(event, this).some((element) => element instanceof CarouselAutoplay)) return;
    if (this.autoplay) this.pause();
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    let [back, forward] =
      this.orientation === 'vertical' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    if (this.orientation !== 'vertical' && isRtl(this)) [back, forward] = [forward, back];
    if (event.key !== back && event.key !== forward) return;
    if (inside(event, this).some((element) => element.matches(usesArrows))) {
      this.content?.holdStill();
      return;
    }
    event.preventDefault();
    this.userStep(event.key === forward ? 1 : -1);
    this.content?.keepFocus();
  };

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('loop') || changed.has('autoplay') || changed.has('autoplayDelay')) this.schedule();
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has('orientation') || changed.has('align') || changed.has('slideLabel')) {
      // The content has to take the new direction on before it can be measured.
      void this.content?.updateComplete.then(() => this.refresh());
    }
    const value: CarouselContextValue = {
      root: this,
      orientation: this.orientation,
      align: this.align,
      index: this._index,
      count: this.count,
      previous: this.canScrollPrevious,
      next: this.canScrollNext,
      playing: this.playing,
      autoplay: this.autoplay && !this.reduced?.matches,
    };
    const old = this.provider.value;
    const same = old && (Object.keys(value) as (keyof CarouselContextValue)[]).every((key) => old[key] === value[key]);
    if (!same) this.provider.setValue(value);
  }

  override render() {
    return html`<div
        part="carousel"
        class="carousel"
        role="region"
        aria-roledescription="carousel"
      >
        <slot></slot>
      </div>
      <span class="name" hidden>${this.label}</span>
      <div class="sr-only" role="status">${this.status}</div>`;
  }
}

/**
 * The scrolling part of a carousel.
 *
 * The space between slides is `--carousel-gap` and the size of each is
 * `--carousel-item-size`, a width, or a height in a vertical carousel. A slide
 * can also set its own `flex-basis`. A vertical carousel is
 * `--carousel-height` high.
 *
 * @element shadcn-carousel-content
 *
 * @slot - `shadcn-carousel-item` elements.
 *
 * @fires {CustomEvent<CarouselChangeDetail>} carousel-select - Deprecated: use
 * `carousel-change` on the carousel.
 *
 * @csspart viewport - The scroll container. It takes focus, and is a group named by `label`.
 * @csspart content - The row of slides.
 *
 * @cssprop --carousel-gap - Space between slides.
 * @cssprop --carousel-height - Height of a vertical carousel.
 * @cssprop --carousel-item-size - Width or height of each slide.
 */
@customElement('shadcn-carousel-content')
export class CarouselContent extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: block;
        min-width: 0;
      }

      .viewport {
        --_carousel-pad-inline: var(--carousel-gap, var(--spacing-4));
        --_carousel-pad-block: 0px;
        --_carousel-snap: start;
        overflow: auto hidden;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
        scroll-snap-type: x mandatory;
        border-radius: var(--radius-md);
        outline: none;
      }

      .viewport::-webkit-scrollbar {
        display: none;
      }

      .viewport:focus-visible {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
        outline-offset: -3px;
      }

      .content {
        display: flex;
        margin-inline-start: calc(-1 * var(--_carousel-pad-inline));
      }

      .vertical {
        --_carousel-pad-inline: 0px;
        --_carousel-pad-block: var(--carousel-gap, var(--spacing-4));
        height: var(--carousel-height, 24rem);
        overflow: hidden auto;
        overscroll-behavior: auto;
        scroll-snap-type: y mandatory;
      }

      .vertical .content {
        flex-direction: column;
        height: calc(100% + var(--_carousel-pad-block));
        margin-block-start: calc(-1 * var(--_carousel-pad-block));
      }

      .center {
        --_carousel-snap: center;
      }

      .end {
        --_carousel-snap: end;
      }

      /* A drag moves it freely; snapping resumes where the drag lets it go. */
      .dragging {
        scroll-snap-type: none;
        cursor: grabbing;
        -webkit-user-select: none;
        user-select: none;
      }
    `,
  ];

  /** The direction, taken from the carousel. */
  @property({ type: String, reflect: true }) orientation: CarouselOrientation = 'horizontal';

  /** The name of the scroll container. */
  @property({ type: String, attribute: 'label' }) accessibleName = 'Slides';

  @state() private align: CarouselAlign = 'start';
  @state() private dragging = false;

  private root?: Carousel;
  private resizing?: ResizeObserver;
  /** Where a scroll this element started is going. */
  private target?: number;
  private refused = false;
  private frame = 0;
  private timer?: ReturnType<typeof setTimeout>;
  /** The slides this element made inert. */
  private outOfReach = new WeakSet<HTMLElement>();
  private press?: { id: number; x: number; y: number; scroll: number; claimed: boolean };
  private pressed = false;
  private moved?: { x: number; y: number };

  constructor() {
    super();
    new ContextConsumer(this, {
      context: carouselContext,
      subscribe: true,
      callback: (value) => {
        // The carousel provides nothing until it has rendered once.
        if (!value) return;
        this.root = value.root;
        this.orientation = value.orientation;
        this.align = value.align;
        value.root.attach(this);
      },
    });
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.viewport'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
    this.addEventListener('dragstart', (event) => event.preventDefault());
    this.addEventListener('click', this.handleClick, true);
  }

  /** The number of slides. */
  get itemCount(): number {
    return this.slides().length;
  }

  /** Moves to the position that shows the slide, from 0. */
  scrollToSlide(slide: number): void {
    this.root?.scrollToSlide(slide);
  }

  /** @internal */
  get viewport(): HTMLElement {
    return this.renderRoot.querySelector<HTMLElement>('.viewport')!;
  }

  /** @internal */
  slides(): CarouselItem[] {
    const slot = this.renderRoot?.querySelector('slot');
    const elements = slot ? slot.assignedElements({ flatten: true }) : [...this.children];
    return elements.filter((element): element is CarouselItem => element instanceof CarouselItem);
  }

  /** @internal */
  label(items: readonly HTMLElement[], template: string): void {
    items.forEach((item, index) => {
      const slide = item as CarouselItem;
      slide.position = index + 1;
      slide.count = items.length;
      slide.template = template;
    });
  }

  private get position(): number {
    const { viewport } = this;
    // Right to left, the scroll position runs from 0 down.
    return this.orientation === 'vertical' ? viewport.scrollTop : Math.abs(viewport.scrollLeft);
  }

  private scrollOptions(offset: number): ScrollToOptions {
    if (this.orientation === 'vertical') return { top: offset };
    return { left: isRtl(this.viewport) ? -offset : offset };
  }

  /** @internal */
  jump(offset: number): void {
    if (this.press?.claimed) return;
    this.target = undefined;
    this.viewport.scrollTo({ ...this.scrollOptions(offset), behavior: 'instant' });
  }

  /**
   * @internal Until the key being pressed has done its work. WebKit scrolls with
   * an arrow key that a text field has no use for, its caret being at the end.
   */
  holdStill(): void {
    const { style } = this.viewport;
    style.overflow = 'hidden';
    setTimeout(() => (style.overflow = ''));
  }

  /** @internal */
  scrollToOffset(offset: number, behavior: ScrollBehavior): void {
    if (Math.abs(this.position - offset) < 2) {
      // A smooth scroll that has yet to leave here would go on to its own target.
      this.viewport.scrollTo({ ...this.scrollOptions(offset), behavior: 'instant' });
      this.target = undefined;
      this.dragging = false;
      return;
    }
    this.target = offset;
    this.viewport.scrollTo({ ...this.scrollOptions(offset), behavior });
    this.settleAfter(SCROLL_TIMEOUT);
  }

  /** @internal Takes the slides that `offset` leaves out of view out of reach. */
  reveal(layout: CarouselLayout, offset: number): void {
    const focused = deepActiveElement();
    layout.items.forEach((item, index) => {
      const { start, size } = layout.boxes[index];
      const shown = Math.min(start + size, offset + layout.view) - Math.max(start, offset);
      const out = shown < Math.min(size, layout.view) / 2 - 1 && !flatContains(item, focused);
      if (out === this.outOfReach.has(item)) return;
      // A slide the page made inert itself is left as it is.
      if (out && item.inert) return;
      item.inert = out;
      if (out) this.outOfReach.add(item);
      else this.outOfReach.delete(item);
    });
  }

  /** @internal After a key moved away from the slide with focus, keeps focus in the carousel. */
  keepFocus(): void {
    const layout = this.layout();
    const focused = deepActiveElement();
    const holder = layout?.items.find((item) => flatContains(item, focused));
    if (!layout || !holder) return;
    const { start, size } = layout.boxes[layout.items.indexOf(holder)];
    const offset = this.root!.offset;
    if (Math.min(start + size, offset + layout.view) - Math.max(start, offset) >= Math.min(size, layout.view) / 2 - 1) {
      return;
    }
    this.viewport.focus({ preventScroll: true });
    this.reveal(layout, offset);
  }

  private layout(): CarouselLayout | undefined {
    const root = this.root;
    if (!root) return undefined;
    return measure(this.slides(), this.viewport, root.orientation, root.align) ?? undefined;
  }

  private settleAfter(time: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(this.settled, time);
  }

  private settled = (): void => {
    clearTimeout(this.timer);
    if (this.press?.claimed) return;
    this.target = undefined;
    this.dragging = false;
    if (this.refused) {
      this.refused = false;
      this.root?.restore();
    }
  };

  private handleScroll(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      const root = this.root;
      if (!root || this.press?.claimed) return;
      // A change of layout moves the scroll position too, and is not the user's.
      if (root.refresh()) return;
      if (this.target !== undefined) {
        if (Math.abs(this.position - this.target) < 2) this.settled();
        else this.settleAfter(SCROLL_TIMEOUT);
        return;
      }
      if (!this.refused) this.refused = !root.scrolledTo(this.position);
      this.settleAfter(SCROLL_END);
    });
  }

  private takeOver(): void {
    this.target = undefined;
  }

  private handleWheel(event: WheelEvent): void {
    const along =
      this.orientation === 'vertical'
        ? Math.abs(event.deltaY) > Math.abs(event.deltaX)
        : Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.shiftKey;
    if (along) this.takeOver();
  }

  private handlePointerDown(event: PointerEvent): void {
    this.moved = undefined;
    this.pressed = false;
    if (event.pointerType !== 'mouse') {
      this.takeOver();
      return;
    }
    if (event.button !== 0 || event.defaultPrevented || (this.root?.count ?? 0) < 2) return;
    if (inside(event, this.viewport).some((element) => element.matches(usesArrows))) return;
    this.pressed = true;
    this.press = { id: event.pointerId, x: event.clientX, y: event.clientY, scroll: 0, claimed: false };
  }

  private handleMouseDown(event: MouseEvent): void {
    if (!this.pressed) return;
    // Otherwise a drag that starts on text selects it. Controls keep their focus.
    const control = inside(event, this.viewport).some((element) =>
      element.matches('a[href], button, summary, label, [tabindex]'),
    );
    if (!control) event.preventDefault();
  }

  private handlePointerMove(event: PointerEvent): void {
    const press = this.press;
    if (!press || event.pointerId !== press.id) return;
    if (!(event.buttons & 1)) {
      this.endDrag();
      return;
    }
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    const vertical = this.orientation === 'vertical';
    if (!press.claimed) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return;
      // An inner carousel going the same way has the drag already.
      const along = vertical ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) >= Math.abs(dy);
      if (!along || claimed.has(event)) {
        this.press = undefined;
        return;
      }
      claimed.add(event);
      press.claimed = true;
      press.scroll = vertical ? this.viewport.scrollTop : this.viewport.scrollLeft;
      this.viewport.setPointerCapture(event.pointerId);
      this.takeOver();
      this.dragging = true;
      this.viewport.classList.add('dragging');
      getSelection()?.removeAllRanges();
    } else {
      claimed.add(event);
    }
    this.moved = { x: dx, y: dy };
    if (vertical) this.viewport.scrollTop = press.scroll - dy;
    else this.viewport.scrollLeft = press.scroll - dx;
  }

  private endDrag(): void {
    const press = this.press;
    this.press = undefined;
    if (!press?.claimed) return;
    const { x, y } = this.moved ?? { x: 0, y: 0 };
    const forward = this.orientation === 'vertical' ? -y : isRtl(this.viewport) ? x : -x;
    this.root?.dragEnd(this.position, forward);
    if (this.target === undefined) this.dragging = false;
  }

  private handleClick = (event: MouseEvent): void => {
    if (!this.moved) return;
    this.moved = undefined;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  override connectedCallback(): void {
    super.connectedCallback();
    this.resizing = new ResizeObserver(() => this.root?.refresh());
    void this.updateComplete.then(() => this.observe());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.resizing?.disconnect();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    this.root?.detach(this);
    this.press = undefined;
  }

  private observe(): void {
    this.resizing?.disconnect();
    this.resizing?.observe(this.viewport);
    for (const slide of this.slides()) this.resizing?.observe(slide);
  }

  private async handleSlotChange(): Promise<void> {
    await Promise.all(this.slides().map((slide) => slide.updateComplete));
    this.observe();
    this.root?.refresh();
  }

  protected override render() {
    const classes = `viewport ${this.orientation} ${this.align}${this.dragging ? ' dragging' : ''}`;
    return html`<div
      part="viewport"
      class=${classes}
      role="group"
      tabindex="0"
      @scroll=${this.handleScroll}
      @wheel=${{ handleEvent: (event: WheelEvent) => this.handleWheel(event), passive: true }}
      @touchstart=${{ handleEvent: () => this.takeOver(), passive: true }}
      @pointerdown=${this.handlePointerDown}
      @mousedown=${this.handleMouseDown}
      @pointermove=${this.handlePointerMove}
      @pointerup=${this.endDrag}
      @pointercancel=${this.endDrag}
      @lostpointercapture=${this.endDrag}
    >
      <div part="content" class="content"><slot @slotchange=${this.handleSlotChange}></slot></div>
    </div>
    <span class="name" hidden>${this.accessibleName}</span>`;
  }
}

/** Pointer events a carousel has taken as a drag of its own, so that one around it lets them be. */
const claimed = new WeakSet<Event>();

/**
 * One slide. It is a group named "2 of 5" by its place; say otherwise with
 * `aria-label`.
 *
 * @element shadcn-carousel-item
 *
 * @slot - The content of the slide.
 *
 * @csspart item - The box around the content.
 */
@customElement('shadcn-carousel-item')
export class CarouselItem extends LitElement {
  static override styles = [
    hostStyles,
    css`
      :host {
        display: block;
        box-sizing: border-box;
        flex: 0 0 var(--carousel-item-size, 100%);
        min-width: 0;
        min-height: 0;
        scroll-snap-align: var(--_carousel-snap, start);
        scroll-margin-inline-start: calc(-1 * var(--_carousel-pad-inline, 0px));
        scroll-margin-block-start: calc(-1 * var(--_carousel-pad-block, 0px));
      }

      .item {
        box-sizing: border-box;
        height: 100%;
        padding-inline-start: var(--_carousel-pad-inline, 0px);
        padding-block-start: var(--_carousel-pad-block, 0px);
      }
    `,
  ];

  /** The slide's place from 1, set by the carousel. */
  @property({ type: Number }) position = 1;

  /** The number of slides, set by the carousel. */
  @property({ type: Number }) count = 1;

  /** @internal */
  @property({ attribute: false }) template = '{index} of {count}';

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.item'),
      labelledBy: () => [this.renderRoot.querySelector('.name')],
    });
  }

  protected override render() {
    const name = this.template.replace('{index}', String(this.position)).replace('{count}', String(this.count));
    return html`<div part="item" class="item" role="group" aria-roledescription="slide"><slot></slot></div>
      <span class="name" hidden>${name}</span>`;
  }
}

/** A part that shows what the carousel around it is doing. */
abstract class CarouselControl extends LitElement {
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, delegatesFocus: true };

  static override styles = [
    hostStyles,
    srOnly,
    css`
      shadcn-button {
        --button-border-radius: var(--radius-full);
        pointer-events: auto;
        touch-action: manipulation;
      }
    `,
  ];

  /** The look of the button. */
  @property({ type: String }) variant: ButtonVariant = 'outline';

  /** The size of the button. */
  @property({ type: String }) size: ButtonSize = 'icon-sm';

  protected carousel?: CarouselContextValue;

  constructor() {
    super();
    new ContextConsumer(this, {
      context: carouselContext,
      subscribe: true,
      callback: (value) => {
        this.carousel = value;
        this.requestUpdate();
      },
    });
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
  }

  protected button(content: TemplateResult, label: string, off: boolean, held: boolean, press: () => void) {
    // A disabled button drops the focus it has, so one that has it only says it is disabled.
    return html`<shadcn-button
      exportparts="button"
      variant=${this.variant}
      size=${this.size}
      ?disabled=${off && !held}
      aria-disabled=${off && held ? 'true' : nothing}
      @button-click=${(event: Event) => event.stopPropagation()}
      @click=${() => {
        if (!off) press();
      }}
      ><slot>${content}<span class="sr-only">${label}</span></slot></shadcn-button
    >`;
  }
}

abstract class CarouselArrow extends CarouselControl {
  static override styles = [
    ...CarouselControl.styles,
    css`
      :host {
        position: absolute;
        z-index: 1;
        display: flex;
        inset-block: 0;
        align-items: center;
        pointer-events: none;
      }

      :host([orientation='vertical']) {
        inset-block: auto;
        inset-inline: 0;
        justify-content: center;
      }

      :host([dir-rtl]) svg {
        scale: -1 1;
      }
    `,
  ];

  /** Set when the button cannot move the carousel. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The direction, taken from the carousel. */
  @property({ type: String, reflect: true }) orientation: CarouselOrientation = 'horizontal';

  @state() private held = false;

  protected abstract readonly step: -1 | 1;
  protected abstract label: string;

  constructor() {
    super();
    this.addEventListener('focusin', () => (this.held = true));
    this.addEventListener('focusout', () => (this.held = false));
  }

  protected override willUpdate(): void {
    const carousel = this.carousel;
    if (!carousel) return;
    this.orientation = carousel.orientation;
    this.disabled = !(this.step < 0 ? carousel.previous : carousel.next);
  }

  protected override updated(): void {
    this.toggleAttribute('dir-rtl', this.orientation !== 'vertical' && isRtl(this));
  }

  protected override render() {
    const vertical = this.orientation === 'vertical';
    const icon =
      this.step < 0
        ? vertical
          ? chevronUpIcon()
          : chevronLeftIcon()
        : vertical
          ? chevronDownIcon()
          : chevronRightIcon();
    return this.button(icon, this.label, this.disabled, this.held, () => this.carousel?.root.userStep(this.step));
  }
}

/**
 * The button to the position before. It sits outside the carousel, at its
 * start, or above a vertical one; leave room for it. A slotted element replaces
 * the icon and the label.
 *
 * @element shadcn-carousel-previous
 *
 * @slot - Content instead of the icon and label.
 *
 * @csspart button - The native button.
 *
 * @cssprop --carousel-control-offset - Distance from the carousel's edge.
 */
@customElement('shadcn-carousel-previous')
export class CarouselPrevious extends CarouselArrow {
  static override styles = [
    ...CarouselArrow.styles,
    css`
      :host {
        inset-inline-start: calc(-1 * var(--carousel-control-offset, 3rem));
      }

      :host([orientation='vertical']) {
        inset-block-start: calc(-1 * var(--carousel-control-offset, 3rem));
        inset-inline-start: 0;
      }
    `,
  ];

  /** The name of the button. */
  @property({ type: String }) override label = 'Previous slide';

  protected readonly step = -1;
}

/**
 * The button to the position after. It sits outside the carousel, at its end,
 * or below a vertical one; leave room for it. A slotted element replaces the
 * icon and the label.
 *
 * @element shadcn-carousel-next
 *
 * @slot - Content instead of the icon and label.
 *
 * @csspart button - The native button.
 *
 * @cssprop --carousel-control-offset - Distance from the carousel's edge.
 */
@customElement('shadcn-carousel-next')
export class CarouselNext extends CarouselArrow {
  static override styles = [
    ...CarouselArrow.styles,
    css`
      :host {
        inset-inline-end: calc(-1 * var(--carousel-control-offset, 3rem));
      }

      :host([orientation='vertical']) {
        inset-block-end: calc(-1 * var(--carousel-control-offset, 3rem));
        inset-inline-end: 0;
      }
    `,
  ];

  /** The name of the button. */
  @property({ type: String }) override label = 'Next slide';

  protected readonly step = 1;
}

const playShapes = svg`<polygon points="6 3 20 12 6 21 6 3" />`;
const pauseShapes = svg`<rect x="14" y="4" width="4" height="16" rx="1" /><rect x="6" y="4" width="4" height="16" rx="1" />`;

/**
 * The button that stops and starts autoplay. Put it first in the carousel, so
 * that it is reached first. It shows nothing when the carousel does not have
 * `autoplay`, or for a user who asks for reduced motion.
 *
 * @element shadcn-carousel-autoplay
 *
 * @slot - Content instead of the icon and label.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-carousel-autoplay')
export class CarouselAutoplay extends CarouselControl {
  static override styles = [
    ...CarouselControl.styles,
    css`
      :host {
        display: inline-flex;
      }

      :host([data-unused]) {
        display: none;
      }
    `,
  ];

  /** The name of the button while autoplay is stopped. */
  @property({ type: String, attribute: 'play-label' }) playLabel = 'Start automatic slide show';

  /** The name of the button while autoplay runs. */
  @property({ type: String, attribute: 'pause-label' }) pauseLabel = 'Stop automatic slide show';

  protected override updated(): void {
    this.toggleAttribute('data-unused', !this.carousel?.autoplay);
  }

  protected override render() {
    const playing = this.carousel?.playing ?? false;
    const icon = html`<svg
      width="1rem"
      height="1rem"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      ${playing ? pauseShapes : playShapes}
    </svg>`;
    return this.button(icon, playing ? this.pauseLabel : this.playLabel, false, false, () => {
      const root = this.carousel?.root;
      if (root?.playing) root.pause();
      else root?.play();
    });
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-carousel': Carousel;
    'shadcn-carousel-content': CarouselContent;
    'shadcn-carousel-item': CarouselItem;
    'shadcn-carousel-previous': CarouselPrevious;
    'shadcn-carousel-next': CarouselNext;
    'shadcn-carousel-autoplay': CarouselAutoplay;
  }
}
