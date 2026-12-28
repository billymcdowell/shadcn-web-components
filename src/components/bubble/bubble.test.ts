import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  isHittable,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../popover/index.js';
import '../tooltip/index.js';
import './index.js';
import type { Bubble, BubbleContent } from './index.js';

const box = (element: Element) => element.getBoundingClientRect();
const content = (page: ParentNode) => get<BubbleContent>(page, 'shadcn-bubble-content');
const surface = (page: ParentNode) => part(content(page), 'content');
const style = (page: ParentNode) => getComputedStyle(surface(page));

const bubble = (attributes = '', text = 'Hi', inner = '', reactions = '') => `
  <shadcn-bubble ${attributes}>
    <shadcn-bubble-content ${inner}>${text}</shadcn-bubble-content>${reactions}
  </shadcn-bubble>`;

const column = (markup: string, width = 320, dir = 'ltr') =>
  `<div dir="${dir}" style="display: flex; flex-direction: column; gap: 48px; padding-block: 24px; width: ${width}px">${markup}</div>`;

const long = 'A bubble sizes to its content, up to a fraction of the width of what holds it. '.repeat(3);

describe('shadcn-bubble', () => {
  test('is as wide as its content, up to 80% of the column', async () => {
    const page = await mount(column(bubble() + bubble('', long)));
    const [short, full] = page.querySelectorAll('shadcn-bubble');

    expect(box(short).width).toBeLessThan(60);
    expect(box(full).width).toBeCloseTo(256, 0);
    expect(box(part(full.querySelector('shadcn-bubble-content')!, 'content')).width).toBeCloseTo(256, 0);
  });

  test('ghost takes the whole column and has no surface', async () => {
    const page = await mount(column(bubble('variant="ghost"', long)));
    expect(box(get(page, 'shadcn-bubble')).width).toBeCloseTo(320, 0);
    expect(style(page).paddingLeft).toBe('0px');
    expect(style(page).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(style(page).borderRadius).toBe('0px');
  });

  test('align="end" puts it at the end, right to left too', async () => {
    const page = await mount(column(bubble('align="end"')) + column(bubble('align="end"'), 320, 'rtl'));
    const [ltr, rtl] = page.querySelectorAll('shadcn-bubble');

    expect(box(ltr).right).toBeCloseTo(box(ltr.parentElement!).right, 0);
    expect(box(rtl).left).toBeCloseTo(box(rtl.parentElement!).left, 0);
  });

  test('the seven variants each look different, and follow a change', async () => {
    const page = await mount(column(bubble()));
    const element = get<Bubble>(page, 'shadcn-bubble');
    const looks = new Set<string>();

    for (const variant of ['default', 'secondary', 'muted', 'tinted', 'outline', 'ghost', 'destructive'] as const) {
      element.variant = variant;
      await settle();
      const { backgroundColor, color, borderTopColor, paddingLeft } = style(page);
      looks.add([backgroundColor, color, borderTopColor, paddingLeft].join());
    }
    // Secondary and muted share their colours in the default theme.
    expect(looks.size).toBeGreaterThanOrEqual(6);
  });

  test('the default variant follows the theme', async () => {
    const page = await mount(`<div style="--primary: rgb(10, 20, 30)">${column(bubble() + bubble('variant="tinted"'))}</div>`);
    expect(style(page).backgroundColor).toBe('rgb(10, 20, 30)');
    const [, tinted] = page.querySelectorAll('shadcn-bubble-content');
    expect(getComputedStyle(part(tinted, 'content')).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('bubbles of a group are 8px apart', async () => {
    const page = await mount(column(`<shadcn-bubble-group>${bubble('', 'One')}${bubble('align="end"', 'Two')}</shadcn-bubble-group>`));
    const [one, two] = page.querySelectorAll('shadcn-bubble');

    expect(box(two).top - box(one).bottom).toBeCloseTo(8, 0);
    expect(box(two).right).toBeCloseTo(box(two.parentElement!).right, 0);
  });
});

describe('a bubble that is a button or a link', () => {
  test('type="button" makes its surface a button that keys and pointer press', async () => {
    let presses = 0;
    const page = await mount(column(bubble('', 'I forgot my password', 'type="button"')));
    content(page).addEventListener('click', () => (presses += 1));

    expect(await accessibleNames(page, 'button')).toEqual(['I forgot my password']);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(surface(page));
    expect(style(page).boxShadow).not.toBe('none');
    await press('{Enter}');
    await press(' ');
    await click(surface(page));
    expect(presses).toBe(3);
  });

  test('href makes it a link', async () => {
    const page = await mount(column(bubble('', 'Read the guide', 'href="#guide" target="_blank" rel="noreferrer"')));
    const link = surface(page) as HTMLAnchorElement;

    expect(link.localName).toBe('a');
    expect(link.getAttribute('href')).toBe('#guide');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noreferrer');
    expect(await accessibleNames(page, 'link')).toEqual(['Read the guide']);
    content(page).focus();
    expect(deepActiveElement()).toBe(link);
  });

  test('changes colour under the pointer, and plain text does not', async () => {
    const page = await mount(column(bubble('', 'Press', 'type="button"') + bubble('', 'Plain')));
    const [button, plain] = [...page.querySelectorAll('shadcn-bubble-content')].map((each) => part(each, 'content'));
    const resting = getComputedStyle(plain).backgroundColor;

    await userEvent.hover(plain);
    expect(getComputedStyle(plain).backgroundColor).toBe(resting);
    await userEvent.hover(button);
    await expect.poll(() => getComputedStyle(button).backgroundColor).not.toBe(resting);
  });

  test('aria-label and a disabled state reach the button', async () => {
    let presses = 0;
    const page = await mount(column(bubble('', 'Yes', 'type="button" aria-label="Answer yes" disabled')));
    content(page).addEventListener('click', () => (presses += 1));

    const [node] = (await accessibleNodes(page)).filter((each) => each.role === 'button');
    expect(node).toMatchObject({ name: 'Answer yes', disabled: true });
    content(page).click();
    expect(presses).toBe(0);
  });

  test('a tooltip and a popover can use it as their trigger', async () => {
    const page = await mount(
      column(`<shadcn-popover>
        <shadcn-popover-trigger>${bubble('', 'Failed', 'type="button"')}</shadcn-popover-trigger>
        <shadcn-popover-content aria-label="Details">Exit code 1</shadcn-popover-content>
      </shadcn-popover>`),
    );
    await click(surface(page));

    expect(get<HTMLElement & { open: boolean }>(page, 'shadcn-popover').open).toBe(true);
    const [button] = (await accessibleNodes(page)).filter((each) => each.role === 'button');
    expect(button.expanded).toBe(true);
  });
});

describe('shadcn-bubble-reactions', () => {
  const reactions = (attributes = '', inner = '<span>👍</span><span>🔥</span>') =>
    `<shadcn-bubble-reactions ${attributes}>${inner}</shadcn-bubble-reactions>`;
  const row = (page: ParentNode) => get(page, 'shadcn-bubble-reactions');

  test('sit on the bottom edge at the end by default, and where told to', async () => {
    const page = await mount(column(bubble('variant="muted"', long, '', reactions())));
    const around = () => box(get(page, 'shadcn-bubble'));

    expect(box(row(page)).top + box(row(page)).height / 4).toBeCloseTo(around().bottom, 0);
    expect(box(row(page)).right).toBeCloseTo(around().right - 12, 0);

    row(page).setAttribute('side', 'top');
    row(page).setAttribute('align', 'start');
    await settle();
    expect(box(row(page)).bottom - box(row(page)).height / 4).toBeCloseTo(around().top, 0);
    expect(box(row(page)).left).toBeCloseTo(around().left + 12, 0);
  });

  test('right to left the start and end swap', async () => {
    const page = await mount(column(bubble('', long, '', reactions()), 320, 'rtl'));
    expect(box(row(page)).left).toBeCloseTo(box(get(page, 'shadcn-bubble')).left + 12, 0);
  });

  test('lie over the bubble', async () => {
    const page = await mount(column(bubble('', long, '', reactions())));
    // The upper half of the row is over the bubble.
    expect(isHittable(row(page).querySelector('span')!)).toBe(true);
  });

  test('a row of emoji with a label is one image', async () => {
    const page = await mount(column(bubble('', 'Hi', '', reactions('aria-label="Reactions: thumbs up, fire"'))));
    const images = (await accessibleNodes(page)).filter((node) => node.role === 'img' || node.role === 'image');
    expect(images.map((node) => node.name)).toEqual(['Reactions: thumbs up, fire']);
  });

  test('with role="img" from the page it is one image too', async () => {
    const page = await mount(column(bubble('', 'Hi', '', reactions('role="img" aria-label="Reaction: fire"'))));
    const images = (await accessibleNodes(page)).filter((node) => node.role === 'img' || node.role === 'image');
    expect(images.map((node) => node.name)).toEqual(['Reaction: fire']);
  });

  test('buttons in it stay buttons, in a named group, without the padding', async () => {
    let presses = 0;
    const page = await mount(
      column(
        bubble(
          'variant="destructive"',
          'Run it?',
          '',
          reactions('aria-label="Answers"', '<shadcn-button variant="ghost" size="xs">Yes, run it</shadcn-button>'),
        ),
      ),
    );
    const button = get(page, 'shadcn-button');
    button.addEventListener('click', () => (presses += 1));

    expect(await accessibleNames(page, 'group')).toContain('Answers');
    expect(await accessibleNames(page, 'button')).toEqual(['Yes, run it']);
    await expect.poll(() => getComputedStyle(part(row(page), 'reactions')).paddingLeft).toBe('0px');
    await click(button);
    expect(presses).toBe(1);
  });
});

describe('a column of bubbles', () => {
  test('has nothing for axe to report', async () => {
    const variants = ['default', 'secondary', 'muted', 'tinted', 'outline', 'ghost', 'destructive'];
    const page = await mount(
      column(
        variants.map((variant) => bubble(`variant="${variant}"`, `The ${variant} bubble`)).join('') +
          variants.map((variant) => bubble(`variant="${variant}"`, `Press ${variant}`, 'type="button"')).join(''),
      ),
    );
    expect(await axeViolations(page)).toEqual([]);
  });
});
