---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Tooltip and Hover Card are rebuilt on the floating base, and Alert Dialog, Sheet
and Drawer have the current shadcn look. Drawer can be swiped.

**What you must do**

- **Listen for `tooltip-open-change` and `hover-card-open-change` as the other
  overlays do.** They now fire before the change, can be cancelled, carry
  `{ open, reason }` and are silent when a script sets `open`. The reasons
  include `trigger-hover` and `trigger-focus`.
- **Style `::part(content)` on Tooltip and Hover Card.** Their content and root
  elements have no box of their own.
- **Write the Hover Card content after its trigger**, so that Tab reaches the
  links in the card next.
- **Do not rely on a tooltip on a touch screen.** It does not open there.
- **Set `--hover-card-width` if you relied on 20rem.** The default is 16rem.
- **Check Sheet and Drawer padding.** The panel no longer has any. Only the
  header and footer do, so give your own content some.
- **Check for a second close button in Sheet.** It now has one in the corner.
  Hide it with `show-close-button="false"`; reword it with `close-label`.
- **Check Alert Dialog footers.** Focus starts on Cancel. Action and Cancel draw
  a `shadcn-button` when you give them only text, styled with `variant` and
  `size`.
- **Add `show-swipe-handle` to a Drawer that should show a handle.** It is off by
  default, and is always shown with two or more snap points.

**Deprecated**

- `open` on the Tooltip and Hover Card trigger and content. Use `open` on the
  root.
- `contentId` on `shadcn-tooltip-content`. Use `id`.
- `direction` on `shadcn-drawer-content`. Use `swipe-direction` on
  `shadcn-drawer`: `down`, `up`, `left` or `right` for `bottom`, `top`, `left`
  and `right`. The attribute still works and wins, but it is no longer added to
  an element that does not have it.

**Removed**

- The `tooltip-enter`, `tooltip-leave`, `hover-card-enter` and `hover-card-leave`
  events, which the elements used among themselves, and `describedBy` on the
  tooltip trigger.

**Tooltip**

- Describes its control, including a `shadcn-button`. A press closes it, Escape
  closes only it, and the pointer can move onto it.
- New: `shadcn-tooltip-provider` shares a delay, and skips it from one tooltip to
  the next. `side`, `align` and offsets on the content.

**Hover Card**

- Opens on keyboard focus as well as hover, and stays while the pointer or focus
  is in the card.

**Alert Dialog**

- New: `size="sm"` on the content, `shadcn-alert-dialog-media`, and `variant`,
  `size` and `disabled` on Action and Cancel.
- `preventDefault()` on the Action's `click` keeps the dialog open, for work
  that may fail.

**Sheet**

- New: `side="inline-start"` and `inline-end`, which follow the text direction.

**Drawer**

- A swipe toward its edge closes it, with `reason` `swipe`. Content that scrolls
  scrolls first. A mouse drags it by the handle. Mark anything with its own use
  for a drag with `data-swipe-ignore`.
- New on `shadcn-drawer`: `swipe-direction`, `modal="false"`,
  `show-swipe-handle`, `snap-points`, `snap-point`, `snap-to-sequential-points`
  and the `drawer-snap-point-change` event.
- A drawer written inside another stacks on it.

**Button**

- The `destructive` variant's text is mixed with the foreground colour in dark
  mode too, to reach a contrast of 4.5:1 on the popover.
