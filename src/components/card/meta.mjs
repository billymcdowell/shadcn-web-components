export default {
  title: 'Card',
  summary: 'A visual container that groups related content and actions.',
  useWhen: 'summaries, previews, settings groups, or dashboard modules',
  avoidWhen: 'ordinary page sections do not need visual containment',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-card>
  <shadcn-card-header>
    <shadcn-card-title>Team plan</shadcn-card-title>
    <shadcn-card-description>For growing teams.</shadcn-card-description>
    <shadcn-card-action><shadcn-button variant="link">Change</shadcn-button></shadcn-card-action>
  </shadcn-card-header>
  <shadcn-card-content>$29 per month</shadcn-card-content>
  <shadcn-card-footer><shadcn-button>Choose plan</shadcn-button></shadcn-card-footer>
</shadcn-card>`,
  guide: `## Layout

The parts are laid out in the order you write them; \`slot="header"\` and \`slot="footer"\` still put content first and last. An \`img\` that comes first or last meets the edge of the card. Use \`size="sm"\` for less space, or set \`--card-spacing\`.

In a grid or a flex row, cards stretch to the same height and their footers stay at the bottom. To stack buttons in a footer, style its part:

\`\`\`css
shadcn-card-footer::part(footer) { flex-direction: column; align-items: stretch; }
\`\`\``,
  accessibility:
    'A card has no role. If it is a section of its own, give the title a heading role and level, for example `<shadcn-card-title role="heading" aria-level="2">`.',
};
