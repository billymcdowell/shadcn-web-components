export default {
  title: 'Dialog',
  summary: 'A modal window for focused content or a short task.',
  useWhen: 'forms, details, or workflows that temporarily interrupt the page',
  avoidWhen: 'confirming a destructive action; use Alert Dialog',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-dialog>
  <shadcn-dialog-trigger><shadcn-button variant="outline">Edit profile</shadcn-button></shadcn-dialog-trigger>
  <shadcn-dialog-content>
    <shadcn-dialog-header><shadcn-dialog-title>Edit profile</shadcn-dialog-title><shadcn-dialog-description>Update your public details.</shadcn-dialog-description></shadcn-dialog-header>
    <shadcn-dialog-footer><shadcn-dialog-close>Done</shadcn-dialog-close></shadcn-dialog-footer>
  </shadcn-dialog-content>
</shadcn-dialog>`,
  accessibility: `Always include \`shadcn-dialog-title\`, or set \`aria-label\` on the content; add a description when it improves context. Focus moves in on open: to an element with \`autofocus\`, else the first control, else the panel. The page behind is inert. Escape and a press on the overlay close it (\`disable-pointer-dismissal\` turns the press off), and focus returns to the trigger.

The content has a close button; hide it with \`show-close-button="false"\` and reword it with \`close-label\`. \`dialog-open-change\` fires before a user action opens or closes it, with \`{ open, reason }\`; \`preventDefault()\` keeps the current state. The reasons are \`trigger-press\`, \`close-press\`, \`escape-key\` and \`outside-press\`.`,
  dependencies: `Dialog uses \`@lit/context\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
