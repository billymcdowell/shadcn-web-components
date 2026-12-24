export default {
  title: 'Sheet',
  summary: 'A modal panel that slides from a chosen screen edge.',
  useWhen: 'desktop forms, details, filters, or navigation that should retain page context',
  avoidWhen: 'the panel should remain persistently visible; use Sidebar',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-sheet>
  <shadcn-sheet-trigger>Open settings</shadcn-sheet-trigger>
  <shadcn-sheet-content side="right">
    <shadcn-sheet-header><shadcn-sheet-title>Settings</shadcn-sheet-title><shadcn-sheet-description>Update workspace preferences.</shadcn-sheet-description></shadcn-sheet-header>
    <shadcn-sheet-footer><shadcn-sheet-close>Done</shadcn-sheet-close></shadcn-sheet-footer>
  </shadcn-sheet-content>
</shadcn-sheet>`,
  accessibility: 'Give every sheet a title, and normally a description. Focus moves in on open, the page behind is inert, and focus returns to the trigger on close. Escape and a press outside close it.',
};
