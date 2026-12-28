import { describe, expect, test } from 'vitest';
import { axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';

const image =
  '<img alt="Cover" src="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'40\' height=\'20\'/%3E">';
const parts = (attributes = '') => `
  <shadcn-card ${attributes}>
    <shadcn-card-header>
      <shadcn-card-title>Team plan</shadcn-card-title>
      <shadcn-card-description>For growing teams.</shadcn-card-description>
      <shadcn-card-action><shadcn-button variant="link">Change</shadcn-button></shadcn-card-action>
    </shadcn-card-header>
    <shadcn-card-content>$29 per month</shadcn-card-content>
    <shadcn-card-footer><shadcn-button>Choose plan</shadcn-button></shadcn-card-footer>
  </shadcn-card>`;
const rect = (page: Element, selector: string) => get(page, selector).getBoundingClientRect();
const box = (page: Element, selector = 'shadcn-card') => part(get(page, selector), 'card');
const inner = (page: Element, selector: string, name: string) => part(get(page, selector), name);

/** The space between the card's side and where the text of `selector` starts. */
function inset(page: Element, selector: string): number {
  const text = document.createRange();
  const node = [...get(page, selector).childNodes].find((each) => each.textContent?.trim())!;
  text.selectNodeContents(node);
  return text.getBoundingClientRect().left - rect(page, 'shadcn-card').left;
}

describe('shadcn-card', () => {
  test('has the spacing and title size of the current look', async () => {
    const page = await mount(`<div style="width: 320px">${parts()}</div>`);

    expect(inset(page, 'shadcn-card-title')).toBeCloseTo(16, 0);
    expect(inset(page, 'shadcn-card-content')).toBeCloseTo(16, 0);
    expect(rect(page, 'shadcn-card-title').top - rect(page, 'shadcn-card').top).toBeCloseTo(16, 0);
    expect(getComputedStyle(get(page, 'shadcn-card-title')).fontSize).toBe('16px');
    expect(get(page, 'shadcn-card').dataset).toMatchObject({ slot: 'card', size: 'default' });
  });

  test('size="sm" tightens the spacing and the title', async () => {
    const page = await mount(`<div style="width: 320px">${parts('size="sm"')}</div>`);

    expect(inset(page, 'shadcn-card-title')).toBeCloseTo(12, 0);
    expect(getComputedStyle(get(page, 'shadcn-card-title')).fontSize).toBe('14px');
  });

  test('--card-spacing sets the spacing', async () => {
    const page = await mount(`<div style="width: 320px">${parts('style="--card-spacing: 24px"')}</div>`);

    expect(inset(page, 'shadcn-card-content')).toBeCloseTo(24, 0);
  });

  test.each(['ltr', 'rtl'])('%s: the action is in the top corner at the end of the header', async (dir) => {
    const page = await mount(`<div dir="${dir}" style="width: 320px">${parts()}</div>`);
    const card = rect(page, 'shadcn-card');
    const action = rect(page, 'shadcn-card-action');
    const title = rect(page, 'shadcn-card-title');

    expect(dir === 'ltr' ? card.right - action.right : action.left - card.left).toBeCloseTo(16, 0);
    expect(action.top).toBeCloseTo(title.top, 0);
    expect(rect(page, 'shadcn-card-description').width).toBeCloseTo(title.width, 0);
  });

  test('the footer is a band along the bottom edge', async () => {
    const page = await mount(`<div style="width: 320px">${parts()}</div>`);
    const footer = inner(page, 'shadcn-card-footer', 'footer');

    expect(footer.getBoundingClientRect().bottom).toBeCloseTo(rect(page, 'shadcn-card').bottom, 0);
    expect(footer.getBoundingClientRect().width).toBeCloseTo(320, 0);
    expect(getComputedStyle(footer).borderTopWidth).toBe('1px');
    expect(getComputedStyle(footer).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('an image first or last meets the edge', async () => {
    const page = await mount(`<div style="width: 320px">
      <shadcn-card id="top">${image}<shadcn-card-content>Below</shadcn-card-content></shadcn-card>
      <shadcn-card id="bottom"><shadcn-card-content>Above</shadcn-card-content>${image}</shadcn-card></div>`);

    expect(rect(page, '#top img').top).toBeCloseTo(rect(page, '#top').top, 0);
    expect(rect(page, '#top img').width).toBeCloseTo(320, 0);
    expect(rect(page, '#bottom img').bottom).toBeCloseTo(rect(page, '#bottom').bottom, 0);
  });

  test('cards in a grid stretch with their row, footers at the bottom', async () => {
    const card = (text: string) =>
      `<shadcn-card><shadcn-card-content>${text}</shadcn-card-content><shadcn-card-footer>Footer</shadcn-card-footer></shadcn-card>`;
    const page = await mount(
      `<div style="display: grid; grid-template-columns: 1fr 1fr; width: 400px">${card('Short')}${card('Long text '.repeat(30))}</div>`,
    );
    const [first, second] = [...page.querySelectorAll('shadcn-card')];

    expect(part(first, 'card').getBoundingClientRect().height).toBeCloseTo(
      part(second, 'card').getBoundingClientRect().height,
      0,
    );
    const footers = [...page.querySelectorAll('shadcn-card-footer')].map(
      (each) => part(each, 'footer').getBoundingClientRect().bottom,
    );
    expect(footers[0]).toBeCloseTo(footers[1], 0);
    expect(footers[0]).toBeCloseTo(first.getBoundingClientRect().bottom, 0);
  });

  test('keeps the header and footer slots of 0.2.1', async () => {
    const page = await mount(`<div style="width: 320px"><shadcn-card>
      <shadcn-card-footer slot="footer">Last</shadcn-card-footer>
      <shadcn-card-content>Middle</shadcn-card-content>
      <shadcn-card-header slot="header"><shadcn-card-title>First</shadcn-card-title></shadcn-card-header>
    </shadcn-card></div>`);

    expect(rect(page, 'shadcn-card-header').bottom).toBeLessThan(rect(page, 'shadcn-card-content').top);
    expect(rect(page, 'shadcn-card-content').bottom).toBeLessThan(rect(page, 'shadcn-card-footer').top);
    expect(inset(page, 'shadcn-card-content')).toBeCloseTo(16, 0);
  });

  test('pads content that is not in a part', async () => {
    const page = await mount(`<div style="width: 320px"><shadcn-card>
      <div slot="header">Head</div>
      <p>Body</p>
      <div slot="footer">Foot</div>
    </shadcn-card></div>`);

    expect(['[slot="header"]', 'p', '[slot="footer"]'].map((selector) => Math.round(inset(page, selector)))).toEqual([
      16, 16, 16,
    ]);
  });

  test('pads loose text that arrives later', async () => {
    const page = await mount('<div style="width: 320px"><shadcn-card></shadcn-card></div>');

    get(page, 'shadcn-card').textContent = 'Arrived';
    await settle();

    expect(inset(page, 'shadcn-card')).toBeCloseTo(16, 0);
  });

  test('wraps long words', async () => {
    const page = await mount(
      `<div style="width: 160px"><shadcn-card><shadcn-card-content>${'x'.repeat(80)}</shadcn-card-content></shadcn-card></div>`,
    );

    expect(box(page).scrollWidth).toBeLessThanOrEqual(160);
  });

  test('content that is too wide does not widen the grid the card is in', async () => {
    const page = await mount(
      `<div style="display: grid; width: 160px"><shadcn-card><shadcn-card-content><div style="overflow: auto"><div style="width: 400px">Wide</div></div></shadcn-card-content></shadcn-card></div>`,
    );

    expect(rect(page, 'shadcn-card').width).toBe(160);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(
      parts().replace('Choose plan</shadcn-button>', 'Choose plan</shadcn-button><shadcn-card-description>Billed monthly</shadcn-card-description>'),
    );

    expect(await axeViolations(page)).toEqual([]);
  });
});
