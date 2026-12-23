export default {
  title: 'Menubar',
  summary: 'A desktop-style horizontal set of command menus.',
  useWhen: 'dense application commands organized under persistent top-level categories',
  avoidWhen: 'ordinary site navigation; use Navigation Menu',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-menubar>
  <shadcn-menubar-menu>
    <shadcn-menubar-trigger>File</shadcn-menubar-trigger>
    <shadcn-menubar-content>
      <shadcn-menubar-item>New <span slot="shortcut">⌘N</span></shadcn-menubar-item>
      <shadcn-menubar-item>Open</shadcn-menubar-item>
    </shadcn-menubar-content>
  </shadcn-menubar-menu>
</shadcn-menubar>`,
};
