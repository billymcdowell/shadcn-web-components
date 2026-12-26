---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Dropdown Menu is rebuilt with the current shadcn look and the full menu keyboard
and pointer behaviour.

**New**

- Groups, shortcuts, radio groups and submenus: `shadcn-dropdown-menu-group`,
  `-shortcut`, `-radio-group`, `-radio-item`, `-sub`, `-sub-trigger` and
  `-sub-content`.
- Links with `href`, `target`, `rel` and `download`, and
  `variant="destructive"` on items.
- `dropdown-menu-open-change` on the menu, `dropdown-menu-select` on items,
  `dropdown-menu-checked-change` on checkbox items and
  `dropdown-menu-value-change` on radio groups. All are cancelable.
  `preventDefault()` on `dropdown-menu-select` keeps the menu open.
- `open` on `shadcn-dropdown-menu`, `close-on-click` on items, and `side`,
  `side-offset`, `align="center"` and `align-offset` on the content.
- Type to find, Home, End, and keys that follow the text direction.

**What you must do**

- **Style `::part(content)` and `::part(item)`, not the elements.** The content
  has no box of its own, and neither does `shadcn-dropdown-menu`, which was
  `inline-block`. Margin, width or `display` set on them do nothing.
- **Check the menu's width.** It is as wide as its trigger, and at least 8rem,
  so long items wrap under a narrow trigger. It used to fit its items. Set
  `shadcn-dropdown-menu-content::part(content) { width: max-content; }` for the
  old sizing.
- **Set `open` on the menu.** `shadcn-dropdown-menu-content[open]` no longer
  matches. Select on `[data-state="open"]`.

**Behaviour**

- The trigger is one Tab stop. Around a control, the control carries the ARIA.
- The menu is in the browser's top layer, so no ancestor clips it. It follows its
  trigger, flips and scrolls when there is no room, and the page still scrolls.
- Opened by pointer, no item is highlighted. Hovering an item focuses it.
- The arrow keys now reach disabled items. They still cannot be chosen.
- Escape closes one level. Tab closes the menu and moves on.
- The check of a checkbox item is at the end of the row.

**Deprecated**

- The `select` event of items. Use `dropdown-menu-select`.
- The `change` event of checkbox items. Use `dropdown-menu-checked-change`.
- The `shortcut` slot. Use `shadcn-dropdown-menu-shortcut`.
- `open` on `shadcn-dropdown-menu-content`. Set it on the menu.
- `focusItem()` and `activate()` on items: use `focus()` and `click()`.
  `activateFocused()` on the content: call `click()` on the item.
