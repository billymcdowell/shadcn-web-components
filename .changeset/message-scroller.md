---
"@billy_mcdowell/shadcn-web-components": minor
---

New component: Message Scroller, the scrolling of a chat transcript.

- `shadcn-message-scroller-provider`, `shadcn-message-scroller` and its
  `-viewport`, `-content`, `-item` and `-button`.
- A new turn is put near the top with a peek of what came before. With
  `auto-scroll` the reply is followed while the reader is at the end, and a
  scroll away by wheel, touch, keys, scroll bar or text selection stops it.
- A saved thread opens at the end, the start, the last turn or a message.
  Earlier messages can be added without moving what is being read, also in
  browsers without scroll anchoring.
- `scrollToMessage()`, `scrollToEnd()`, `scrollToStart()`, `scrollable`,
  `visibility`, and the `message-scroller-scrollable-change` and
  `message-scroller-visibility-change` events.
- Rows far from view use `content-visibility`.
