---
"@billy_mcdowell/shadcn-web-components": minor
---

New component: Trace, a list of the steps an agent takes, such as reasoning, tool
calls, sources and plans.

- `shadcn-trace`, `shadcn-trace-line`, `shadcn-trace-icon`,
  `shadcn-trace-title` and `shadcn-trace-description`.
- `status="running"`, `"error"` or `"pending"` on a line. A running title
  shimmers.
- `shadcn-trace-collapsible`, `-trigger` and `-content` for a line that opens.
  They nest, and `trace-collapsible-open-change` fires before a user's change.
- A line wrapped in a link, or in the trigger of a dialog, sheet, drawer or
  popover, takes its behaviour.

There is nothing to change.
