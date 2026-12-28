export default {
  title: 'Hover Card',
  summary: 'A preview of what a link leads to, shown on hover or keyboard focus.',
  useWhen: 'previewing a person, page or other thing that a link leads to',
  avoidWhen: 'the information or action is essential, or must work on touch: keep it inline or use Popover',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-hover-card>
  <shadcn-hover-card-trigger><a href="/people/ada">@ada</a></shadcn-hover-card-trigger>
  <shadcn-hover-card-content>
    <strong>Ada Lovelace</strong>
    <p>Mathematician and writer. <a href="/people/ada/notes">Read the notes</a></p>
  </shadcn-hover-card-content>
</shadcn-hover-card>`,
  guide: `## Behaviour

It opens when the pointer rests on the trigger (\`open-delay\`, 300ms) and at once on keyboard focus. It closes a little after the pointer leaves both (\`close-delay\`, 200ms), when focus leaves both, on Escape and on a press outside. A finger opens nothing: the link still works.

It does not take focus. Write the content after the trigger, so that Tab goes from the link into the card.

Place it with \`side\` (\`bottom\` by default; also \`top\`, \`left\`, \`right\`, \`inline-start\`, \`inline-end\`), \`align\`, \`side-offset\` and \`align-offset\` on the content. Set its width with \`--hover-card-width\`.`,
  accessibility: 'The trigger must be focusable, such as a link, so that keyboard users can open the card. The card adds nothing to the trigger\'s name or description, so do not put required information or actions only in it.',
  dependencies: `Hover Card uses \`@floating-ui/dom\` and \`@lit/context\`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
};
