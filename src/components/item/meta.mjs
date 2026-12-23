export default {
  title: 'Item',
  summary: 'A selectable or actionable row with optional leading and trailing content.',
  useWhen: 'settings rows, result lists, command rows, or compact summaries',
  avoidWhen: 'semantic navigation or menu behavior is required; use links or a menu component',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-item>
  <span slot="icon" aria-hidden="true">★</span>
  Starred project
  <shadcn-badge slot="suffix">New</shadcn-badge>
</shadcn-item>`,
};
