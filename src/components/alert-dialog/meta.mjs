export default {
  title: 'Alert Dialog',
  summary: 'A modal confirmation surface for consequential actions.',
  useWhen: 'asking the user to confirm or cancel an irreversible or high-impact action',
  avoidWhen: 'showing ordinary content or a low-risk form; use Dialog instead',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-alert-dialog>
  <shadcn-alert-dialog-trigger>Delete project</shadcn-alert-dialog-trigger>
  <shadcn-alert-dialog-content>
    <shadcn-alert-dialog-header>
      <shadcn-alert-dialog-title>Delete project?</shadcn-alert-dialog-title>
      <shadcn-alert-dialog-description>This cannot be undone.</shadcn-alert-dialog-description>
    </shadcn-alert-dialog-header>
    <shadcn-alert-dialog-footer>
      <shadcn-alert-dialog-cancel>Cancel</shadcn-alert-dialog-cancel>
      <shadcn-alert-dialog-action>Delete</shadcn-alert-dialog-action>
    </shadcn-alert-dialog-footer>
  </shadcn-alert-dialog-content>
</shadcn-alert-dialog>`,
  accessibility: 'Always include a title and description. Initial focus is trapped in the modal; Escape is intentionally not the primary dismissal path for consequential decisions.',
};
