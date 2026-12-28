/**
 * `no-scrollbar`: scrolls as before, with the bar hidden.
 *
 * Adapted from the `no-scrollbar` utility of shadcn/ui (`shadcn/tailwind.css`,
 * package `shadcn`), MIT License, Copyright (c) 2023 shadcn.
 *
 * On a page, load `styles/no-scrollbar.css` and add the class. In a shadow root,
 * add `noScrollbar` to the component's styles.
 *
 * `no-scrollbar.css` is written from this file by `npx vitest run src/styles -u`.
 */
import { css } from 'lit';

export const noScrollbar = css`
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }

  /* Safari before 18.2 has no scrollbar-width. */
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
`;
