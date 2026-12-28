---
"@billy_mcdowell/shadcn-web-components": minor
---

New component: Code Block, for code, terminal output, logs and diffs.

- `shadcn-code-block` with a header, title, actions, copy button, content, line
  and footer.
- Line numbers, highlighted, added and removed lines, wrapping, a capped height,
  `size="sm"` and `variant="destructive"`. Copying leaves out the line numbers.
- `language` highlights the code with Shiki, an optional peer. Code that streams
  in is highlighted from the last whole line. `createShikiHighlighter()` chooses
  the languages and themes, and `setCodeHighlighter()` swaps the highlighter.

**What you must do:** to have highlighting, install `shiki` (version 3 or 4).
Without it the code is shown plain.
