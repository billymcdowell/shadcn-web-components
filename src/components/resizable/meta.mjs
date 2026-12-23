export default {
  title: 'Resizable',
  summary: 'An accessible split layout with draggable panel handles.',
  useWhen: 'IDE-style sidebars, split editors, or adjustable multi-pane layouts',
  avoidWhen: 'temporary modal panels; use Sheet or Drawer',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-resizable-panel-group style="height: 12.5rem; max-width: 48rem;">
  <shadcn-resizable-panel default-size="50"><div>One</div></shadcn-resizable-panel>
  <shadcn-resizable-handle with-handle></shadcn-resizable-handle>
  <shadcn-resizable-panel default-size="50"><div>Two</div></shadcn-resizable-panel>
</shadcn-resizable-panel-group>`,
  accessibility: 'Handles remain keyboard operable. Do not remove visible focus indicators on drag handles.',
  rules: {
    do: `Alternate \`shadcn-resizable-panel\` and \`shadcn-resizable-handle\` elements inside \`shadcn-resizable-panel-group\`.`,
    dont: 'Do not nest scrollable page content inside panels without an explicit height on the panel group.',
  },
};
