---
"@billy_mcdowell/shadcn-web-components": minor
---

Toast is added, as in current shadcn: `shadcn-toaster`, `shadcn-toast`,
`shadcn-toast-content`, `shadcn-toast-title`, `shadcn-toast-description`,
`shadcn-toast-action` and `shadcn-toast-close`, from `.../toast`.

**Breaking.** Sonner is now the deprecated 0.2.1 form of Toast, and looks and
behaves like it. `shadcn-sonner` and `toast()` still work, with the same
attributes, options and part names.

**New**

- `toast.add()`, `toast.update()` and `toast.close()`, `actionProps`, `priority`,
  an element of your own as content, and `createToastManager()` for a second
  toaster.
- Toasts stack with the newest in front and open on hover or focus. They can be
  swiped away, and timers stop while they are used or the page is hidden.
- F6 moves focus to the toasts. Errors are announced at once, others politely.
- A toast shown while a modal is open appears inside it, where it can be seen,
  pressed and heard.
- `toast-open-change` fires before a user closes a toast, and can refuse it.

**Changed in `shadcn-sonner`**

- Escape no longer closes the newest toast from anywhere on the page. It closes
  the toast that has focus.
- The toasts have the current look: 24rem wide, not 22rem, and stacked. An
  action has an outline button and a cancel a ghost button.
- On a window narrower than 640px they span its width, whatever the side of
  `position`.
- A promise that settles after its toast was closed no longer shows it again.
- Screen readers hear a toast from a hidden live region. A toast is a
  `dialog` element, not a list item with `role="status"` or `"alert"`, so tests
  or styles that relied on those need to change.

**What you must do**

- Nothing for `toast()`. In new code, use `shadcn-toaster` and import from
  `.../toast`.
- If two toasters are on a page, only the first shows the toasts of `toast()`.
  Give the other its own with `createToastManager()`.
