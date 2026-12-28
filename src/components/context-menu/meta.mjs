export default {
  title: 'Context Menu',
  summary: 'A menu of commands for an area of the page, opened by a right click, the menu key or a long press.',
  useWhen: 'pointer or keyboard actions specific to a target item or canvas',
  avoidWhen: 'the commands must be discoverable as primary actions',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-context-menu>
  <shadcn-context-menu-trigger tabindex="0">report.pdf</shadcn-context-menu-trigger>
  <shadcn-context-menu-content aria-label="File actions">
    <shadcn-context-menu-item>Rename<shadcn-context-menu-shortcut>F2</shadcn-context-menu-shortcut></shadcn-context-menu-item>
    <shadcn-context-menu-sub>
      <shadcn-context-menu-sub-trigger>Share</shadcn-context-menu-sub-trigger>
      <shadcn-context-menu-sub-content>
        <shadcn-context-menu-item>Email</shadcn-context-menu-item>
        <shadcn-context-menu-item>Message</shadcn-context-menu-item>
      </shadcn-context-menu-sub-content>
    </shadcn-context-menu-sub>
    <shadcn-context-menu-separator></shadcn-context-menu-separator>
    <shadcn-context-menu-checkbox-item checked>Show preview</shadcn-context-menu-checkbox-item>
    <shadcn-context-menu-radio-group value="name">
      <shadcn-context-menu-label>Sort by</shadcn-context-menu-label>
      <shadcn-context-menu-radio-item value="name">Name</shadcn-context-menu-radio-item>
      <shadcn-context-menu-radio-item value="date">Date</shadcn-context-menu-radio-item>
    </shadcn-context-menu-radio-group>
    <shadcn-context-menu-separator></shadcn-context-menu-separator>
    <shadcn-context-menu-item variant="destructive">Delete</shadcn-context-menu-item>
  </shadcn-context-menu-content>
</shadcn-context-menu>`,
  accessibility: `The content is a \`menu\` named "Context menu"; name it for what it acts on with \`aria-label\` or \`label\`. A submenu is named by its sub trigger and a group by its label.

It opens at the pointer on a right click, at the focused element with the menu key or Shift+F10, and by a long press on touch. Nothing on the page shows that it exists, so keep another way to reach important commands, and give the area or the things in it \`tabindex="0"\` so keyboard users can focus them.

In the menu: Up and Down move and wrap, Home and End jump, typing finds an item by the start of its text, Enter and Space choose. The arrow towards a submenu opens it and the other arrow goes back; both follow the text direction. Escape closes the top menu and returns focus to where it was. Tab closes the whole menu.`,
  rules: {
    do: 'Offer every command of the menu somewhere else as well.',
    dont: 'Do not put a context menu over text fields or text people copy, where they expect the browser’s own menu.',
  },
  dependencies: `Context Menu uses \`@floating-ui/dom\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
