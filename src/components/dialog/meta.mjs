export default {
  title: 'Dialog',
  summary: 'A modal window for focused content or a short task.',
  useWhen: 'forms, details, or workflows that temporarily interrupt the page',
  avoidWhen: 'confirming a destructive action; use Alert Dialog',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-dialog>
  <shadcn-dialog-trigger>Edit profile</shadcn-dialog-trigger>
  <shadcn-dialog-content>
    <shadcn-dialog-header><shadcn-dialog-title>Edit profile</shadcn-dialog-title><shadcn-dialog-description>Update your public details.</shadcn-dialog-description></shadcn-dialog-header>
    <shadcn-dialog-footer><shadcn-dialog-close>Done</shadcn-dialog-close></shadcn-dialog-footer>
  </shadcn-dialog-content>
</shadcn-dialog>`,
  accessibility: `Always include \`shadcn-dialog-title\`; add a description when it improves context. Focus is trapped while open and returned to the trigger on close.`,
  dependencies: `Dialog uses \`focus-trap\` and \`@lit/context\`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
