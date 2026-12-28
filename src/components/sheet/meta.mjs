export default {
  title: 'Sheet',
  summary: 'A modal panel that slides in from an edge of the screen.',
  useWhen: 'desktop forms, details, filters, or navigation that should keep the page in view',
  avoidWhen: 'the panel should stay on screen; use Sidebar',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-sheet>
  <shadcn-sheet-trigger><shadcn-button variant="outline">Open settings</shadcn-button></shadcn-sheet-trigger>
  <shadcn-sheet-content side="right">
    <shadcn-sheet-header>
      <shadcn-sheet-title>Settings</shadcn-sheet-title>
      <shadcn-sheet-description>Update workspace preferences.</shadcn-sheet-description>
    </shadcn-sheet-header>
    <shadcn-sheet-footer>
      <shadcn-button>Save</shadcn-button>
      <shadcn-sheet-close><shadcn-button variant="outline">Cancel</shadcn-button></shadcn-sheet-close>
    </shadcn-sheet-footer>
  </shadcn-sheet-content>
</shadcn-sheet>`,
  guide: `## Layout

\`side\` is \`right\` (default), \`left\`, \`top\`, \`bottom\`, or \`inline-start\` and \`inline-end\`, which follow the text direction. Only the header and footer have padding, so give your own content some. A panel at the side is three quarters of the screen, at most 24rem; set \`--sheet-size\` on the content to change it. The close button in the corner is renamed with \`close-label\` and turned off with \`show-close-button="false"\`.`,
  accessibility: 'Give every sheet a title, and normally a description. Focus moves in on open, the page behind is inert, and focus returns to the trigger on close. Escape and a press outside close it.',
};
