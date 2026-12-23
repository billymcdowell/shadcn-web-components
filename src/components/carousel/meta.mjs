export default {
  title: 'Carousel',
  summary: 'A scrollable gallery of slides with previous and next controls.',
  useWhen: 'featured content, image galleries, or step previews shown one viewport at a time',
  avoidWhen: 'comparing all items simultaneously; use a grid, list, or Tabs',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-carousel label="Featured items">
  <shadcn-carousel-content>
    <shadcn-carousel-item>Slide 1</shadcn-carousel-item>
    <shadcn-carousel-item>Slide 2</shadcn-carousel-item>
  </shadcn-carousel-content>
  <shadcn-carousel-previous></shadcn-carousel-previous>
  <shadcn-carousel-next></shadcn-carousel-next>
</shadcn-carousel>`,
  accessibility: `Provide a descriptive \`label\` for the carousel region. Previous and next controls must remain keyboard reachable.`,
  rules: {
    do: `Keep \`shadcn-carousel-content\`, items, and navigation controls in the documented hierarchy.`,
    dont: 'Do not nest interactive controls that steal focus from slide navigation unexpectedly.',
  },
};
