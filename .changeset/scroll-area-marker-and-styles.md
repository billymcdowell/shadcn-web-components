---
"@billy_mcdowell/shadcn-web-components": minor
---

Scroll Area, Marker and Direction are new, with shadcn's `scroll-fade`,
`shimmer`, `typeset` and `no-scrollbar` styles.

**New**

- `shadcn-scroll-area` and `shadcn-scroll-bar`: the browser's own scrolling with
  bars drawn over the content, vertical and horizontal, right to left too.
  `type` chooses when they show and `scroll-fade` fades the edges. The viewport
  is in the Tab order only when nothing inside can take focus.
- `shadcn-marker`, `shadcn-marker-icon` and `shadcn-marker-content`: a status, a
  note or a labelled divider, as a link with `href` or around your own button.
  `shimmer` on the content marks text that is still coming.
- `shadcn-direction-provider`, with `getDirection()` and `onDirectionChange()`.
- Four stylesheets: `styles/scroll-fade.css`, `styles/shimmer.css`,
  `styles/typeset.css` and `styles/no-scrollbar.css`. Load the ones you use and
  add the class. For a shadow root, `scrollFade`, `shimmer`, `typeset`,
  `noScrollbar` and `registerScrollFadeProperties` are exported from `styles`.

**What you must do**

Nothing. The stylesheets apply only where you load them and use their classes.
