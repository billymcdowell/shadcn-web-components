/**
 * `shimmer`: a highlight that sweeps across text, for text that is still coming.
 *
 * Adapted from the `shimmer` utility of shadcn/ui (`shadcn/tailwind.css`,
 * package `shadcn`), MIT License, Copyright (c) 2023 shadcn.
 *
 * On a page, load `styles/shimmer.css` and add the class. In a shadow root, add
 * `shimmer` to the component's styles.
 *
 * Tune it with `--shimmer-color`, `--shimmer-duration` (2s), `--shimmer-spread`
 * and `--shimmer-angle` (20deg). `shimmer-once`, `shimmer-reverse` and
 * `shimmer-none` are classes too.
 *
 * `shimmer.css` is written from this file by `npx vitest run src/styles -u`.
 */
import { css } from 'lit';

export const shimmer = css`
  @keyframes shadcn-shimmer {
    from { background-position: 100% 0; }
    to { background-position: 0 0; }
  }

  /* A browser that cannot work out the colours would paint the text with nothing. */
  @supports (color: oklch(from currentColor l c h)) {
    .shimmer {
      --_spread: var(--shimmer-spread, calc(3ch + 40px));
      --_highlight: var(
        --shimmer-color,
        light-dark(
          oklch(from currentColor l c h / calc(alpha * 0.2)),
          oklch(from currentColor max(0.8, calc(l + 0.4)) c h / calc(alpha + 0.4))
        )
      );
      background-image: linear-gradient(
        calc(90deg + var(--shimmer-angle, 20deg)),
        currentColor calc(50% - var(--_spread)),
        color-mix(in oklch, var(--_highlight), currentColor 50%) calc(50% - var(--_spread) * 0.5),
        var(--_highlight) 50%,
        color-mix(in oklch, var(--_highlight), currentColor 50%) calc(50% + var(--_spread) * 0.5),
        currentColor calc(50% + var(--_spread))
      );
      background-repeat: no-repeat;
      background-size: calc(200% + var(--_spread) * 2) 100%;
      background-position: 0 0;
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
      animation: shadcn-shimmer var(--shimmer-duration, 2s) linear infinite;
    }
  }

  .shimmer:dir(rtl) {
    animation-direction: reverse;
  }

  .shimmer.shimmer-reverse {
    animation-direction: reverse;
  }

  .shimmer.shimmer-reverse:dir(rtl) {
    animation-direction: normal;
  }

  .shimmer.shimmer-once {
    animation-iteration-count: 1;
  }

  .shimmer.shimmer-none {
    animation: none;
    background-image: none;
    -webkit-text-fill-color: currentColor;
  }

  /*
   * Plain text: still with reduced motion, and where backgrounds are replaced or
   * not printed.
   */
  @media (prefers-reduced-motion: reduce), (forced-colors: active), print {
    .shimmer {
      animation: none;
      background-image: none;
      -webkit-text-fill-color: currentColor;
    }
  }
`;
