export default {
  title: 'Navigation Menu',
  summary: 'Site navigation: links, and buttons that show panels of links.',
  useWhen: 'top-level product or marketing navigation with grouped destinations',
  avoidWhen: 'application commands; use Menubar or Dropdown Menu',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-navigation-menu>
  <shadcn-navigation-menu-list>
    <shadcn-navigation-menu-item value="products">
      <shadcn-navigation-menu-trigger>Products</shadcn-navigation-menu-trigger>
      <shadcn-navigation-menu-content>
        <div style="width: 16rem">
          <shadcn-navigation-menu-link href="/analytics">Analytics</shadcn-navigation-menu-link>
          <shadcn-navigation-menu-link href="/billing">Billing</shadcn-navigation-menu-link>
        </div>
      </shadcn-navigation-menu-content>
    </shadcn-navigation-menu-item>
    <shadcn-navigation-menu-item>
      <shadcn-navigation-menu-link href="/docs" active>Documentation</shadcn-navigation-menu-link>
    </shadcn-navigation-menu-item>
  </shadcn-navigation-menu-list>
  <shadcn-navigation-menu-indicator></shadcn-navigation-menu-indicator>
</shadcn-navigation-menu>`,
  accessibility: `It is a \`nav\` landmark named "Main", not a menu: a list of links and of buttons that each show a panel (the WAI-ARIA disclosure navigation pattern). Give a second navigation on the page its own \`aria-label\`.

Tab goes through the triggers, the links and an open panel, and leaving a panel closes it. Enter and Space open and close. Left, Right, Home and End move along the list, following the text direction. Down on a trigger goes into its panel, where Up, Down, Home and End move between links. Escape closes the panel and returns focus to its trigger. Links in a closed panel cannot be reached.

Hover only adds to this: keyboard and touch users need none. Set \`active\` on the link to the current page, which sets \`aria-current="page"\`.`,
  rules: {
    do: 'Set `active` on the link to the page being shown, and set a width on what lays out a panel.',
    dont: 'Do not put actions in it. It is for going places.',
  },
  dependencies: `Navigation Menu uses \`@floating-ui/dom\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
