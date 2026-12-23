export default {
  title: 'Popover',
  summary: 'A non-modal floating surface anchored to a trigger.',
  useWhen: 'compact interactive content such as filters, pickers, or supplemental controls',
  avoidWhen: 'the content is a list of commands; use Dropdown Menu',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-popover>
  <shadcn-popover-trigger>Choose date</shadcn-popover-trigger>
  <shadcn-popover-content>Calendar or controls go here.</shadcn-popover-content>
</shadcn-popover>`,
  dependencies: `Popover uses \`@floating-ui/dom\` and \`@lit/context\`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
