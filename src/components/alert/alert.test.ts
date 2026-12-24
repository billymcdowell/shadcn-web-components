import { describe, expect, test } from 'vitest';
import { accessibleNames, accessibleNodes, axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';

const icon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/></svg>';
const full = (attributes = '', first = icon) => `
  <shadcn-alert ${attributes}>
    ${first}
    <shadcn-alert-title>Heads up</shadcn-alert-title>
    <shadcn-alert-description>You can add components with the CLI.</shadcn-alert-description>
  </shadcn-alert>`;
const box = (page: Element) => part(get(page, 'shadcn-alert'), 'alert');
const rect = (page: Element, selector: string) => get(page, selector).getBoundingClientRect();
const contentStart = (page: Element) => {
  const style = getComputedStyle(box(page));
  return box(page).getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
};
const roles = async (page: Element, role: string) => (await accessibleNodes(page)).filter((node) => node.role === role);

describe('shadcn-alert', () => {
  test('without an icon, its text is not indented', async () => {
    const page = await mount('<shadcn-alert><shadcn-alert-title>Heads up</shadcn-alert-title></shadcn-alert>');

    expect(rect(page, 'shadcn-alert-title').left).toBeCloseTo(contentStart(page), 0);
  });

  test.each([
    ['a child svg', icon],
    ['the icon slot', '<span slot="icon" aria-hidden="true">!</span>'],
  ])('puts %s before the title and the description', async (_, mark) => {
    const page = await mount(full('', mark));
    const found = rect(page, 'shadcn-alert > :first-child');
    const title = rect(page, 'shadcn-alert-title');

    expect(found.left).toBeCloseTo(box(page).getBoundingClientRect().left + 11, 0);
    expect(found.width).toBe(16);
    expect(title.left - found.right).toBeCloseTo(8, 0);
    expect(rect(page, 'shadcn-alert-description').left).toBeCloseTo(title.left, 0);
    expect(found.top + found.height / 2).toBeCloseTo(title.top + title.height / 2, 0);
  });

  test('right to left, the icon is on the right and the action on the left', async () => {
    const page = await mount(`<div dir="rtl">${full().replace(
      '</shadcn-alert>',
      '<shadcn-alert-action><button>Undo</button></shadcn-alert-action></shadcn-alert>',
    )}</div>`);
    const edge = box(page).getBoundingClientRect();

    expect(edge.right - rect(page, 'svg').right).toBeCloseTo(11, 0);
    expect(rect(page, 'shadcn-alert-action').left - edge.left).toBeCloseTo(9, 0);
    expect(rect(page, 'shadcn-alert-title').right).toBeLessThan(rect(page, 'svg').left);
  });

  test('keeps the action in the top corner, clear of the text', async () => {
    const page = await mount(`
      <div style="width: 320px"><shadcn-alert>
        <shadcn-alert-title>A title long enough that it has to wrap onto a second line here</shadcn-alert-title>
        <shadcn-alert-action><shadcn-button size="xs">Enable</shadcn-button></shadcn-alert-action>
      </shadcn-alert></div>`);
    const edge = box(page).getBoundingClientRect();
    const action = rect(page, 'shadcn-alert-action');

    expect(edge.right - action.right).toBeCloseTo(9, 0);
    expect(action.top - edge.top).toBeCloseTo(9, 0);
    expect(rect(page, 'shadcn-alert-title').right).toBeLessThanOrEqual(action.left);
  });

  test('an icon or action that arrives later is placed too', async () => {
    const page = await mount('<shadcn-alert><shadcn-alert-title>Later</shadcn-alert-title></shadcn-alert>');

    get(page, 'shadcn-alert').insertAdjacentHTML('afterbegin', icon);
    await settle();

    expect(rect(page, 'shadcn-alert-title').left).toBeGreaterThan(rect(page, 'svg').right);
  });

  test('keeps loose text and inline elements in one paragraph, as 0.2.1 did', async () => {
    const page = await mount('<shadcn-alert>Your <strong>plan</strong> expired.</shadcn-alert>');

    expect(box(page).getBoundingClientRect().height).toBeLessThan(48);
  });

  test('is an alert, and takes a quieter role from the page', async () => {
    const loud = await mount(full());
    expect(await roles(loud, 'alert')).toHaveLength(1);

    const quiet = await mount(full('role="status"'));
    expect(await roles(quiet, 'alert')).toHaveLength(0);
    expect(await roles(quiet, 'status')).toHaveLength(1);

    get(quiet, 'shadcn-alert').removeAttribute('role');
    await settle();
    expect(await roles(quiet, 'alert')).toHaveLength(1);
  });

  test('takes a name from aria-label', async () => {
    const page = await mount('<shadcn-alert aria-label="Billing">Card expired</shadcn-alert>');

    expect(await accessibleNames(page, 'alert')).toEqual(['Billing']);
  });

  test('carries the data attributes of each part', async () => {
    const page = await mount(
      full('variant="destructive"').replace(
        '</shadcn-alert>',
        '<shadcn-alert-action></shadcn-alert-action></shadcn-alert>',
      ),
    );

    expect([...page.querySelectorAll<HTMLElement>('[data-slot]')].map((each) => each.dataset.slot)).toEqual([
      'alert',
      'alert-title',
      'alert-description',
      'alert-action',
    ]);
    expect(get(page, 'shadcn-alert').dataset.variant).toBe('destructive');
  });

  test.each(['default', 'destructive'])('%s passes axe in light and dark', async (variant) => {
    const page = await mount(
      full(`variant="${variant}"`).replace(
        '</shadcn-alert>',
        '<shadcn-alert-action><shadcn-button size="xs">Enable</shadcn-button></shadcn-alert-action></shadcn-alert>',
      ),
    );

    expect(await axeViolations(page)).toEqual([]);
  });

  test('underlines links in the title and the description', async () => {
    const page = await mount(`<shadcn-alert>
      <shadcn-alert-title><a href="#title">Plan</a></shadcn-alert-title>
      <shadcn-alert-description>Read <a href="#text">the plan</a>.</shadcn-alert-description>
    </shadcn-alert>`);

    for (const link of page.querySelectorAll('a')) expect(getComputedStyle(link).textDecorationLine).toBe('underline');
  });

  test('wraps a long word instead of overflowing', async () => {
    const page = await mount(
      `<div style="width: 200px"><shadcn-alert><shadcn-alert-title>${'x'.repeat(90)}</shadcn-alert-title></shadcn-alert></div>`,
    );

    expect(box(page).scrollWidth).toBeLessThanOrEqual(200);
  });
});
