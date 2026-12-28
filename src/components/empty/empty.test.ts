import { describe, expect, test } from 'vitest';
import { accessibleNames, axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';

const icon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/></svg>';
const composed = (attributes = '') => `
  <shadcn-empty ${attributes}>
    <shadcn-empty-header>
      <shadcn-empty-media variant="icon">${icon}</shadcn-empty-media>
      <shadcn-empty-title>No projects</shadcn-empty-title>
      <shadcn-empty-description>Create one, or <a href="#import">import it</a>.</shadcn-empty-description>
    </shadcn-empty-header>
    <shadcn-empty-content><shadcn-button>Create project</shadcn-button></shadcn-empty-content>
  </shadcn-empty>`;
const rect = (page: Element, selector: string) => get(page, selector).getBoundingClientRect();
const centre = (box: DOMRect) => box.left + box.width / 2;
const empty = (page: Element) => get(page, 'shadcn-empty');
/** The text the element draws for itself. */
const own = (page: Element) =>
  [...empty(page).shadowRoot!.querySelectorAll('h3, p')].map((each) => {
    const slot = each.querySelector('slot')!;
    return slot.assignedNodes().length ? slot.assignedNodes()[0].textContent : slot.textContent?.trim();
  });

describe('shadcn-empty, made of parts', () => {
  test('shows its parts centred and nothing of its own', async () => {
    const page = await mount(`<div style="width: 500px">${composed()}</div>`);
    const middle = centre(rect(page, 'shadcn-empty'));

    expect(own(page)).toEqual([]);
    for (const selector of ['shadcn-empty-title', 'shadcn-empty-media', 'shadcn-button']) {
      expect(centre(rect(page, selector))).toBeCloseTo(middle, 0);
    }
    expect(rect(page, 'shadcn-empty-header').width).toBeLessThanOrEqual(384);
  });

  test('has the media box, title and text of the current look', async () => {
    const page = await mount(composed());
    const media = part(get(page, 'shadcn-empty-media'), 'media').getBoundingClientRect();

    expect([media.width, media.height]).toEqual([32, 32]);
    expect(rect(page, 'svg').width).toBe(16);
    expect(getComputedStyle(get(page, 'shadcn-empty-title')).fontSize).toBe('14px');
    expect(getComputedStyle(part(empty(page), 'empty')).borderTopStyle).toBe('dashed');
    expect(getComputedStyle(part(empty(page), 'empty')).borderTopWidth).toBe('0px');
  });

  test('media with variant="default" leaves its content as it is', async () => {
    const page = await mount(
      '<shadcn-empty><shadcn-empty-media><div style="width: 90px; height: 40px"></div></shadcn-empty-media></shadcn-empty>',
    );
    const media = part(get(page, 'shadcn-empty-media'), 'media').getBoundingClientRect();

    expect([media.width, media.height]).toEqual([90, 40]);
  });

  test('carries the data attributes of each part', async () => {
    const page = await mount(composed());

    expect([...page.querySelectorAll<HTMLElement>('[data-slot^="empty"]')].map((each) => each.dataset.slot)).toEqual([
      'empty',
      'empty-header',
      'empty-icon',
      'empty-title',
      'empty-description',
      'empty-content',
    ]);
    expect(get(page, 'shadcn-empty-media').dataset.variant).toBe('icon');
  });

  test('drops the text of its own when parts arrive later', async () => {
    const page = await mount('<shadcn-empty></shadcn-empty>');
    expect(own(page)).toEqual(['No results found']);

    empty(page).innerHTML = '<shadcn-empty-header><shadcn-empty-title>Loaded</shadcn-empty-title></shadcn-empty-header>';
    await settle();

    expect(own(page)).toEqual([]);
  });

  test('underlines a link in the description', async () => {
    const page = await mount(composed());

    expect(getComputedStyle(get(page, 'a')).textDecorationLine).toBe('underline');
  });

  test('wraps long words', async () => {
    const page = await mount(
      `<div style="width: 200px"><shadcn-empty><shadcn-empty-header><shadcn-empty-title>${'x'.repeat(60)}</shadcn-empty-title></shadcn-empty-header></shadcn-empty></div>`,
    );

    expect(part(empty(page), 'empty').scrollWidth).toBeLessThanOrEqual(200);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(composed());

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-empty, with the attributes and slots of 0.2.1', () => {
  test('has a heading and an icon by itself', async () => {
    const page = await mount('<shadcn-empty></shadcn-empty>');

    expect(await accessibleNames(page, 'heading')).toEqual(['No results found']);
    expect(empty(page).shadowRoot!.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  test('shows heading, description and action', async () => {
    const page = await mount(
      '<shadcn-empty heading="No projects" description="Create one to start."><shadcn-button slot="action">Create</shadcn-button></shadcn-empty>',
    );

    expect(own(page)).toEqual(['No projects', 'Create one to start.']);
    expect(rect(page, 'shadcn-button').height).toBeGreaterThan(0);
  });

  test('shows the title, description and icon slots', async () => {
    const page = await mount(`
      <shadcn-empty>
        <span slot="icon">${icon}</span><span slot="title">Nothing here</span><span slot="description">Try again.</span>
      </shadcn-empty>`);

    expect(own(page)).toEqual(['Nothing here', 'Try again.']);
    expect(rect(page, '[slot="description"]').height).toBeGreaterThan(0);
  });

  test('follows a heading set later', async () => {
    const page = await mount('<shadcn-empty></shadcn-empty>');

    empty(page).setAttribute('heading', 'No mail');
    await settle();

    expect(await accessibleNames(page, 'heading')).toEqual(['No mail']);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount('<shadcn-empty heading="No projects" description="Create one to start."></shadcn-empty>');

    expect(await axeViolations(page)).toEqual([]);
  });
});
