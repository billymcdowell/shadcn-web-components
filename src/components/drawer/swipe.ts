/**
 * Reads a swipe on a drawer. A finger is read from touch events, because only
 * they can leave a scroll to the browser and still take over a drag; a mouse is
 * read from pointer events, and captured. Distances run toward the edge the
 * drawer is on: positive is the way that closes it.
 */
/** The way a swipe closes the drawer, which is also the edge it is on. */
export type SwipeDirection = 'up' | 'down' | 'left' | 'right';

export interface SwipeTarget {
  swipeDirection(): SwipeDirection;
  /** Whether a swipe may start now. */
  canSwipe(): boolean;
  /** Whether a swipe away from the edge resizes the drawer before it scrolls the content. */
  expandsFirst(): boolean;
  swipeStart(): void;
  swipeMove(distance: number): void;
  /** `velocity` is in px per millisecond, and zero if the finger had stopped. */
  swipeEnd(distance: number, velocity: number): void;
  swipeCancel(): void;
}

/** Movement under this is a press, not a swipe. */
const slop = 5;
/** The velocity is taken over this much of the end of a swipe. */
const velocityWindow = 100;

/** Elements that have their own use for a drag. */
const ownsDrag =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [data-swipe-ignore]';

interface Gesture {
  id: number;
  x: number;
  y: number;
  path: Element[];
  dragging: boolean;
  samples: { distance: number; time: number }[];
}

export class Swipe {
  private gesture?: Gesture;
  private swallowClick = false;

  constructor(
    private readonly target: SwipeTarget,
    private readonly root: ShadowRoot,
  ) {
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      listener: (event: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => root.addEventListener(type, listener as EventListener, options);

    on('touchstart', (event) => this.onTouchStart(event), { passive: true });
    on('touchmove', (event) => this.onTouchMove(event), { passive: false });
    on('touchend', (event) => this.onTouchEnd(event));
    on('touchcancel', () => this.cancel());
    on('pointerdown', (event) => this.onPointerDown(event));
    on('pointermove', (event) => this.onPointerMove(event));
    on('pointerup', (event) => this.onPointerUp(event));
    on('pointercancel', (event) => this.isMouse(event) && this.cancel());
    on('lostpointercapture', (event) => this.isMouse(event) && this.cancel());
    on('click', (event) => this.onClick(event), { capture: true });
  }

  /** Drops the gesture in progress without a word to the target. */
  reset(): void {
    this.gesture = undefined;
  }

  private cancel(): void {
    const dragging = this.gesture?.dragging;
    this.gesture = undefined;
    if (dragging) this.target.swipeCancel();
  }

  /** The elements from the one touched up to this shadow root, or nothing if the swipe is not ours. */
  private pathOf(event: Event): Element[] | undefined {
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(this.root)).filter((node): node is Element => node instanceof Element);
    // A dialog written inside this one has its own gestures.
    const dialog = inside.find((element) => element instanceof HTMLDialogElement);
    if (!dialog || dialog.getRootNode() !== this.root) return undefined;
    // The overlay is not the drawer.
    if (!inside.includes(this.root.querySelector('.panel')!)) return undefined;
    return inside.some((element) => element.matches(ownsDrag)) ? undefined : inside;
  }

  private begin(id: number, x: number, y: number, path: Element[], time: number): void {
    this.gesture = { id, x, y, path, dragging: false, samples: [{ distance: 0, time }] };
  }

  private along(x: number, y: number): { distance: number; across: number } {
    const gesture = this.gesture!;
    const direction = this.target.swipeDirection();
    const dx = x - gesture.x;
    const dy = y - gesture.y;
    const vertical = direction === 'up' || direction === 'down';
    const sign = direction === 'down' || direction === 'right' ? 1 : -1;
    return { distance: sign * (vertical ? dy : dx), across: Math.abs(vertical ? dx : dy) };
  }

  /**
   * Whether something between the finger and the drawer has its own use for this
   * movement: content that would scroll, or an element whose `touch-action` says
   * it handles drags this way itself, as a slider or a carousel does.
   */
  private taken(distance: number): boolean {
    const direction = this.target.swipeDirection();
    const vertical = direction === 'up' || direction === 'down';
    // Toward the start of the content when the finger moves down or right.
    const toStart = (direction === 'down' || direction === 'right') === distance > 0;
    // Scrolling content gives way to a drawer that has more to show.
    const expands = distance < 0 && this.target.expandsFirst();
    const pan = vertical ? /auto|manipulation|pan-y|pan-up|pan-down/ : /auto|manipulation|pan-x|pan-left|pan-right/;

    return this.gesture!.path.some((element) => {
      // The handle turns the browser's gestures off for the drawer's sake.
      if (element.classList.contains('handle') && element.getRootNode() === this.root) return false;
      const style = getComputedStyle(element);
      if (style.touchAction && !pan.test(style.touchAction)) return true;
      if (expands || !/auto|scroll/.test(vertical ? style.overflowY : style.overflowX)) return false;
      const max = vertical ? element.scrollHeight - element.clientHeight : element.scrollWidth - element.clientWidth;
      if (max <= 0) return false;
      // Right to left, `scrollLeft` counts down from zero.
      const position = vertical ? element.scrollTop : element.scrollLeft + (style.direction === 'rtl' ? max : 0);
      return toStart ? position > 0.5 : position < max - 0.5;
    });
  }

  /** Follows the finger or the mouse. Returns whether the movement is the drawer's. */
  private move(x: number, y: number, time: number): boolean {
    const gesture = this.gesture!;
    const { distance, across } = this.along(x, y);
    if (!gesture.dragging) {
      if (!distance && !across) return false;
      const beyond = Math.max(Math.abs(distance), across) >= slop;
      // A finger wavers as it sets off, so only a clear movement across gives up.
      if (across > Math.abs(distance)) {
        if (beyond) this.gesture = undefined;
        return false;
      }
      if (this.taken(distance)) {
        this.gesture = undefined;
        return false;
      }
      // Kept from the browser before it is far enough to tell, or it would scroll.
      if (!beyond) return true;
      gesture.dragging = true;
      this.target.swipeStart();
    }
    gesture.samples.push({ distance, time });
    while (gesture.samples.length > 2 && gesture.samples[0].time < time - velocityWindow) gesture.samples.shift();
    this.target.swipeMove(distance);
    return true;
  }

  private end(x: number, y: number, time: number): void {
    const gesture = this.gesture;
    if (!gesture) return;
    const { distance } = this.along(x, y);
    this.gesture = undefined;
    if (!gesture.dragging) return;
    this.swallowClick = true;

    const last = gesture.samples[gesture.samples.length - 1];
    const from = gesture.samples.find((sample) => sample.time >= time - velocityWindow);
    // A finger that rested before letting go was not flicking.
    const velocity =
      from && last.time >= time - velocityWindow ? (distance - from.distance) / Math.max(time - from.time, 16) : 0;
    this.target.swipeEnd(distance, velocity);
  }

  private onTouchStart(event: TouchEvent): void {
    this.swallowClick = false;
    // A second finger makes it a pinch, not a swipe.
    if (event.touches.length > 1) return this.cancel();
    const path = this.target.canSwipe() ? this.pathOf(event) : undefined;
    const touch = event.touches[0];
    if (path && touch) this.begin(touch.identifier, touch.clientX, touch.clientY, path, event.timeStamp);
  }

  private touchIn(touches: TouchList): Touch | undefined {
    return Array.from(touches).find((touch) => touch.identifier === this.gesture?.id);
  }

  private onTouchMove(event: TouchEvent): void {
    if (!this.gesture) return;
    const touch = this.touchIn(event.touches);
    if (!touch) return;
    // The browser is already scrolling.
    if (!event.cancelable && !this.gesture.dragging) return this.reset();
    if (this.move(touch.clientX, touch.clientY, event.timeStamp) && event.cancelable) event.preventDefault();
  }

  private onTouchEnd(event: TouchEvent): void {
    if (!this.gesture) return;
    const touch = this.touchIn(event.changedTouches);
    if (touch) this.end(touch.clientX, touch.clientY, event.timeStamp);
  }

  private isMouse(event: PointerEvent): boolean {
    return event.pointerType !== 'touch' && event.pointerType !== 'pen';
  }

  private onPointerDown(event: PointerEvent): void {
    this.swallowClick = false;
    if (!this.isMouse(event) || event.button !== 0 || !this.target.canSwipe()) return;
    const path = this.pathOf(event);
    // A mouse selects text in the content; it drags the drawer by what is around it.
    if (!path || path.includes(this.root.querySelector('.body')!)) return;
    this.begin(event.pointerId, event.clientX, event.clientY, path, event.timeStamp);
    // Or the drag selects the page's text.
    event.preventDefault();
    try {
      path[0].setPointerCapture(event.pointerId);
    } catch {
      // A pointer that a script made cannot be captured.
    }
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.isMouse(event) || this.gesture?.id !== event.pointerId) return;
    // The button was let go where no release was seen.
    if (!event.buttons) return this.cancel();
    this.move(event.clientX, event.clientY, event.timeStamp);
  }

  private onPointerUp(event: PointerEvent): void {
    if (!this.isMouse(event) || this.gesture?.id !== event.pointerId) return;
    this.end(event.clientX, event.clientY, event.timeStamp);
  }

  private onClick(event: MouseEvent): void {
    // A click from the keyboard has no press before it.
    if (!this.swallowClick || event.detail === 0) return;
    this.swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }
}
