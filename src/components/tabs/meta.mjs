export default {
  title: 'Tabs',
  summary: 'A set of layered panels where one panel is visible at a time.',
  useWhen: 'switching between peer views within the same context',
  avoidWhen: 'content should be scanned or compared simultaneously',
  category: 'Navigation',
  gallery: 'Layout and data',
  example: `<shadcn-tabs value="account">
  <shadcn-tabs-list aria-label="Settings">
    <shadcn-tabs-trigger value="account">Account</shadcn-tabs-trigger>
    <shadcn-tabs-trigger value="security">Security</shadcn-tabs-trigger>
  </shadcn-tabs-list>
  <shadcn-tabs-content value="account">Account settings</shadcn-tabs-content>
  <shadcn-tabs-content value="security">Security settings</shadcn-tabs-content>
</shadcn-tabs>`,
  guide:
    'A tab and its panel share a `value`. `orientation="vertical"` puts the list beside the panel, and `variant="line"` on the list underlines the selected tab. With `activation-mode="manual"` the arrow keys only move and Enter or Space selects. A panel whose content is in a `<template>` is filled when first shown. A list that does not fit scrolls. A user’s choice fires `tabs-value-change` first; `preventDefault()` keeps the selection.',
  accessibility:
    'Name the list with `aria-label` or `aria-labelledby`, and icon-only tabs with `aria-label`. The list is one Tab stop; arrows, Home and End move between tabs. A panel with nothing focusable in it takes focus itself.',
  rules: {
    do: `Give every trigger and its content the same unique \`value\`.`,
    dont: 'Do not nest unrelated controls inside the tab list.',
  },
};
