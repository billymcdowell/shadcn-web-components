---
"@billy_mcdowell/shadcn-web-components": minor
---

New components for chat: Message, Bubble and Attachment.

- `shadcn-message` with `shadcn-message-group`, `-avatar`, `-content`, `-header`
  and `-footer`. `align="end"` puts a message on the reader's own side.
- `shadcn-bubble` with `shadcn-bubble-group`, `-content` and `-reactions`, in the
  `default`, `secondary`, `muted`, `tinted`, `outline`, `ghost` and `destructive`
  variants. With `href`, or `type="button"`, the content is a link or a button.
- `shadcn-attachment` with `shadcn-attachment-group`, `-media`, `-content`,
  `-title`, `-description`, `-actions`, `-action` and `-trigger`. It has the
  states `idle`, `uploading`, `processing`, `error` and `done`, three sizes and
  two orientations. The trigger covers the card and the actions stay separate
  controls. The group scrolls sideways.
