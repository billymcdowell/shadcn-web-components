/**
 * The base of what opens on hover and on keyboard focus: tooltips and hover
 * cards. The root decides when to open and close (delays, hover, focus, press),
 * the trigger and the content report to it, and the content keeps the gap to
 * the trigger hoverable, so reaching it does not depend on how fast the pointer
 * moves (WCAG 1.4.13).
 *
 * Touch has no hover: a finger opens nothing, and nor does the focus it leaves.
 */
import { css, type CSSResultGroup, type PropertyValues } from 'lit';
import { FloatingContent } from './floating-content.js';
import { deepActiveElement, flatContains } from './focus.js';
import { OverlayRoot, type OpenChangeReason } from './overlay-root.js';
import { OverlayTrigger } from './overlay-trigger.js';
import { triggerStyles } from './trigger.js';

type Part = 'trigger' | 'content';

/**
 * Whether the last thing the user did was press a pointer. An input shows a focus
 * ring after a click too, so `:focus-visible` alone cannot tell.
 */
let pointerWasLast = false;
let watchers = 0;
let watching: AbortController | undefined;

function watchInput(): () => void {
  watchers += 1;
  if (!watching) {
    watching = new AbortController();
    const options = { capture: true, signal: watching.signal };
    window.addEventListener('pointerdown', () => (pointerWasLast = true), options);
    window.addEventListener('keydown', () => (pointerWasLast = false), options);
  }
  return () => {
    watchers -= 1;
    if (watchers) return;
    watching?.abort();
    watching = undefined;
  };
}

export abstract class HoverRoot extends OverlayRoot {
  private readonly over = new Set<Part>();
  private focusHeld = false;
  /** Closed while focus was on it: that focus does not open it again. */
  private dismissed = false;
  private openTimer?: ReturnType<typeof setTimeout>;
  private closeTimer?: ReturnType<typeof setTimeout>;
  private unwatch?: () => void;

  /** How long the pointer rests on the trigger before it opens, in milliseconds. */
  protected abstract get openWait(): number;
  /** How long after the pointer left before it closes, in milliseconds. */
  protected abstract get closeWait(): number;

  override connectedCallback(): void {
    super.connectedCallback();
    this.unwatch = watchInput();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unwatch?.();
    this.stopTimers();
    this.over.clear();
    this.focusHeld = false;
    this.dismissed = false;
  }

  private stopTimers(): void {
    clearTimeout(this.openTimer);
    clearTimeout(this.closeTimer);
  }

  private holds(node: Node | null): boolean {
    const parts = [...this.triggers, this.contentElement];
    return parts.some((part) => !!part && flatContains(part, node));
  }

  /** The pointer came onto a part, or left it. */
  hover(part: Part, event: PointerEvent, over: boolean): void {
    if (event.pointerType === 'touch') return;
    if (over) this.over.add(part);
    else this.over.delete(part);

    if (over) {
      clearTimeout(this.closeTimer);
      if (part !== 'trigger' || this.open) return;
      clearTimeout(this.openTimer);
      const wait = this.openWait;
      if (wait <= 0) this.requestOpenChange(true, 'trigger-hover');
      else this.openTimer = setTimeout(() => this.requestOpenChange(true, 'trigger-hover'), wait);
    } else if (!this.over.size) {
      this.stopTimers();
      if (!this.open || this.focusHeld) return;
      this.closeTimer = setTimeout(() => this.requestOpenChange(false, 'trigger-hover'), this.closeWait);
    }
  }

  /** Focus came into a part. */
  focusArrived(part: Part, event: FocusEvent): void {
    if (pointerWasLast) return;
    if (part === 'trigger') {
      const target = event.composedPath()[0] as Element;
      if (this.dismissed || !target.matches(':focus-visible')) return;
      this.stopTimers();
      this.requestOpenChange(true, 'trigger-focus');
    }
    this.focusHeld = this.open;
  }

  /** Focus left a part. */
  focusLeft(event: FocusEvent): void {
    if (this.holds(event.relatedTarget as Node | null)) return;
    this.dismissed = false;
    if (!this.focusHeld) return;
    this.focusHeld = false;
    if (!this.over.size) this.requestOpenChange(false, 'focus-out');
  }

  /** Closes because the trigger was pressed, and stays closed. */
  closeByPress(): void {
    this.stopTimers();
    this.focusHeld = false;
    this.dismissed = true;
    this.requestOpenChange(false, 'trigger-press');
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (!changed.has('open') || this.open || !changed.get('open')) return;
    this.stopTimers();
    this.over.delete('content');
    this.focusHeld = false;
    this.dismissed ||= this.holds(deepActiveElement());
  }
}

export abstract class HoverTrigger extends OverlayTrigger {
  static override styles: CSSResultGroup = triggerStyles;

  protected abstract override get root(): HoverRoot | undefined;

  constructor() {
    super();
    this.addEventListener('pointerenter', (event) => this.enter(event));
    this.addEventListener('pointerleave', (event) => this.root?.hover('trigger', event, false));
    this.addEventListener('focusin', (event) => {
      if (!this.hasAttribute('disabled')) this.root?.focusArrived('trigger', event);
    });
    this.addEventListener('focusout', (event) => this.root?.focusLeft(event));
  }

  private enter(event: PointerEvent): void {
    // `disabled` on the wrapper turns it off. A disabled control inside does not.
    if (!this.hasAttribute('disabled')) this.root?.hover('trigger', event, true);
  }

  /** Pressing it does what its control does; nothing opens or closes by default. */
  protected override press(_event: Event): void {}

  protected override ariaFor(): Record<string, string | null> {
    return {};
  }
}

export const hoverStyles = css`
  :host {
    display: contents;
  }

  :host([hidden]) {
    display: none;
  }

  /* The gap to the trigger belongs to the content, so the pointer can cross it. */
  .bridge {
    position: absolute;
  }

  .surface[data-physical-side='top'] .bridge {
    inset: 100% 0 auto;
    height: var(--_gap);
  }

  .surface[data-physical-side='bottom'] .bridge {
    inset: auto 0 100%;
    height: var(--_gap);
  }

  .surface[data-physical-side='left'] .bridge {
    top: 0;
    bottom: 0;
    left: 100%;
    width: var(--_gap);
  }

  .surface[data-physical-side='right'] .bridge {
    top: 0;
    right: 100%;
    bottom: 0;
    width: var(--_gap);
  }
`;

export abstract class HoverContent extends FloatingContent {
  protected abstract override get root(): HoverRoot | undefined;

  constructor() {
    super();
    this.addEventListener('pointerenter', (event) => this.root?.hover('content', event, true));
    this.addEventListener('pointerleave', (event) => this.root?.hover('content', event, false));
    this.addEventListener('focusin', (event) => this.root?.focusArrived('content', event));
    this.addEventListener('focusout', (event) => this.root?.focusLeft(event));
  }

  /**
   * It takes no focus by itself. Where nothing had focus while the pointer kept
   * it open, giving some to the trigger would open it again.
   */
  protected override returnFocus(reason: OpenChangeReason | undefined): void {
    if (flatContains(this, deepActiveElement())) super.returnFocus(reason);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.surface?.style.setProperty('--_gap', `${Math.max(this.sideOffset, 0)}px`);
  }
}
