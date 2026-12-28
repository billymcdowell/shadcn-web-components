export default {
  title: 'Resizable',
  summary: 'An accessible split layout with draggable panel handles.',
  useWhen: 'IDE-style sidebars, split editors, or adjustable multi-pane layouts',
  avoidWhen: 'showing a temporary modal panel; use Sheet or Drawer',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-resizable-panel-group style="height: 12.5rem; max-width: 48rem;">
  <shadcn-resizable-panel default-size="50"><div>One</div></shadcn-resizable-panel>
  <shadcn-resizable-handle with-handle></shadcn-resizable-handle>
  <shadcn-resizable-panel default-size="50"><div>Two</div></shadcn-resizable-panel>
</shadcn-resizable-panel-group>`,
  accessibility:
    'Each handle is a focusable separator: the arrows move it by 1% (10% with Shift), Home and End go to the limits, Enter closes or opens a collapsible panel. It is named "Resize panels"; give each handle its own `aria-label` when there are several.',
  rules: {
    do: `Alternate \`shadcn-resizable-panel\` and \`shadcn-resizable-handle\` elements inside \`shadcn-resizable-panel-group\`.`,
    dont: 'Do not nest scrollable page content inside panels without an explicit height on the panel group.',
  },
};
