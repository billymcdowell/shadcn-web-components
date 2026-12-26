---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Dialog and Popover are rebuilt, and Alert Dialog, Sheet and Drawer share the
Dialog's new base. Escape now closes only the top layer, a press outside closes
one layer at a time, focus moves in on open and returns on close, and open
content is in the browser's top layer, so no ancestor clips it.

**What you must do**

- **Listen for the new events.** `dialog-open-change`, `alert-dialog-open-change`,
  `sheet-open-change`, `drawer-open-change` and `popover-open-change` fire before
  a user action opens or closes, with `{ open, reason }`. `preventDefault()`
  keeps the current state. They no longer fire when a script sets `open`, and
  `reason` is new. The reasons are `trigger-press`, `close-press`, `escape-key`,
  `outside-press` and `focus-out` (popover only).
- **`open` and `close` no longer bubble.** They are deprecated. Listen on the
  element itself, or use the events above.
- **Style `::part(content)`, not the content element.** `shadcn-dialog-content`,
  `shadcn-alert-dialog-content`, `shadcn-sheet-content`,
  `shadcn-drawer-content` and `shadcn-popover-content` have no box of their own,
  so width, padding, border, shadow or `display` set on them do nothing. Remove
  popover rules such as `shadcn-popover:not([open]) > shadcn-popover-content`.
- **Give every dialog a name.** A dialog without a title is no longer called
  "Dialog". Add the title element, or `aria-label` on the content.
- **Check for a second close button.** `shadcn-dialog-content` now has one in the
  corner. Hide it with `show-close-button="false"`; reword it with `close-label`.
- **Remove `focus-trap` from your import map.** It is no longer a dependency.
- Firefox 125 or newer is needed.

**Deprecated**

- `shadcn-dialog-portal` and `shadcn-dialog-overlay` pass their content through
  and draw nothing. Remove them and keep the content. Style the overlay with
  `::part(overlay)`.
- `accessibleLabel` on Alert Dialog, Sheet and Drawer content. Use `aria-label`.

**Dialog**

- Current shadcn look. `shadcn-dialog-footer` can show a close button with
  `show-close-button`.
- Its title uses the `--font-heading` font if you set one.
- `disable-pointer-dismissal` on `shadcn-dialog` keeps a press outside from
  closing it.

**Popover**

- It now has a surface of its own, with the shadcn look. It was unstyled.
- It is a `dialog` named by `shadcn-popover-title` or else by its trigger. Focus
  moves in when it opens, and Tab can leave it, which closes it.
- New: `side`, `align`, `side-offset`, `align-offset` and `collision-padding` on
  the content, and `shadcn-popover-header`, `-title` and `-description`.

**Behaviour in all five**

- A trigger is one Tab stop. Around a control, the control carries the ARIA;
  around plain text, the trigger is the button.
- While a modal is open the rest of the page is inert. That includes anything you
  place outside it, such as a toast.
- `drawer` can be kept open with `dismissible="false"`.
- Sheet and Drawer content that is taller than its panel scrolls inside it.
- A component that uses Escape for itself keeps it from closing the dialog around
  it by calling `preventDefault()`.
