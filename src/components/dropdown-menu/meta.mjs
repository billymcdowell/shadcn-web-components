export default {
  title: 'Dropdown Menu',
  summary: 'A button-triggered menu of commands or choices.',
  useWhen: 'compact secondary actions associated with a visible trigger',
  avoidWhen: 'selecting a form value; use Select or Native Select',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-dropdown-menu>
  <shadcn-dropdown-menu-trigger>Actions</shadcn-dropdown-menu-trigger>
  <shadcn-dropdown-menu-content align="end">
    <shadcn-dropdown-menu-item>Edit</shadcn-dropdown-menu-item>
    <shadcn-dropdown-menu-item>Duplicate</shadcn-dropdown-menu-item>
  </shadcn-dropdown-menu-content>
</shadcn-dropdown-menu>`,
};
