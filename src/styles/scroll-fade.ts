/**
 * `scroll-fade`: the edges of a scroll container fade while there is more to
 * scroll to.
 *
 * Adapted from the `scroll-fade` utilities of shadcn/ui (`shadcn/tailwind.css`,
 * package `shadcn`), MIT License, Copyright (c) 2023 shadcn.
 *
 * On a page, load `styles/scroll-fade.css` and put a class on the element that
 * scrolls. In a shadow root, add `scrollFade` to the component's styles and call
 * `registerScrollFadeProperties()` when it connects: `@property` is ignored
 * there, and without it the fade snaps in instead of growing.
 *
 * `scroll-fade.css` is written from this file by `npx vitest run src/styles -u`.
 */
import { css, unsafeCSS } from 'lit';

/*
 * How much of an edge's fade shows, 0 to 1. The animations move a number rather
 * than the size, because Firefox cannot interpolate keyframes that use `var()`.
 */
const edge = (name: string): PropertyDefinition => ({ name, syntax: '<number>', inherits: false, initialValue: '0' });

const properties: PropertyDefinition[] = [
  edge('--scroll-fade-show-t'),
  edge('--scroll-fade-show-b'),
  edge('--scroll-fade-show-s'),
  edge('--scroll-fade-show-e'),
  // Not inherited, so that turning one fade off leaves those inside it alone.
  { name: '--scroll-fade-mask', syntax: '*', inherits: false },
];

const atRule = ({ name, syntax, inherits, initialValue }: PropertyDefinition): string =>
  `@property ${name} {\n  syntax: '${syntax}';\n  inherits: ${inherits};\n` +
  (initialValue === undefined ? '' : `  initial-value: ${initialValue};\n`) +
  '}';

/** Registers what the fade animates, for shadow roots. Safe to call again and again. */
export function registerScrollFadeProperties(): void {
  for (const property of properties) {
    try {
      CSS.registerProperty?.(property);
    } catch {
      // Already registered, here or by another copy of the library.
    }
  }
}

export const scrollFade = css`
  ${unsafeCSS(properties.map(atRule).join('\n'))}

  :where(.scroll-fade, .scroll-fade-y, .scroll-fade-x, .scroll-fade-t, .scroll-fade-b, .scroll-fade-s, .scroll-fade-e, .scroll-fade-l, .scroll-fade-r) {
    --_fade: var(--scroll-fade-size, min(12%, 2.5rem));
    --_fade-t: var(--scroll-fade-t-size, var(--_fade));
    --_fade-b: var(--scroll-fade-b-size, var(--_fade));
    --_fade-s: var(--scroll-fade-s-size, var(--_fade));
    --_fade-e: var(--scroll-fade-e-size, var(--_fade));
    --_reveal: var(--scroll-fade-reveal, 6rem);
  }

  .scroll-fade,
  .scroll-fade-y {
    --_mask: linear-gradient(
      to bottom,
      transparent 0,
      #000 calc(var(--scroll-fade-show-t, 0) * var(--_fade-t)),
      #000 calc(100% - var(--scroll-fade-show-b, 0) * var(--_fade-b)),
      transparent 100%
    );
  }

  .scroll-fade-t {
    --_mask: linear-gradient(to bottom, transparent 0, #000 calc(var(--scroll-fade-show-t, 0) * var(--_fade-t)), #000 100%);
  }

  .scroll-fade-b {
    --_mask: linear-gradient(to bottom, #000 0, #000 calc(100% - var(--scroll-fade-show-b, 0) * var(--_fade-b)), transparent 100%);
  }

  .scroll-fade-x {
    --_to: right;
    --_mask: linear-gradient(
      to var(--_to),
      transparent 0,
      #000 calc(var(--scroll-fade-show-s, 0) * var(--_fade-s)),
      #000 calc(100% - var(--scroll-fade-show-e, 0) * var(--_fade-e)),
      transparent 100%
    );
  }

  .scroll-fade-s {
    --_to: right;
    --_mask: linear-gradient(to var(--_to), transparent 0, #000 calc(var(--scroll-fade-show-s, 0) * var(--_fade-s)), #000 100%);
  }

  .scroll-fade-e {
    --_to: right;
    --_mask: linear-gradient(to var(--_to), #000 0, #000 calc(100% - var(--scroll-fade-show-e, 0) * var(--_fade-e)), transparent 100%);
  }

  .scroll-fade-x:dir(rtl),
  .scroll-fade-s:dir(rtl),
  .scroll-fade-e:dir(rtl) {
    --_to: left;
  }

  /* Left and right stay where they are, so right to left they swap which end of the scroll they follow. */
  .scroll-fade-l {
    --_mask: linear-gradient(to right, transparent 0, #000 calc(var(--scroll-fade-show-s, 0) * var(--_fade-s)), #000 100%);
  }

  .scroll-fade-r {
    --_mask: linear-gradient(to right, #000 0, #000 calc(100% - var(--scroll-fade-show-e, 0) * var(--_fade-e)), transparent 100%);
  }

  .scroll-fade-l:dir(rtl) {
    --_mask: linear-gradient(to right, transparent 0, #000 calc(var(--scroll-fade-show-e, 0) * var(--_fade-e)), #000 100%);
  }

  .scroll-fade-r:dir(rtl) {
    --_mask: linear-gradient(to right, #000 0, #000 calc(100% - var(--scroll-fade-show-s, 0) * var(--_fade-s)), transparent 100%);
  }

  .scroll-fade,
  .scroll-fade-y,
  .scroll-fade-x,
  .scroll-fade-t,
  .scroll-fade-b,
  .scroll-fade-s,
  .scroll-fade-e,
  .scroll-fade-l,
  .scroll-fade-r {
    -webkit-mask-image: var(--scroll-fade-mask, var(--_mask));
    mask-image: var(--scroll-fade-mask, var(--_mask));
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
  }

  @keyframes shadcn-scroll-fade-t {
    from { --scroll-fade-show-t: 0; }
    to { --scroll-fade-show-t: 1; }
  }

  @keyframes shadcn-scroll-fade-b {
    from { --scroll-fade-show-b: 1; }
    to { --scroll-fade-show-b: 0; }
  }

  @keyframes shadcn-scroll-fade-s {
    from { --scroll-fade-show-s: 0; }
    to { --scroll-fade-show-s: 1; }
  }

  @keyframes shadcn-scroll-fade-e {
    from { --scroll-fade-show-e: 1; }
    to { --scroll-fade-show-e: 0; }
  }

  /*
   * The fade follows the scroll position, not the clock: nothing moves by itself,
   * so reduced motion leaves it as it is. Content that does not scroll has no
   * timeline and no fade.
   */
  @supports (animation-timeline: scroll()) {
    .scroll-fade,
    .scroll-fade-y {
      animation:
        shadcn-scroll-fade-t 1ms ease-in-out both,
        shadcn-scroll-fade-b 1ms ease-in-out both;
      animation-timeline: scroll(self y), scroll(self y);
      animation-range: 0 var(--_reveal), calc(100% - var(--_reveal)) 100%;
    }

    .scroll-fade-x {
      animation:
        shadcn-scroll-fade-s 1ms ease-in-out both,
        shadcn-scroll-fade-e 1ms ease-in-out both;
      animation-timeline: scroll(self inline), scroll(self inline);
      animation-range: 0 var(--_reveal), calc(100% - var(--_reveal)) 100%;
    }

    .scroll-fade-t {
      animation: shadcn-scroll-fade-t 1ms ease-in-out both;
      animation-timeline: scroll(self y);
      animation-range: 0 var(--_reveal);
    }

    .scroll-fade-b {
      animation: shadcn-scroll-fade-b 1ms ease-in-out both;
      animation-timeline: scroll(self y);
      animation-range: calc(100% - var(--_reveal)) 100%;
    }

    .scroll-fade-s,
    .scroll-fade-l,
    .scroll-fade-r:dir(rtl) {
      animation: shadcn-scroll-fade-s 1ms ease-in-out both;
      animation-timeline: scroll(self inline);
      animation-range: 0 var(--_reveal);
    }

    .scroll-fade-e,
    .scroll-fade-r,
    .scroll-fade-l:dir(rtl) {
      animation: shadcn-scroll-fade-e 1ms ease-in-out both;
      animation-timeline: scroll(self inline);
      animation-range: calc(100% - var(--_reveal)) 100%;
    }
  }

  /* Without scroll-driven animations the edges stay faded. */
  @supports not (animation-timeline: scroll()) {
    .scroll-fade,
    .scroll-fade-y {
      --scroll-fade-show-t: 1;
      --scroll-fade-show-b: 1;
    }

    .scroll-fade-x {
      --scroll-fade-show-s: 1;
      --scroll-fade-show-e: 1;
    }

    .scroll-fade-t {
      --scroll-fade-show-t: 1;
    }

    .scroll-fade-b {
      --scroll-fade-show-b: 1;
    }

    .scroll-fade-s,
    .scroll-fade-l,
    .scroll-fade-r:dir(rtl) {
      --scroll-fade-show-s: 1;
    }

    .scroll-fade-e,
    .scroll-fade-r,
    .scroll-fade-l:dir(rtl) {
      --scroll-fade-show-e: 1;
    }
  }

  .scroll-fade-none {
    --scroll-fade-mask: none;
  }
`;
