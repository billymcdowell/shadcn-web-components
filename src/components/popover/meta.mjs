export default {
  title: 'Popover',
  summary: 'A non-modal floating surface anchored to a trigger.',
  useWhen: 'compact interactive content such as filters, pickers, or supplemental controls',
  avoidWhen: 'the content is a list of commands; use Dropdown Menu',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-popover>
  <shadcn-popover-trigger><shadcn-button variant="outline">Dimensions</shadcn-button></shadcn-popover-trigger>
  <shadcn-popover-content align="start">
    <shadcn-popover-header>
      <shadcn-popover-title>Dimensions</shadcn-popover-title>
      <shadcn-popover-description>Set the width of the layer.</shadcn-popover-description>
    </shadcn-popover-header>
    <shadcn-input aria-label="Width" value="100%"></shadcn-input>
  </shadcn-popover-content>
</shadcn-popover>`,
  accessibility: `The content is a dialog named by \`shadcn-popover-title\`, or by \`aria-label\`, else by the trigger. Focus moves in on open. It is not modal: Tab can leave it, which closes it. Escape, and closing from inside, return focus to the trigger; a press or focus move elsewhere leaves focus there.

Place it with \`side\`, \`align\`, \`side-offset\` and \`align-offset\` on the content. Style the surface with \`::part(content)\`. \`popover-open-change\` fires before a user action opens or closes it, with \`{ open, reason }\`; \`preventDefault()\` keeps the current state. The reasons are \`trigger-press\`, \`close-press\`, \`escape-key\`, \`outside-press\` and \`focus-out\`.`,
  dependencies: `Popover uses \`@floating-ui/dom\` and \`@lit/context\`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
