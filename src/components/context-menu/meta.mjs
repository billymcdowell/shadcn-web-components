export default {
  title: 'Context Menu',
  summary: 'A command menu opened from a context-menu gesture.',
  useWhen: 'pointer or keyboard actions specific to a target item or canvas',
  avoidWhen: 'the commands must be discoverable as primary actions',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-context-menu>
  <div>Right-click this file</div>
  <shadcn-context-menu-content slot="menu">
    <shadcn-context-menu-item>Rename</shadcn-context-menu-item>
    <shadcn-context-menu-separator></shadcn-context-menu-separator>
    <shadcn-context-menu-item>Delete</shadcn-context-menu-item>
  </shadcn-context-menu-content>
</shadcn-context-menu>`,
  accessibility: 'Provide another discoverable route to important commands. Context-menu gestures are not obvious to every user.',
};
