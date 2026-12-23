export default {
  title: 'Hover Card',
  summary: 'A non-modal preview revealed by hover or keyboard focus.',
  useWhen: 'supplementary previews for links, people, or referenced entities',
  avoidWhen: 'essential information or actions that must work well on touch; keep them inline or use Popover',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-hover-card>
  <shadcn-hover-card-trigger><a href="/people/ada">Ada Lovelace</a></shadcn-hover-card-trigger>
  <shadcn-hover-card-content side="top">Mathematician and writer</shadcn-hover-card-content>
</shadcn-hover-card>`,
  accessibility: 'The trigger must be focusable so keyboard users can reveal the preview. Do not place required actions only inside the card.',
};
