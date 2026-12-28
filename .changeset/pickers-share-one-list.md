---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Select, Combobox and Command are rebuilt on one list, with the current shadcn
look and the full keyboard behaviour. Focus now stays on the field or button,
which names the highlighted option.

**New**

- All three: groups with labels, separators, type-ahead or ranked search, and
  labels from `<label>`, `shadcn-label` and `shadcn-field`.
- Select: `multiple`, `size="sm"` on the trigger, `side` and `align` on the
  content, scroll arrows for long lists, and `select-value-change`.
- Combobox: `multiple` with chips (`shadcn-combobox-chips`, `-chip` and
  `-chips-input`), a button with a search popup (`-trigger` and `-value`),
  `-list`, `-clear`, `show-clear`, `allow-custom-value`, `disable-filter`,
  `filter`, `combobox-value-change` and `combobox-input-value-change`. Matching
  ignores case and accents.
- Command: results ranked as cmdk ranks them, `filter`, `loop`, `checked` and
  `force-mount` on items, `command-value-change`, and `command-select` fired on
  the chosen item.
- `values` for several choices. A form gets every one of them.

**What you must do**

- **Style `::part(content)`, not the content element.** The lists of Select and
  Combobox are popups in the browser's top layer; the element has no box.
- **Check widths.** `shadcn-select` is as wide as its content needs and has no
  minimum of 12rem. Set `shadcn-select { min-width: 12rem; }` for the old width.
- **Look for the highlighted option, not the focused one.** Options no longer
  take focus. The trigger is a `combobox`, and its `aria-activedescendant` is an
  element reference.
- **Add `loop` to `shadcn-command`** if the arrows should wrap. They now stop at
  the ends.
- **Size the command list with `--command-list-max-height`** or on the element.
  `shadcn-command-list` scrolls itself, so a height on `::part(list)` does not
  limit it.
- **Do not wait for events after your own calls.** `show()`, `hide()` and
  `close()`, and setting `open` or a value, fire nothing.

**Behaviour**

- Combobox opens on a click, typing or the arrow keys, no longer on focus.
- Escape closes a combobox's list first, then empties the field, then reaches a
  surrounding dialog.
- A click on a label focuses Select and Combobox and does not open them.
- Select opens at the chosen option. Tab closes it and chooses nothing.
- `form.reset()` restores the `value` attribute.
- The message for a missing required value is the browser's own.
- A Command search orders items and groups, and hides separators.
- `shadcn-command-dialog` is built on Dialog, with its scroll lock and focus
  return, and is named "Command menu".

**Deprecated**

- `select-change`. Use `change` or `select-value-change`.
- `combobox-change`. Use `change` or `combobox-value-change`.
- `combobox-input`. Use `combobox-input-value-change`.
  `combobox-input-keydown`: use `keydown`.
- `command-input`. Use `command-value-change`. `command-keydown`: use `keydown`.
- `select-toggle`, `select-item-select`, `select-navigate`,
  `combobox-item-select` and `command-item-select`.
- `open` on the trigger and content elements and on `shadcn-combobox-input`;
  `label` on `shadcn-select-trigger` and `-value`; `displayValue`,
  `activeDescendant`, `controls` and `listboxId`; `expanded` on
  `shadcn-command-input`; `active` on command items.

**Removed**

- The event `combobox-item-pointermove`, and `syncVisibility()` on the groups of
  Combobox and Command, which were there for the components themselves.
