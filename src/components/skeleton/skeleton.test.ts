import { describe, expect, test } from 'vitest';
import { accessibleNodes, axeViolations, get, mount, part } from '../../../test/helpers.js';
import './index.js';

const box = (page: Element, selector = 'shadcn-skeleton') => part(get(page, selector), 'skeleton');
const size = (element: Element) => {
  const rect = element.getBoundingClientRect();
  return [rect.width, rect.height];
};

describe('shadcn-skeleton', () => {
  test('is as large as the element is made', async () => {
    const page = await mount('<div style="width: 200px"><shadcn-skeleton style="height: 80px; width: 50%"></shadcn-skeleton></div>');

    expect(size(box(page))).toEqual([100, 80]);
    expect(getComputedStyle(box(page)).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(get(page, 'shadcn-skeleton').dataset.slot).toBe('skeleton');
  });

  test('takes width and height, and the variants have sizes of their own', async () => {
    const page = await mount(`
      <div style="width: 200px">
        <shadcn-skeleton width="120px" height="12px"></shadcn-skeleton>
        <shadcn-skeleton variant="text"></shadcn-skeleton>
        <shadcn-skeleton variant="heading"></shadcn-skeleton>
        <shadcn-skeleton variant="card"></shadcn-skeleton>
        <div style="display: flex"><shadcn-skeleton variant="avatar"></shadcn-skeleton><shadcn-skeleton variant="button"></shadcn-skeleton></div>
      </div>`);

    expect([...page.querySelectorAll('shadcn-skeleton')].map((each) => size(part(each, 'skeleton')))).toEqual([
      [120, 12],
      [200, 16],
      [200, 32],
      [200, 200],
      [40, 40],
      [96, 40],
    ]);
  });

  test('is round when the element is', async () => {
    const page = await mount(
      '<shadcn-skeleton style="width: 40px; height: 40px; border-radius: 9999px"></shadcn-skeleton><shadcn-skeleton variant="circle" width="40px" height="40px"></shadcn-skeleton>',
    );

    for (const each of page.querySelectorAll('shadcn-skeleton')) {
      expect(parseFloat(getComputedStyle(part(each, 'skeleton')).borderTopLeftRadius)).toBeGreaterThanOrEqual(20);
    }
  });

  test('is hidden from assistive technology', async () => {
    const page = await mount('<shadcn-skeleton variant="button" aria-label="Loading"></shadcn-skeleton>');

    expect(box(page).getAttribute('aria-hidden')).toBe('true');
    expect(box(page).hasAttribute('aria-busy')).toBe(false);
    expect(box(page).hasAttribute('aria-live')).toBe(false);
    expect((await accessibleNodes(page)).filter((node) => node.name)).toEqual([]);
  });

  test('pulses', async () => {
    const page = await mount('<shadcn-skeleton variant="text"></shadcn-skeleton>');

    expect((box(page).getAnimations() as CSSAnimation[]).map((each) => each.animationName)).toEqual(['pulse']);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount('<shadcn-skeleton variant="text"></shadcn-skeleton>');

    expect(await axeViolations(page)).toEqual([]);
  });
});
