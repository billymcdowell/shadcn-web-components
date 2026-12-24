import { describe, expect, test } from 'vitest';
import { accessibleNodes, axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { Spinner } from './spinner.js';

const spinner = (page: Element) => get<Spinner>(page, 'shadcn-spinner');
const box = (page: Element) => part(spinner(page), 'spinner');
const statuses = async (page: Element) =>
  (await accessibleNodes(page)).filter((node) => node.role === 'status').map((node) => node.name);

describe('shadcn-spinner', () => {
  test('is a status named Loading', async () => {
    const page = await mount('<shadcn-spinner></shadcn-spinner>');

    expect(await statuses(page)).toEqual(['Loading']);
    expect(spinner(page).dataset.slot).toBe('spinner');
  });

  test('takes another name from label, aria-label or aria-labelledby', async () => {
    const page = await mount(`
      <shadcn-spinner label="Saving"></shadcn-spinner>
      <shadcn-spinner aria-label="Uploading"></shadcn-spinner>
      <p id="what">Sending mail</p>
      <shadcn-spinner aria-labelledby="what"></shadcn-spinner>`);

    expect(await statuses(page)).toEqual(['Saving', 'Uploading', 'Sending mail']);
  });

  test('follows a name that changes, and goes back to Loading', async () => {
    const page = await mount('<shadcn-spinner></shadcn-spinner>');

    spinner(page).setAttribute('aria-label', 'Saving');
    await settle();
    expect(await statuses(page)).toEqual(['Saving']);
    expect(box(page).textContent?.trim()).toBe('Saving');

    spinner(page).removeAttribute('aria-label');
    await settle();
    expect(await statuses(page)).toEqual(['Loading']);
  });

  test('decorative is silent', async () => {
    const page = await mount('<p><shadcn-spinner decorative></shadcn-spinner> Loading</p>');

    expect(await statuses(page)).toEqual([]);
    expect(box(page).getAttribute('aria-hidden')).toBe('true');
  });

  test('is 16px, or 12px and 24px for sm and lg', async () => {
    const page = await mount(`
      <shadcn-spinner size="sm"></shadcn-spinner><shadcn-spinner></shadcn-spinner><shadcn-spinner size="lg"></shadcn-spinner>`);

    expect([...page.querySelectorAll('shadcn-spinner')].map((each) => each.getBoundingClientRect().width)).toEqual([
      12, 16, 24,
    ]);
  });

  test('takes its color from the text, or from --spinner-color', async () => {
    const page = await mount(`
      <div style="color: rgb(255, 0, 0)"><shadcn-spinner></shadcn-spinner>
      <shadcn-spinner style="--spinner-color: rgb(0, 0, 255)"></shadcn-spinner></div>`);

    expect([...page.querySelectorAll('shadcn-spinner')].map((each) => getComputedStyle(part(each, 'spinner')).color)).toEqual([
      'rgb(255, 0, 0)',
      'rgb(0, 0, 255)',
    ]);
  });

  test('turns', async () => {
    const page = await mount('<shadcn-spinner></shadcn-spinner>');

    const [animation] = box(page).getAnimations();
    expect((animation as CSSAnimation).animationName).toBe('shadcn-spin');
    expect(animation.effect?.getComputedTiming().iterations).toBe(Infinity);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount('<shadcn-spinner></shadcn-spinner><shadcn-spinner decorative></shadcn-spinner>');

    expect(await axeViolations(page)).toEqual([]);
  });
});
