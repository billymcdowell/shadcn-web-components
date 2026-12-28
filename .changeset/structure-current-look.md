---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Separator, Aspect Ratio, Collapsible, Accordion, Tabs, Breadcrumb, Pagination and
Resizable have the current shadcn look and parts, work right to left and follow
the keyboard patterns.

**New**

- `shadcn-accordion-trigger`, `shadcn-accordion-content` and
  `shadcn-breadcrumb-list`.
- `collapsible-open-change`, `accordion-value-change`, `tabs-value-change` and
  `resizable-value-change`. Each fires before a user's change, and
  `preventDefault()` refuses it.
- Collapsible and Accordion animate to the height of their content. Where the
  browser supports `hidden="until-found"`, find in page opens a closed section.
- `disabled` and `heading-level` on the accordion, `disabled` on an item.
- `variant="line"` on the tabs list. A list that does not fit scrolls. Content in
  a `<template>` is added when its tab is first shown.
- Resizable: sizes in `%`, `px` and `rem`, `collapsible` and `collapsed-size`,
  double click to go back to the default sizes, `auto-save-id` to keep a layout,
  `disabled` on the group, and `resize()`, `collapse()` and `expand()` on panels.
- `size` on pagination links, `download` on breadcrumb links.
- `ratio` takes `16 / 9` as well as a number.

**What you must do**

- **Accordion: add your own top border if you want one.** It has none, and there
  is no line under the last item. Each title is a heading of level 3; set
  `heading-level` to fit your page.
- **Style the parts of Collapsible and Accordion content, not the elements.**
  `shadcn-collapsible-content` and `shadcn-accordion-content` have no box of their
  own. Put padding on `::part(content)`, and change the speed with a `transition`
  on `::part(panel)`.
- **Resizable: call your own code after a script's change.** `setLayout()` and
  setting `size` fire nothing. Setting a panel's `size` now resizes its
  neighbours to suit.
- **Resizable in TypeScript: allow text in sizes.** `defaultSize`, `minSize` and
  `maxSize` are now `number | string`, because they take units.
- **Check pagination and breadcrumb styles.** Pagination links are drawn by
  `shadcn-button`, at the current smaller size. The breadcrumb separator is no
  longer faded.
- **Check the width of a separator in a row.** `shadcn-separator` is now a flex
  box 1px thick: horizontal fills the width, vertical stretches to the row.
- **Replace `accordion-item-toggle`.** It is gone. Use `accordion-value-change`.

**Behaviour**

- A list of tabs is one Tab stop. A panel can be focused only when nothing inside
  it can. A panel that is not selected takes no room.
- The arrow keys of Tabs and Resizable follow the text direction.
- A resize handle pushes on to the next panel once its neighbour is at its
  smallest. Its default name is "Resize panels".
- A script changing `open` or `value` fires nothing.

**Deprecated**

- `collapsible-change` and `collapsible-toggle`. Use `collapsible-open-change`.
- `accordion-change`. Use `accordion-value-change`.
- The `trigger` slot of `shadcn-accordion-item`. Use `shadcn-accordion-trigger`
  and `shadcn-accordion-content`.
- `tabs-change` and `tab-select`. Use `tabs-value-change`. `tab-navigate`: listen
  for `keydown` or `focusin`. `select()` on a tab: use `click()`.
- `resizable-change`. Use `resizable-value-change`.
