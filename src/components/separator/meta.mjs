export default {
  title: 'Separator',
  summary: 'A horizontal or vertical line that divides content.',
  useWhen: 'separating related groups where spacing alone is insufficient',
  avoidWhen: 'a heading or stronger semantic boundary is needed',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<div style="display: flex; align-items: center; gap: 1rem; height: 1.25rem">
  <span>Blog</span>
  <shadcn-separator orientation="vertical"></shadcn-separator>
  <span>Docs</span>
</div>`,
  guide:
    'A horizontal separator is as wide as its container. A vertical one takes the height of the flex or grid row it is in; anywhere else, give it a height. For a short line in a row, such as a header, set `height: 1rem; align-self: center`. `--separator-color` changes its colour.',
  accessibility: `It is announced as a separator. Set \`decorative\` when the line is only for looks.`,
};
