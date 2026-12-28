---
"@billy_mcdowell/shadcn-web-components": minor
---

New AI elements for a conversation, after shadcn's AI Elements. Each has its own import path, such as `@billy_mcdowell/shadcn-web-components/ai/chat`, and calls no model or server.

- `shadcn-ai-chat`: the thread and the field. It keeps the reader's place while a reply streams and announces the reply once.
- `shadcn-ai-message`: one turn, with its actions (`shadcn-ai-message-action`) and attachments.
- `shadcn-ai-prompt-input`: a form control with attachments, limits on files, and a send button that becomes stop.
- `shadcn-ai-suggestion`: a prompt the person sends with one press, in a `shadcn-ai-suggestion-group` row.
- `shadcn-ai-model-selector`: a form control that picks a model from a searchable menu.
- `shadcn-ai-checkpoint`: a point in a conversation that can be restored.
- `shadcn-ai-confirmation`: asks before an agent runs a tool.
- `shadcn-ai-context`: how much of the context window is used, with tokens and cost.
- `shadcn-ai-inline-citation`: a source in a sentence, with a card that opens on hover, focus and tap.
- `shadcn-ai-file-tree`: files as folders that open, with the keys of a tree.
