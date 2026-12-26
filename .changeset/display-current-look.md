---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Badge, Kbd, Spinner, Skeleton, Progress, Alert, Card, Avatar, Empty, Item,
Table and Typography have the current shadcn look and parts.

**New**

- Badge: `variant="ghost"` and `variant="link"`, links with `href`, `target`,
  `rel` and `download`, and `data-icon` on icons.
- `shadcn-kbd-group`.
- Spinner: `label` and `decorative`.
- Progress: `shadcn-progress-label` and `shadcn-progress-value`, `min`,
  `indeterminate`, `format`, `locale` and `value-text`.
- `shadcn-alert-action`. An `svg` child of an alert is placed as its icon.
- Card: `shadcn-card-action` and `size="sm"`.
- Avatar: `size`, `shadcn-avatar-badge`, `-group` and `-group-count`.
- Empty: `shadcn-empty-header`, `-media`, `-title`, `-description` and
  `-content`.
- Item: `variant`, `size`, links with `href`, `type="button"`, and
  `shadcn-item-group`, `-separator`, `-media`, `-content`, `-title`,
  `-description`, `-actions`, `-header` and `-footer`.
- Table: `selected` on rows, `colspan` from 2 to 12, `scope="row"` on heads,
  and `scroll-label`. A table that overflows can be scrolled with the keyboard.

**What you must do**

- **Check layouts.** Sizes, spacing, radii and type changed. Most visibly:
  - Spinner is 1rem by default, was 1.5rem. `sm` is 0.75rem and `lg` 1.5rem.
    It takes the colour of the text around it.
  - Progress is 0.25rem high, was 0.5rem.
  - Card has 1rem of padding and gap, was 1.5rem, and a smaller, lighter title.
    The footer is a tinted band.
  - Badge and Kbd are restyled. Kbd is no longer monospaced.
  - Table heads are in the text colour and the caption is centred.
  - Typography blocks now have space before them, except as a first child.
    Remove gaps you added around them.
- **Pad table cells with `::part(head)` and `::part(cell)`, and color the lines
  with `--table-border`.** A border set on a row or a section has no effect.
- **Use `href` or `type="button"` on an item that is clicked.** A plain item has
  no hover style or pointer cursor, and no longer has `role="option"` or
  `aria-selected`. `selected` sets `aria-current`.
- **Do not select on `[hidden]` for avatar images and fallbacks.** The avatar no
  longer sets it.
- **Announce loading yourself where a skeleton did it.** Skeleton is hidden from
  assistive technology and no longer sets `aria-busy` or `aria-live`.

**Behaviour**

- Under reduced motion, spinners and indeterminate progress bars fade in and out
  in place, and skeletons do not move.
- An alert keeps `role="alert"`. Set `role` on `shadcn-alert`, for example
  `role="status"`, to replace it.
- An item in a `shadcn-item-group` is a list item.
- Links in the text of Typography, Alert, Empty, Item, Field, Dialog and
  Accordion stay underlined when the page's reset removes underlines.
- Muted and destructive text on tinted backgrounds is closer to the text colour
  than upstream, to keep 4.5:1 contrast.

**Deprecated**

- The `item-click` event. Use `click`.
- The `label` property of `shadcn-progress`. Use `aria-label` or
  `shadcn-progress-label`.
