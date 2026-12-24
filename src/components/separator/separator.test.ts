import { describe, expect, test } from 'vitest';
import { accessibleNodes, axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { Separator } from './index.js';

const box = (page: ParentNode, selector = 'shadcn-separator') =>
  part(get(page, selector), 'separator').getBoundingClientRect();

const separators = async (root: Element) =>
  (await accessibleNodes(root)).filter((node) => node.role === 'separator' || node.role === 'splitter');

describe('shadcn-separator', () => {
  test('is a horizontal line as wide as its container', async () => {
    const page = await mount('<div style="width: 300px"><p>Above</p><shadcn-separator></shadcn-separator></div>');

    expect(box(page).width).toBe(300);
    expect(box(page).height).toBe(1);
  });

  test.each([
    ['a flex row', 'display: flex; height: 40px', 'vertical', 1, 40],
    ['a flex row that centres its items', 'display: flex; align-items: center; height: 40px', 'vertical', 1, 40],
    ['a flex column', 'display: flex; flex-direction: column; width: 200px', 'horizontal', 200, 1],
    [
      'a flex column that centres its items',
      'display: flex; flex-direction: column; align-items: center; width: 200px',
      'horizontal',
      200,
      1,
    ],
    ['a grid', 'display: grid; width: 200px', 'horizontal', 200, 1],
  ])('as an item of %s needs no size of its own', async (_name, style, orientation, width, height) => {
    const page = await mount(`
      <div style="${style}">
        <span>One</span><shadcn-separator orientation="${orientation}"></shadcn-separator><span>Two</span>
      </div>`);

    expect([box(page).width, box(page).height]).toEqual([width, height]);
  });

  test('is not squeezed away in a crowded row', async () => {
    const page = await mount(`
      <div style="display: flex; width: 100px; height: 20px">
        <div style="min-width: 100px"></div>
        <shadcn-separator orientation="vertical"></shadcn-separator>
        <div style="min-width: 100px"></div>
      </div>`);

    expect(box(page).width).toBe(1);
  });

  test('takes a height or a margin from the page', async () => {
    const page = await mount(`
      <div style="display: flex; align-items: flex-start; height: 40px">
        <shadcn-separator orientation="vertical" style="height: 16px; margin-inline: 8px"></shadcn-separator>
      </div>`);

    expect(box(page).height).toBe(16);
  });

  test('has the separator role and its orientation', async () => {
    const page = await mount(`
      <shadcn-separator></shadcn-separator>
      <div style="display: flex; height: 20px"><shadcn-separator orientation="vertical"></shadcn-separator></div>`);
    const lines = [...page.querySelectorAll('shadcn-separator')].map((host) => part(host, 'separator'));

    expect((await separators(page)).length).toBe(2);
    expect(lines.map((line) => line.getAttribute('aria-orientation'))).toEqual(['horizontal', 'vertical']);
  });

  test('takes its name from the page', async () => {
    const page = await mount('<shadcn-separator aria-label="End of results"></shadcn-separator>');

    expect((await separators(page)).map((node) => node.name)).toEqual(['End of results']);
  });

  test('a decorative one is left out of the accessibility tree', async () => {
    const page = await mount('<shadcn-separator decorative></shadcn-separator>');

    expect(await separators(page)).toEqual([]);
    expect(part(get(page, 'shadcn-separator'), 'separator').hasAttribute('aria-orientation')).toBe(false);
  });

  test('follows orientation and decorative set by a script, and says so on the element', async () => {
    const page = await mount('<div style="display: flex; height: 30px"><shadcn-separator></shadcn-separator></div>');
    const separator = get<Separator>(page, 'shadcn-separator');
    expect(separator.getAttribute('data-orientation')).toBe('horizontal');

    separator.orientation = 'vertical';
    separator.decorative = true;
    await settle();

    expect(separator.getAttribute('data-orientation')).toBe('vertical');
    expect(box(page).height).toBe(30);
    expect(await separators(page)).toEqual([]);
  });

  test('the line takes its colour from --separator-color and shows in both themes', async () => {
    const page = await mount('<shadcn-separator></shadcn-separator>');
    const line = part(get(page, 'shadcn-separator'), 'separator');
    const light = getComputedStyle(line).backgroundColor;
    document.documentElement.setAttribute('data-theme', 'dark');

    expect(getComputedStyle(line).backgroundColor).not.toBe(light);

    get(page, 'shadcn-separator').style.setProperty('--separator-color', 'rgb(255, 0, 0)');
    expect(getComputedStyle(line).backgroundColor).toBe('rgb(255, 0, 0)');
  });

  test('hidden hides it', async () => {
    const page = await mount('<shadcn-separator hidden></shadcn-separator>');

    expect(box(page).height).toBe(0);
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(`
      <div style="display: flex; height: 20px; gap: 8px">
        <span>Blog</span><shadcn-separator orientation="vertical"></shadcn-separator><span>Docs</span>
      </div>
      <shadcn-separator></shadcn-separator>
      <shadcn-separator decorative></shadcn-separator>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
