export default {
  title: 'Tooltip',
  summary: 'A short label for a control, shown on hover or keyboard focus.',
  useWhen: 'naming an icon button or showing a shortcut',
  avoidWhen: 'the text is essential, long, or has anything to press: keep it visible, or use Popover',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-tooltip-provider>
  <shadcn-tooltip>
    <shadcn-tooltip-trigger><shadcn-button variant="outline">Save</shadcn-button></shadcn-tooltip-trigger>
    <shadcn-tooltip-content>Save changes <shadcn-kbd>S</shadcn-kbd></shadcn-tooltip-content>
  </shadcn-tooltip>
</shadcn-tooltip-provider>`,
  guide: `## Behaviour

It opens when the pointer rests on the trigger, and at once on keyboard focus. A press on the trigger, Escape and a press outside close it, and Escape closes only the tooltip when it is inside a dialog. The pointer can move onto it. A finger opens nothing, so never put anything only a tooltip says.

\`delay\` on \`shadcn-tooltip\` is the hover delay in milliseconds, 300 without one. \`shadcn-tooltip-provider\` sets it for the tooltips inside it (0 by default), and once one has shown, the next opens at once, also for \`timeout\` milliseconds after it closed.

Place it with \`side\` (\`top\`, \`bottom\`, \`left\`, \`right\`, \`inline-start\`, \`inline-end\`), \`align\`, \`side-offset\` and \`align-offset\` on the content.

A disabled control still shows its tooltip on hover, but cannot take focus. Use \`aria-disabled="true"\` on a native button if keyboard users need to reach it. \`disabled\` on the trigger element turns the tooltip off.`,
  accessibility: 'The text describes the control (`aria-describedby`), shown or not. It does not name it: an icon button still needs `aria-label`. The bubble has `role="tooltip"` and never takes focus.',
  dependencies: `Tooltip uses \`@floating-ui/dom\` and \`@lit/context\`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
