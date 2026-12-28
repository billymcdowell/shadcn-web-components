export default {
  title: 'Carousel',
  summary: 'Slides to swipe, drag or step through, with previous and next buttons.',
  useWhen: 'featured content, image galleries or steps shown a few at a time',
  avoidWhen: 'comparing all items at once; use a grid, a list or Tabs',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-carousel aria-label="Featured items">
  <shadcn-carousel-content>
    <shadcn-carousel-item>Slide 1</shadcn-carousel-item>
    <shadcn-carousel-item>Slide 2</shadcn-carousel-item>
  </shadcn-carousel-content>
  <shadcn-carousel-previous></shadcn-carousel-previous>
  <shadcn-carousel-next></shadcn-carousel-next>
</shadcn-carousel>`,
  accessibility: `The carousel is a region, and each slide a group named by its place, such as "2 of 5". Name the carousel with \`aria-label\`, and a slide with \`aria-label\` where it has a better name. Slides out of view are left out of the Tab order and hidden from assistive technology. The scrolling area takes focus, so the arrow keys work without the buttons. The arrow keys follow the direction of the carousel and of the text, and are left to fields and sliders inside a slide. A user's move is announced.

A button that cannot move is disabled. One that has focus when it reaches the end keeps it, and says it is disabled.

Translate \`label\`, \`slide-label\` and \`status-label\` on the carousel, \`label\` on the content and the buttons, and \`play-label\` and \`pause-label\` on the autoplay button.`,
  rules: {
    do: `Leave room beside the carousel for the buttons, which sit outside it. Give an autoplaying carousel a \`shadcn-carousel-autoplay\` button.`,
    dont: `Do not put a slide inside another element between it and \`shadcn-carousel-content\`. Do not autoplay content people need time to read.`,
  },
  guide: `## Size and spacing

A slide is as wide as the carousel unless \`--carousel-item-size\` says otherwise, on the carousel or on the content. A slide can also set its own \`flex-basis\`, so slides can differ. The space between slides is \`--carousel-gap\`. A vertical carousel is \`--carousel-height\` high, 24rem by default.

\`\`\`css
shadcn-carousel {
  --carousel-item-size: 33.333%;
  --carousel-gap: 0.5rem;
}
\`\`\`

\`align\` is where the current slide sits: \`start\` (default), \`center\` or \`end\`. No position leaves empty space at either end.

## Position

\`index\` is the current position, from 0, and \`count\` the number of positions. With one slide to a view there is one per slide. With several, the last slides share the last position, so there are fewer.

\`\`\`js
const show = () => {
  label.textContent = \`Slide \${carousel.index + 1} of \${carousel.count}\`;
};
carousel.addEventListener('carousel-change', show);

carousel.index = 2;
carousel.scrollNext();
carousel.scrollToSlide(4); // the position that shows the fifth slide
\`\`\`

Set the \`index\` attribute to start somewhere else.

## Events

\`carousel-value-change\` fires before a user's move, from a button, a key, a drag or a swipe, with \`{ value, count }\`. \`preventDefault()\` keeps the carousel where it is; after a swipe it scrolls back. A script's own changes do not fire it.

\`carousel-change\` follows every change of position or count, with \`{ index, count }\`.

## Loop

With \`loop\`, the buttons, the keys, a mouse drag and autoplay go from the last position to the first and back. A swipe or a trackpad stops at the ends, because the scrolling is the browser's.

## Autoplay

\`\`\`html
<shadcn-carousel autoplay autoplay-delay="6000" aria-label="News">
  <shadcn-carousel-autoplay></shadcn-carousel-autoplay>
  <shadcn-carousel-content>…</shadcn-carousel-content>
</shadcn-carousel>
\`\`\`

It waits while the pointer is over the carousel or the page is hidden. It stops when focus comes into the carousel or the user moves it, and starts again with the button or \`play()\`. For a user who asks for reduced motion it does not run, and the button is not shown.`,
};
