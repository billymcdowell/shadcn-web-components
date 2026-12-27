/**
 * What a class or a style on an element does not reach, because the component draws it in a part inside.
 * `test/drawn-inside.test.ts` tries each line of this in a browser.
 */

/** Classes of Tailwind, and the properties they set. */
const surface = [/^(?:bg|rounded|border(?!-(?:collapse|separate|spacing)))(?:-|$)/, /^(?:background|border)(?:-(?!collapse|spacing)|$)/];
const padding = [/^p[xytrblse]?-/, /^padding/];
const height = [/^(?:(?:min-|max-)?h|size)-/, /^(?:min-|max-)?(?:height|block-size)$/];
const width = [/^(?:min-|max-)?w-/, /^(?:min-|max-)?(?:width|inline-size)$/];
const layout = [/^(?:grid|flex|flex-(?:col|row|wrap)(?:-reverse)?|inline-(?:grid|flex)|(?:grid-cols|gap|items|justify)-.+)$/, /^(?:gap|(?:row|column)-gap|grid-template.*|flex-direction|flex-wrap|align-items|justify-content)$/];

/** The part of a button is `button`, that of a card's header `header`. */
const own = (tags) => Object.fromEntries(tags.split(' ').map((tag) => [tag, /[^-]*$/.exec(tag)[0]]));

export const drawnInside = [
  {
    kinds: { surface, padding, height },
    parts: {
      ...own('alert badge button input input-group-button kbd select-trigger textarea toggle'),
      'input-group': 'input-group',
      'native-select': 'select',
      'toggle-group-item': 'toggle',
    },
  },
  { kinds: { surface, padding }, parts: own('card item') },
  { kinds: { padding, layout }, parts: own('card-header card-content card-footer') },
  {
    kinds: { surface, padding, height, width, layout },
    parts: own(
      'dialog-content alert-dialog-content sheet-content drawer-content popover-content hover-card-content tooltip-content dropdown-menu-content context-menu-content menubar-content',
    ),
  },
  { kinds: { surface, padding, height }, parts: own('select-content combobox-content') },
  { kinds: { height }, parts: { chart: 'container' } },
];

const byTag = new Map(
  drawnInside.flatMap(({ kinds, parts }) => Object.entries(parts).map(([tag, part]) => [`shadcn-${tag}`, { part, kinds: Object.values(kinds) }])),
);

/** What is wrong with the value of `class` or `style` on `tag`. */
export function problemInside(tag, name, value) {
  const drawn = byTag.get(tag);
  if (!drawn || !value || !/^(?:class|className|style)$/.test(name)) return undefined;
  const { part, kinds } = drawn;
  if (name === 'style') {
    const lost = value.split(';').map((line) => line.split(':')[0].trim()).filter((property) => kinds.some(([, properties]) => properties.test(property)));
    return lost.length ? `draws its own box inside, which \`${lost.join('`, `')}\` in \`style\` does not reach. Style \`${tag}::part(${part})\`.` : undefined;
  }
  const lost = value.split(/\s+/).filter((each) => !/[${]|::/.test(each)).filter((each) => {
    const utility = each.slice(each.lastIndexOf(':') + 1).replace(/^!|!$/g, '');
    return kinds.some(([classes]) => classes.test(utility));
  });
  if (!lost.length) return undefined;
  const written = lost.map((each) => each.replace(/([^:]*)$/, `[&::part(${part})]:$1`));
  return `draws its own box inside, which "${lost.join(' ')}" does not reach. Write "${written.join(' ')}".`;
}
