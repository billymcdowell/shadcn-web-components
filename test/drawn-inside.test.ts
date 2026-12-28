import { describe, expect, test } from 'vitest';
import { mount } from './helpers.ts';

import.meta.glob('../src/components/*/index.ts', { eager: true });
const demos = Object.values(
  import.meta.glob<string>('../src/components/*/demo.html', { eager: true, query: '?raw', import: 'default' }),
);

/** The command line has no types. */
const [drawnInside] = Object.values(
  import.meta.glob<{ kinds: object; parts: Record<string, string> }[]>('../cli/lib/drawn.mjs', { eager: true, import: 'drawnInside' }),
);

/** One property of each kind. */
const samples: Record<string, [property: string, value: string]> = {
  surface: ['border-top-left-radius', '13px'],
  padding: ['padding-top', '13px'],
  height: ['height', '222px'],
  width: ['width', '222px'],
  layout: ['row-gap', '13px'],
};

const cases = drawnInside.flatMap(({ kinds, parts }) =>
  Object.entries(parts).map(([tag, part]) => [`shadcn-${tag}`, part, Object.keys(kinds).map((kind) => samples[kind])] as const),
);

/** The part, in the component's own demo with a rule added, and opened if it opens. */
async function partOf(tag: string, part: string, rule: string) {
  document.body.replaceChildren();
  const page = await mount(`${demos.find((demo) => new RegExp(`<${tag}[\\s>]`).test(demo))}<style>${rule}</style>`);
  const element = page.querySelector<HTMLElement>(tag)!;
  for (let root = element.parentElement; root && root !== page; root = root.parentElement) if ('open' in root) root.open = true;
  const inside = () => element.shadowRoot!.querySelector<HTMLElement>(`[part~='${part}']`)!;
  await expect.poll(() => inside().offsetHeight).toBeGreaterThan(0);
  return getComputedStyle(inside());
}

describe('a class that `check` moves to a part', () => {
  test.each(cases)('does nothing on %s, and works on its part %s', async (tag, part, properties) => {
    const declarations = properties.map(([property, value]) => `${property}: ${value};`).join(' ');

    const onElement = await partOf(tag, part, `${tag} { ${declarations} }`);
    for (const [property, value] of properties) expect(onElement.getPropertyValue(property), property).not.toBe(value);

    const onPart = await partOf(tag, part, `${tag}::part(${part}) { ${declarations} }`);
    for (const [property, value] of properties) expect(onPart.getPropertyValue(property), property).toBe(value);
  });
});
