export default {
  title: 'Aspect Ratio',
  summary: 'A box that keeps a fixed width-to-height ratio.',
  useWhen: 'responsive media, maps, embeds, or placeholders that must not cause layout shift',
  avoidWhen: 'content needs intrinsic or unconstrained height',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-aspect-ratio ratio="16 / 9">
  <img src="hero.jpg" alt="Mountain landscape">
</shadcn-aspect-ratio>`,
  guide:
    '`ratio` is width divided by height, written as `16 / 9` or as a number. The box is as wide as its container; what you put in it fills it, and images are cropped to cover it. A `border-radius` set on the element rounds the content too.',
};
