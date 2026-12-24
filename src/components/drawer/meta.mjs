export default {
  title: 'Drawer',
  summary: 'A modal panel that enters from an edge, optimized for compact screens.',
  useWhen: 'mobile-first supporting tasks, filters, or details',
  avoidWhen: 'persistent navigation or desktop utility panels; use Sidebar or Sheet',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-drawer>
  <shadcn-drawer-trigger>Open filters</shadcn-drawer-trigger>
  <shadcn-drawer-content direction="bottom">
    <shadcn-drawer-header><shadcn-drawer-title>Filters</shadcn-drawer-title><shadcn-drawer-description>Narrow the results.</shadcn-drawer-description></shadcn-drawer-header>
    <shadcn-drawer-footer><shadcn-drawer-close>Apply</shadcn-drawer-close></shadcn-drawer-footer>
  </shadcn-drawer-content>
</shadcn-drawer>`,
  accessibility: 'Give every drawer a title, and normally a description. Focus moves in on open, the page behind is inert, and focus returns to the trigger on close. Escape and a press outside close it. Turn both off with `dismissible="false"`.',
};
