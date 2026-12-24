export default {
  title: 'Slider',
  summary: 'A form control for selecting one value or a range from a span of numbers.',
  useWhen: 'approximate numeric choices where visual position aids understanding',
  avoidWhen: 'the user must enter an exact arbitrary number; use Input',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example:
    '<shadcn-slider name="price" min="0" max="500" step="10" value="100,300" thumb-labels="Lowest price, Highest price" aria-label="Price"></shadcn-slider>',
  guide:
    'The element is a form control. `value` is a number, or a list for several thumbs (`value="20,80"`, or an array in a script); each value is submitted under `name`. `input` fires while the value changes and `change` when the user settles on it. `orientation="vertical"` rises from the bottom and is 10rem high unless you give it a height.\n\nTo format what a screen reader says, set `getValueText = (value, thumb) => …` from a script.',
  accessibility:
    'Name the slider with a `<label>`, a `shadcn-label`, `aria-label` or `aria-labelledby`, and each of several thumbs with `thumb-labels`. Each thumb is a native range input and one Tab stop. Arrow keys move a step, following the text direction, Page Up and Page Down a tenth of the range, and Home and End go to the ends.',
  rules: {
    do: 'Give a slider with two thumbs a name for each, and show the value in text when it matters.',
    dont: 'Do not use a slider where the user needs to type an exact number.',
  },
};
