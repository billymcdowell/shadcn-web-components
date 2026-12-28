export default {
  title: 'Dropdown Menu',
  summary: 'A button-triggered menu of commands or choices.',
  useWhen: 'compact secondary actions associated with a visible trigger',
  avoidWhen: 'selecting a form value; use Select or Native Select',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-dropdown-menu>
  <shadcn-dropdown-menu-trigger><shadcn-button variant="outline">Actions</shadcn-button></shadcn-dropdown-menu-trigger>
  <shadcn-dropdown-menu-content>
    <shadcn-dropdown-menu-group>
      <shadcn-dropdown-menu-label>File</shadcn-dropdown-menu-label>
      <shadcn-dropdown-menu-item>Rename<shadcn-dropdown-menu-shortcut>F2</shadcn-dropdown-menu-shortcut></shadcn-dropdown-menu-item>
      <shadcn-dropdown-menu-sub>
        <shadcn-dropdown-menu-sub-trigger>Share</shadcn-dropdown-menu-sub-trigger>
        <shadcn-dropdown-menu-sub-content>
          <shadcn-dropdown-menu-item>Email</shadcn-dropdown-menu-item>
          <shadcn-dropdown-menu-item href="/share" target="_blank">Share page</shadcn-dropdown-menu-item>
        </shadcn-dropdown-menu-sub-content>
      </shadcn-dropdown-menu-sub>
    </shadcn-dropdown-menu-group>
    <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
    <shadcn-dropdown-menu-checkbox-item checked>Show preview</shadcn-dropdown-menu-checkbox-item>
    <shadcn-dropdown-menu-radio-group value="name">
      <shadcn-dropdown-menu-label>Sort by</shadcn-dropdown-menu-label>
      <shadcn-dropdown-menu-radio-item value="name">Name</shadcn-dropdown-menu-radio-item>
      <shadcn-dropdown-menu-radio-item value="date">Date</shadcn-dropdown-menu-radio-item>
    </shadcn-dropdown-menu-radio-group>
    <shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>
    <shadcn-dropdown-menu-item variant="destructive">Delete</shadcn-dropdown-menu-item>
  </shadcn-dropdown-menu-content>
</shadcn-dropdown-menu>`,
  accessibility: `The content is a \`menu\` named by its trigger, or by \`aria-label\`; a submenu is named by its sub trigger and a group by its label. Opened by pointer, the menu takes focus; opened with Enter, Space or Down, the first item does, and Up opens at the last. It is not modal.

In the menu: Up and Down move and wrap, Home and End jump, typing finds an item by the start of its text, Enter and Space choose. The arrow towards a submenu opens it and the other arrow goes back; both follow the text direction. Escape closes the top menu and returns focus to what opened it. Tab closes the whole menu and moves on from the trigger. Disabled items can be reached with the arrows and cannot be chosen.

A text field inside the menu keeps its keys, except Escape, Tab, and Up and Down in a single-line field.

An item that holds only an icon needs an \`aria-label\`. Icons beside text should be \`aria-hidden="true"\`.`,
  dependencies: `Dropdown Menu uses \`@floating-ui/dom\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
