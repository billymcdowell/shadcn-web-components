export default {
  title: 'Navigation Menu',
  summary: 'A structured site-navigation menu with expandable panels.',
  useWhen: 'top-level product or marketing navigation with grouped destinations',
  avoidWhen: 'application commands; use Menubar or Dropdown Menu',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-navigation-menu>
  <shadcn-navigation-menu-list>
    <shadcn-navigation-menu-item>
      <shadcn-navigation-menu-trigger>Products</shadcn-navigation-menu-trigger>
      <shadcn-navigation-menu-content><shadcn-navigation-menu-link href="/analytics">Analytics</shadcn-navigation-menu-link></shadcn-navigation-menu-content>
    </shadcn-navigation-menu-item>
  </shadcn-navigation-menu-list>
</shadcn-navigation-menu>`,
};
