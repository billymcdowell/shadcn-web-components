/**
 * Positions a surface against an anchor in the browser's top layer: the Popover
 * API with `popover="manual"`, so the layer stack does the dismissing, and
 * Floating UI with the fixed strategy, so no ancestor clips it. Also the shared
 * enter and exit animation.
 *
 * The surface gets `data-state`, `data-side`, `data-align`, `left` and `top`,
 * and the custom properties `--available-width`, `--available-height`,
 * `--anchor-width`, `--anchor-height` and `--transform-origin`. It positions and
 * animates only; the layer stack, focus and ARIA are the caller's.
 */
import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide,
  offset,
  shift,
  size,
  type Middleware,
  type Placement,
} from '@floating-ui/dom';
import { css, type ReactiveController, type ReactiveControllerHost } from 'lit';
import { isRtl } from './direction.js';
import { exitAnimation } from './exit-animation.js';
import { deepActiveElement, flatContains } from './focus.js';

export type PhysicalSide = 'top' | 'right' | 'bottom' | 'left';
/** `inline-start` and `inline-end` follow the text direction. */
export type Side = PhysicalSide | 'inline-start' | 'inline-end';
/** Along the side. `start` and `end` follow the text direction. */
export type Align = 'start' | 'center' | 'end';

/** A point in the viewport, for a menu that opens where the user clicked. */
export interface Point {
  x: number;
  y: number;
}

export interface Position {
  side: Side;
  align: Align;
  /** Distance from the anchor in pixels. */
  sideOffset: number;
  /** Shift along the side in pixels. */
  alignOffset: number;
  /** Room kept between the surface and the edges of the viewport. */
  collisionPadding: number;
  /**
   * Where there is room on neither its side nor the opposite one, it goes beside
   * the anchor. Without this it takes the roomier of the two, and has to scroll.
   */
  mayGoBeside?: boolean;
}

export interface FloatingOptions {
  /** The element with `popover="manual"`. */
  surface: () => HTMLElement | null | undefined;
  anchor: () => Element | Point | null | undefined;
  position: () => Position;
  /** A square element inside the surface that points at the anchor. */
  arrow?: () => HTMLElement | null | undefined;
  /** It was placed, or placed again: the side and alignment may have changed. */
  placed?: () => void;
}

export const floatingStyles = css`
  /* \`[popover]\` in the browser's stylesheet centres it and draws a box. */
  .surface {
    position: fixed;
    inset: auto;
    top: 0;
    left: 0;
    box-sizing: border-box;
    width: max-content;
    height: fit-content;
    margin: 0;
    border: 0;
    padding: 0;
    overflow: visible;
    background: transparent;
    color: inherit;
    /* Forced colours drop box shadows but paint this outline. */
    outline: 1px solid transparent;
    transform-origin: var(--transform-origin);
    text-align: start;
    text-transform: none;
    text-indent: 0;
    letter-spacing: normal;
    white-space: normal;
    font-style: normal;
    font-weight: var(--font-normal);
    cursor: auto;
  }

  /* Nothing shows until there is somewhere to show it. */
  .surface:not([data-positioned]) {
    visibility: hidden;
  }

  /* Kept focusable, so scrolling the anchor out of view does not drop focus. */
  .surface[data-anchor-hidden] {
    opacity: 0;
    pointer-events: none;
  }

  @keyframes shadcn-popup-in {
    from {
      opacity: 0;
      transform: translate(var(--_slide-x, 0), var(--_slide-y, 0)) scale(0.95);
    }
  }

  @keyframes shadcn-popup-out {
    to {
      opacity: 0;
      transform: scale(0.95);
    }
  }

  /* It comes in from the anchor's side. */
  .surface[data-physical-side='bottom'] {
    --_slide-y: -0.5rem;
  }

  .surface[data-physical-side='top'] {
    --_slide-y: 0.5rem;
  }

  .surface[data-physical-side='right'] {
    --_slide-x: -0.5rem;
  }

  .surface[data-physical-side='left'] {
    --_slide-x: 0.5rem;
  }

  .surface[data-state='open'][data-positioned] {
    animation: shadcn-popup-in 100ms ease;
  }

  .surface[data-state='closed'] {
    animation: shadcn-popup-out 100ms ease forwards;
    pointer-events: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .surface[data-state][data-state] {
      animation: none;
    }
  }
`;

const opposite: Record<PhysicalSide, PhysicalSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

function physicalSide(side: Side, rtl: boolean): PhysicalSide {
  if (side === 'inline-start') return rtl ? 'right' : 'left';
  if (side === 'inline-end') return rtl ? 'left' : 'right';
  return side;
}

/** The side as the caller would name it: logical if the caller asked in logical terms. */
function namedSide(side: PhysicalSide, asked: Side, rtl: boolean): Side {
  if (!asked.startsWith('inline-') || side === 'top' || side === 'bottom') return side;
  return (side === 'left') !== rtl ? 'inline-start' : 'inline-end';
}

const reference = (anchor: Element | Point) =>
  anchor instanceof Element ? anchor : { getBoundingClientRect: () => new DOMRect(anchor.x, anchor.y, 0, 0) };

export class FloatingController implements ReactiveController {
  private phase: 'closed' | 'open' | 'closing' = 'closed';
  private tracked?: Element | Point;
  private stopTracking?: () => void;
  private run = 0;

  constructor(
    host: ReactiveControllerHost,
    private readonly options: FloatingOptions,
  ) {
    host.addController(this);
  }

  get state(): 'closed' | 'open' | 'closing' {
    return this.phase;
  }

  hostDisconnected(): void {
    this.stop();
  }

  /** Puts the surface in the top layer and places it. Resolves to whether it is still open. */
  async show(): Promise<boolean> {
    const surface = this.options.surface();
    if (!surface?.isConnected) return false;
    this.phase = 'open';
    surface.dataset.state = 'open';
    if (!surface.matches(':popover-open')) {
      delete surface.dataset.positioned;
      surface.showPopover();
    }
    await this.update();
    return (this.phase as string) === 'open' && surface.isConnected;
  }

  /** Plays the exit animation, then takes the surface out of the top layer. */
  async hide(): Promise<void> {
    const surface = this.options.surface();
    if (this.phase !== 'open' || !surface) return;
    this.phase = 'closing';
    surface.dataset.state = 'closed';
    await exitAnimation(surface);
    // It may have been opened again meanwhile.
    if ((this.phase as string) === 'closing') this.stop();
  }

  /** Removes it at once. */
  stop(): void {
    this.phase = 'closed';
    this.stopTracking?.();
    this.stopTracking = undefined;
    this.tracked = undefined;
    const surface = this.options.surface();
    if (!surface) return;
    if (surface.isConnected && surface.matches(':popover-open')) surface.hidePopover();
    delete surface.dataset.positioned;
    surface.dataset.state = 'closed';
  }

  /** Moves it back to the top of the browser's top layer. */
  restack(): void {
    const surface = this.options.surface();
    if (!surface?.matches(':popover-open')) return;
    const focused = deepActiveElement() as HTMLElement | null;
    const inside = !!focused && flatContains(surface, focused);
    surface.hidePopover();
    surface.showPopover();
    if (inside) focused.focus({ preventScroll: true });
  }

  /** Places it again, after the anchor or the options changed. */
  async update(): Promise<void> {
    if (this.phase === 'closed') return;
    const anchor = this.options.anchor();
    const surface = this.options.surface();
    if (!anchor || !surface) return;

    // Scrolling and resizing are followed only while something is open.
    if (anchor !== this.tracked) {
      this.stopTracking?.();
      this.tracked = anchor;
      this.stopTracking = autoUpdate(reference(anchor), surface, () => void this.place());
    }
    await this.place();
  }

  private async place(): Promise<void> {
    const anchor = this.tracked;
    const surface = this.options.surface();
    if (!anchor || !surface) return;
    const run = (this.run += 1);

    const { side, align, sideOffset, alignOffset, collisionPadding: padding, mayGoBeside } =
      this.options.position();
    const rtl = isRtl(surface);
    const physical = physicalSide(side, rtl);
    const arrowElement = this.options.arrow?.();
    let rects = { x: 0, y: 0, width: 0, height: 0 };

    const middleware: Middleware[] = [
      offset({
        mainAxis: sideOffset,
        crossAxis: align === 'center' ? alignOffset : 0,
        alignmentAxis: align === 'center' ? null : alignOffset,
      }),
      // Overflow along the side is for `shift`, not a reason to swap sides.
      flip({ padding, crossAxis: 'alignment', fallbackAxisSideDirection: mayGoBeside ? 'end' : 'none' }),
      shift({ padding }),
      size({
        padding,
        apply: ({ availableWidth, availableHeight, rects: measured }) => {
          rects = measured.reference;
          const set = (name: string, value: number) => surface.style.setProperty(name, `${value}px`);
          set('--available-width', Math.max(0, Math.floor(availableWidth)));
          set('--available-height', Math.max(0, Math.floor(availableHeight)));
          set('--anchor-width', rects.width);
          set('--anchor-height', rects.height);
        },
      }),
      ...(arrowElement ? [arrow({ element: arrowElement, padding: 6 })] : []),
      hide({ strategy: 'referenceHidden' }),
    ];

    const { x, y, placement, middlewareData } = await computePosition(reference(anchor), surface, {
      strategy: 'fixed',
      placement: (align === 'center' ? physical : `${physical}-${align}`) as Placement,
      middleware,
    });
    // A later run, or closing, makes this answer stale.
    if (run !== this.run || this.phase === 'closed') return;

    const [placedSide, placedAlign = 'center'] = placement.split('-') as [PhysicalSide, Align?];
    const ratio = window.devicePixelRatio || 1;
    const snap = (value: number) => Math.round(value * ratio) / ratio;
    surface.style.left = `${snap(x)}px`;
    surface.style.top = `${snap(y)}px`;
    surface.dataset.side = namedSide(placedSide, side, rtl);
    surface.dataset.physicalSide = placedSide;
    surface.dataset.align = placedAlign;
    surface.toggleAttribute('data-anchor-hidden', middlewareData.hide?.referenceHidden === true);

    // The point of the surface nearest the middle of the anchor.
    const originX = `${rects.x + rects.width / 2 - x}px`;
    const originY = `${rects.y + rects.height / 2 - y}px`;
    const before = `${-sideOffset}px`;
    const after = `calc(100% + ${sideOffset}px)`;
    const origin = {
      bottom: `${originX} ${before}`,
      top: `${originX} ${after}`,
      right: `${before} ${originY}`,
      left: `${after} ${originY}`,
    }[placedSide];
    surface.style.setProperty('--transform-origin', origin);

    if (arrowElement) {
      const { x: arrowX, y: arrowY } = middlewareData.arrow ?? {};
      Object.assign(arrowElement.style, {
        position: 'absolute',
        left: arrowX === undefined ? '' : `${arrowX}px`,
        top: arrowY === undefined ? '' : `${arrowY}px`,
        right: '',
        bottom: '',
      });
      arrowElement.style.setProperty(opposite[placedSide], `${-arrowElement.offsetWidth / 2}px`);
      arrowElement.dataset.side = surface.dataset.side;
    }
    surface.dataset.positioned = '';
    this.options.placed?.();
  }
}
