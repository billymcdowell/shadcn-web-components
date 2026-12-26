---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Context Menu and Menubar now work like Dropdown Menu, and Navigation Menu is
rebuilt as site navigation. All three have the current shadcn look and open in
the browser's top layer, so no ancestor clips them and they stay on screen.

**New**

- Context Menu and Menubar: groups, shortcuts, radio groups, submenus, link
  items, `variant="destructive"`, type to find, and the events
  `context-menu-*` and `menubar-*` (`-open-change`, `-sub-open-change`,
  `-select`, `-checked-change` and `-value-change`), all cancelable.
- `shadcn-context-menu-trigger` marks the area that opens a context menu. The
  menu also opens with the menu key or Shift+F10, and by a long press on touch.
- Menubar is one Tab stop with arrows between its menus, and has `disabled` on
  triggers and `inset` items.
- Navigation Menu: `value` and `align` on the menu, `delay` and `close-delay`,
  `navigation-menu-value-change`, `active` and `close-on-click` on links, and
  `shadcn-navigation-menu-indicator`.

**What you must do**

- **Style the parts, not the elements.** Use `::part(content)` and
  `::part(item)` on menus, `::part(menubar)`, and `::part(trigger)`,
  `::part(content)` and `::part(link)` on Navigation Menu. `shadcn-context-menu`,
  menu content and `shadcn-menubar-menu` have no box of their own.
- **Check the menubar's width.** It fills its container. It used to fit its
  triggers: set `shadcn-menubar { width: fit-content; }` for that.
- **Name the menubar** with `aria-label`.
- **Set a width on what lays out a navigation panel.** The panel has 4px of
  padding and no minimum width, and a link lays its content out in a row. Wrap a
  title and a description in one element.
- **Set `open` on the menu**, not on its content: `[open]` no longer matches on
  `shadcn-context-menu-content` or `shadcn-menubar-content`. Select on
  `[data-state="open"]`.

**Behaviour**

- Over nested content that should keep the browser's own menu, such as a text
  field, call `stopPropagation()` on its `contextmenu` event.
- In menus the arrow keys now reach disabled items, hovering focuses an item,
  and the check of a Context Menu checkbox item is at the end of the row.
- A navigation panel opens on press and on hover, one at a time, and Escape, a
  press outside or moving focus away closes it.

**Deprecated**

- `menubar-menu-open`. Use `menubar-open-change`.
- `openMenu()` with no argument and `closeMenu()` on `shadcn-menubar-menu`, and
  `focusTrigger()` on its trigger. Set `open`, and use `focus()`.
- The `select` and `change` events of items. Use `-select` and
  `-checked-change`.
- The `shortcut` slot. Use the shortcut element.
- The `menu` slot of `shadcn-context-menu`. Leave `slot` out.
- `open` on menu content, and on the navigation trigger and content. Set `open`
  on the menu, or `value` on the navigation menu.
- `focusItem()` and `activate()` on items: use `focus()` and `click()`.
