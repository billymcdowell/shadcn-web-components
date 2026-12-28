export default {
  title: 'Sidebar',
  summary: 'A column of navigation or tools beside the page, which collapses, and is a sheet on a narrow screen.',
  useWhen: 'application navigation or tools that remain available beside main content',
  avoidWhen: 'temporary or modal supporting content; use Sheet or Drawer',
  category: 'Navigation',
  gallery: 'Layout and data',
  example: `<shadcn-sidebar-provider>
  <shadcn-sidebar collapsible="icon" landmark="navigation" label="Main">
    <shadcn-sidebar-content>
      <shadcn-sidebar-group>
        <shadcn-sidebar-group-label>Platform</shadcn-sidebar-group-label>
        <shadcn-sidebar-group-content>
          <shadcn-sidebar-menu>
            <shadcn-sidebar-menu-item>
              <shadcn-sidebar-menu-button href="/dashboard" active tooltip="Dashboard">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11 12 3l9 8v10H3z"/></svg>
                <span>Dashboard</span>
              </shadcn-sidebar-menu-button>
              <shadcn-sidebar-menu-badge>12</shadcn-sidebar-menu-badge>
            </shadcn-sidebar-menu-item>
          </shadcn-sidebar-menu>
        </shadcn-sidebar-group-content>
      </shadcn-sidebar-group>
    </shadcn-sidebar-content>
    <shadcn-sidebar-rail></shadcn-sidebar-rail>
  </shadcn-sidebar>
  <shadcn-sidebar-inset>
    <shadcn-sidebar-trigger></shadcn-sidebar-trigger>
    <p>The page.</p>
  </shadcn-sidebar-inset>
</shadcn-sidebar-provider>`,
  rules: {
    do: 'Put the sidebar and `shadcn-sidebar-inset` in one `shadcn-sidebar-provider`, and give every menu button an icon and a `tooltip` when it collapses to icons.',
    dont: 'Do not put two collapsing sidebars in one provider: they would open and close together.',
  },
  guide: `## Layout

\`shadcn-sidebar-provider\` holds the state and lays out what is in it. It is at least as tall as the window, and its sidebar stays at the edge of the window while the page scrolls. To keep it inside a box, such as a preview, set \`contained\` and give the element around it a height. On a narrow screen a contained sidebar still opens as a sheet over the whole window.

On \`shadcn-sidebar\`:

- \`side\`: \`inline-start\` (default), \`inline-end\`, \`left\` or \`right\`. Write the sidebar before the inset at the start and after it at the end, so that Tab follows what is seen.
- \`variant\`: \`sidebar\` (default), \`floating\` or \`inset\`.
- \`collapsible\`: \`offcanvas\` (default) slides it away, \`icon\` leaves a rail of icons, \`none\` never closes.

Set the widths on the provider or above it: \`--sidebar-width\` (16rem), \`--sidebar-width-icon\` (3rem) and \`--sidebar-width-mobile\` (18rem). The colours are the \`--sidebar-*\` tokens.

## Opening and closing

\`shadcn-sidebar-trigger\`, \`shadcn-sidebar-rail\` and Ctrl+B or Cmd+B toggle. \`shortcut\` on the provider changes the letter, and \`shortcut=""\` turns it off. A press in a text field or an editor is left alone.

Start closed with \`open="false"\`. Before a user's change the provider fires \`sidebar-open-change\` with \`{ open, mobile, reason }\`; \`preventDefault()\` stops it. Changes from a script, through \`open\`, \`openMobile\` or \`toggle()\`, fire nothing.

## Narrow screens

Below \`mobile-breakpoint\` (768px; \`0\` turns this off) the sidebar is a sheet with its own state, \`openMobile\`. It holds the same elements, so typed text, open sections and scroll position stay when the window is resized. A link in the sheet does not close it: set \`openMobile = false\` when your router changes page.

## Remembering

The state is not kept unless you name a cookie:

\`\`\`html
<shadcn-sidebar-provider remember="sidebar_state">…</shadcn-sidebar-provider>
\`\`\`

A user's change then writes \`sidebar_state=true\` or \`false\` for a week (\`path=/\`, \`SameSite=Lax\`), and the next load reads it, over the \`open\` attribute. A server can read the same cookie and render \`open="false"\`. Check your own rules on cookies before you turn it on.

## Two sidebars

One provider has one open state. For a second sidebar with its own, put a provider inside the inset of the first:

\`\`\`html
<shadcn-sidebar-provider>
  <shadcn-sidebar side="left">…</shadcn-sidebar>
  <shadcn-sidebar-inset>
    <shadcn-sidebar-provider shortcut="j">
      <shadcn-sidebar-inset>…</shadcn-sidebar-inset>
      <shadcn-sidebar side="right">…</shadcn-sidebar>
    </shadcn-sidebar-provider>
  </shadcn-sidebar-inset>
</shadcn-sidebar-provider>
\`\`\`

A trigger toggles the provider nearest to it. The shortcut goes to the provider around the focus, else to the first one on the page.

## Menus

A \`shadcn-sidebar-menu-button\` is a button, or with \`href\` a link; \`active\` marks the current page. Put an icon first and the label in a \`span\`. \`size\` is \`sm\`, \`default\` or \`lg\`, and \`variant="outline"\` adds a ring. It can be the control of a \`shadcn-dropdown-menu-trigger\` or a \`shadcn-collapsible-trigger\`. So can \`shadcn-sidebar-menu-action\`, and \`show-on-hover\` hides it until the row is hovered or focused, except on narrow or touch screens.

In the rail of icons a menu button shows its \`tooltip\`, and labels, actions, badges, submenus and \`shadcn-sidebar-input\` are hidden.

## Before the script loads

Elements that are not yet defined have no layout. To keep the page from showing them unstyled:

\`\`\`css
shadcn-sidebar-provider:not(:defined) { visibility: hidden; }
\`\`\`

## Without a provider

A \`shadcn-sidebar\` alone is a plain column, 250px wide, that \`collapsed\` narrows to 64px (\`--sidebar-width\`, \`--sidebar-collapsed-width\`).`,
  accessibility: `The sidebar is a \`complementary\` landmark, or \`navigation\` or none with \`landmark\`. It is named "Sidebar"; change that with \`label\` or \`aria-label\`. The inset is a \`main\` landmark. Menus are lists, not ARIA menus, so Tab goes through them. A \`shadcn-sidebar-group-label\` names its group.

A closed sidebar is out of the Tab order and the accessibility tree; if it held the focus, the focus moves to a trigger. In the rail of icons a button keeps its full name. The rail is not a Tab stop, so give the page a trigger too. On a narrow screen the sheet is a modal dialog with the sidebar's name: Escape or a press outside closes it and focus returns to the trigger.

Give an action that is only an icon an \`aria-label\`, and mark icons beside text \`aria-hidden="true"\`. \`label\` on the trigger and the rail renames "Toggle Sidebar".`,
  dependencies: `Sidebar uses \`@floating-ui/dom\` and \`@lit/context\`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
