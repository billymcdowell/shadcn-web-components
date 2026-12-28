---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Sidebar is now the whole shadcn sidebar.

**New**

- `shadcn-sidebar-provider`, which holds the open state: `open`, `open-mobile`,
  `toggle()`, `sidebar-open-change` (cancelable), Ctrl+B or Cmd+B (`shortcut`),
  an optional cookie (`remember`) and `contained`.
- `side`, `variant` (`sidebar`, `floating`, `inset`) and `collapsible`
  (`offcanvas`, `icon`, `none`) on `shadcn-sidebar`.
- A sheet on narrow screens (`mobile-breakpoint`), with the same content
  elements, so their state is kept across a resize.
- `shadcn-sidebar-trigger`, `-rail`, `-inset`, `-header`, `-content`, `-footer`,
  `-separator`, `-input`, `-group`, `-group-label`, `-group-action`,
  `-group-content`, `-menu`, `-menu-item`, `-menu-button`, `-menu-action`,
  `-menu-badge`, `-menu-skeleton`, `-menu-sub`, `-menu-sub-item` and
  `-menu-sub-button`.

**What you must do**

- **Nothing for a `shadcn-sidebar` on its own.** `collapsed`, `--sidebar-width`
  and `--sidebar-collapsed-width` work as before. To get the new behaviour, put
  it in a `shadcn-sidebar-provider`.
- **Check its colors.** It uses the `--sidebar`, `--sidebar-foreground` and
  `--sidebar-border` tokens instead of `--background` and `--border`. A theme
  that does not set them gets the library's defaults.
- **Do not select an `<aside>`.** The column is a `div` with
  `role="complementary"`. Style it with `::part(sidebar)`.
- **Check its name to assistive technology.** The landmark is now called
  "Sidebar". Change it with `label` or `aria-label`, or set `landmark="none"`
  if you put your own landmark inside.

**Deprecated**

- Nothing.
