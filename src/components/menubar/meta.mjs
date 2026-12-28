export default {
  title: 'Menubar',
  summary: 'A desktop-style row of command menus.',
  useWhen: 'dense application commands organized under persistent top-level categories',
  avoidWhen: 'ordinary site navigation; use Navigation Menu',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-menubar aria-label="Editor">
  <shadcn-menubar-menu>
    <shadcn-menubar-trigger>File</shadcn-menubar-trigger>
    <shadcn-menubar-content>
      <shadcn-menubar-item>New<shadcn-menubar-shortcut>⌘N</shadcn-menubar-shortcut></shadcn-menubar-item>
      <shadcn-menubar-sub>
        <shadcn-menubar-sub-trigger>Share</shadcn-menubar-sub-trigger>
        <shadcn-menubar-sub-content>
          <shadcn-menubar-item>Email</shadcn-menubar-item>
          <shadcn-menubar-item>Message</shadcn-menubar-item>
        </shadcn-menubar-sub-content>
      </shadcn-menubar-sub>
    </shadcn-menubar-content>
  </shadcn-menubar-menu>
  <shadcn-menubar-menu>
    <shadcn-menubar-trigger>View</shadcn-menubar-trigger>
    <shadcn-menubar-content>
      <shadcn-menubar-checkbox-item checked>Ruler</shadcn-menubar-checkbox-item>
      <shadcn-menubar-radio-group value="fit">
        <shadcn-menubar-label inset>Zoom</shadcn-menubar-label>
        <shadcn-menubar-radio-item value="fit">Fit</shadcn-menubar-radio-item>
        <shadcn-menubar-radio-item value="full">Full size</shadcn-menubar-radio-item>
      </shadcn-menubar-radio-group>
    </shadcn-menubar-content>
  </shadcn-menubar-menu>
</shadcn-menubar>`,
  accessibility: `The bar is a \`menubar\`; name it with \`aria-label\`. Each menu is named by its trigger.

The bar is one Tab stop. Left and Right move between the triggers and wrap, Home and End jump, and typing a letter goes to the trigger that starts with it. Down, Enter and Space open a menu at its first item, Up at its last. With a menu open, Left and Right open the menu beside it, after a submenu has had its turn, and the pointer on another trigger does the same. The arrows follow the text direction. Escape closes the menu and returns focus to its trigger; Tab closes it and leaves the bar.

Menus work as in Dropdown Menu. A shortcut is text only: bind the key yourself.`,
  rules: {
    do: 'Name the bar with `aria-label`, and give a trigger that holds only an icon its own.',
    dont: 'Do not use a menubar for links between pages.',
  },
  dependencies: `Menubar uses \`@floating-ui/dom\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
