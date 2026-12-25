import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  elementAt,
  get,
  isHittable,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../dialog/index.js';
import '../spinner/index.js';
import './index.js';
import type { Attachment } from './index.js';

const box = (element: Element) => element.getBoundingClientRect();
const card = (element: Element) => part(element, 'attachment');
const style = (element: Element) => getComputedStyle(card(element));
const scroller = (page: ParentNode) => part(get(page, 'shadcn-attachment-group'), 'group');

const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4h16v16H4z" /></svg>';
const image = `<img alt="Workspace" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='20'><rect width='40' height='20' fill='green'/></svg>">`;

const attachment = ({
  attributes = '',
  media = icon,
  mediaAttributes = '',
  title = 'report.pdf',
  description = 'PDF · 2.4 MB',
  actions = ['Remove report.pdf'],
  trigger = '',
} = {}) => `
  <shadcn-attachment ${attributes}>
    ${media ? `<shadcn-attachment-media ${mediaAttributes}>${media}</shadcn-attachment-media>` : ''}
    ${title ? `<shadcn-attachment-content><shadcn-attachment-title>${title}</shadcn-attachment-title><shadcn-attachment-description>${description}</shadcn-attachment-description></shadcn-attachment-content>` : ''}
    ${actions.length ? `<shadcn-attachment-actions>${actions.map((name) => `<shadcn-attachment-action aria-label="${name}">${icon}</shadcn-attachment-action>`).join('')}</shadcn-attachment-actions>` : ''}
    ${trigger}
  </shadcn-attachment>`;

const within = (markup: string, width = 360) => `<div style="width: ${width}px">${markup}</div>`;

describe('shadcn-attachment', () => {
  test('lays the media, the words and the actions in a row, as wide as they are', async () => {
    const page = await mount(within(attachment()));
    const element = get(page, 'shadcn-attachment');
    const [media, content, actions] = ['media', 'content', 'actions'].map((name) => box(get(page, `shadcn-attachment-${name}`)));

    expect(media.right).toBeLessThan(content.left);
    expect(content.right).toBeLessThan(actions.left);
    expect(box(element).width).toBeLessThan(360);
    expect(box(element).width).toBeGreaterThanOrEqual(160);
    expect(media.width).toBe(40);
    expect(media.height).toBe(40);
  });

  test('sizes go from 2.5rem of media down to 1.75rem', async () => {
    const page = await mount(
      within(['default', 'sm', 'xs'].map((size) => attachment({ attributes: `size="${size}"`, actions: [] })).join('')),
    );
    expect([...page.querySelectorAll('shadcn-attachment-media')].map((each) => box(each).width)).toEqual([40, 32, 28]);
    const heights = [...page.querySelectorAll('shadcn-attachment')].map((each) => box(each).height);
    expect(heights[0]).toBeGreaterThan(heights[1]);
    expect(heights[1]).toBeGreaterThan(heights[2]);
  });

  test('vertical stacks the media over the words, with the actions on the picture', async () => {
    const page = await mount(
      within(attachment({ attributes: 'orientation="vertical"', media: image, mediaAttributes: 'variant="image"' })),
    );
    const element = box(get(page, 'shadcn-attachment'));
    const media = box(get(page, 'shadcn-attachment-media'));
    const actions = box(get(page, 'shadcn-attachment-actions'));

    expect(element.width).toBe(120);
    expect(media.width).toBeCloseTo(102, 0);
    expect(media.height).toBeCloseTo(media.width, 0);
    expect(box(get(page, 'img')).width).toBeCloseTo(media.width, 0);
    expect(media.bottom).toBeLessThanOrEqual(box(get(page, 'shadcn-attachment-content')).top);
    expect(actions.top - element.top).toBeCloseTo(13, 0);
    expect(element.right - actions.right).toBeCloseTo(13, 0);
    expect(isHittable(part(get(page, 'shadcn-attachment-action'), 'button'))).toBe(true);
  });

  test('a vertical one with only media is 6rem wide', async () => {
    const page = await mount(
      within(attachment({ attributes: 'orientation="vertical"', title: '', actions: [], media: image })),
    );
    expect(box(get(page, 'shadcn-attachment')).width).toBe(96);
  });

  test('the states mark the card, and uploading and processing shimmer', async () => {
    const page = await mount(within(attachment()));
    const element = get<Attachment>(page, 'shadcn-attachment');
    const title = () => part(get(page, 'shadcn-attachment-title'), 'title');
    expect(element.state).toBe('done');
    expect(style(element).borderTopStyle).toBe('solid');
    const solid = style(element).borderTopColor;

    element.state = 'idle';
    await settle();
    expect(style(element).borderTopStyle).toBe('dashed');

    for (const state of ['uploading', 'processing'] as const) {
      element.state = state;
      await settle();
      expect(getComputedStyle(title()).animationName).toBe('shadcn-shimmer');
    }

    element.state = 'error';
    await settle();
    expect(getComputedStyle(title()).animationName).toBe('none');
    expect(style(element).borderTopColor).not.toBe(solid);
    const media = part(get(page, 'shadcn-attachment-media'), 'media');
    expect(getComputedStyle(media).color).not.toBe(style(element).color);
  });

  test('a picture that is still uploading is faded', async () => {
    const page = await mount(within(attachment({ media: image, mediaAttributes: 'variant="image"', attributes: 'state="uploading"' })));
    const media = () => getComputedStyle(part(get(page, 'shadcn-attachment-media'), 'media')).opacity;
    expect(media()).toBe('0.6');
    get(page, 'shadcn-attachment').setAttribute('state', 'done');
    await settle();
    expect(media()).toBe('1');
  });

  test('long names are cut short with an ellipsis, not wrapped', async () => {
    const page = await mount(within(attachment({ title: 'a-very-long-file-name-'.repeat(6) + '.pdf' }), 240));
    const title = part(get(page, 'shadcn-attachment-title'), 'title');

    expect(box(get(page, 'shadcn-attachment')).width).toBeLessThanOrEqual(240);
    expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    expect(box(title).height).toBeLessThan(24);
    expect(getComputedStyle(title).textOverflow).toBe('ellipsis');
  });

  test('the actions are small ghost buttons with their own names', async () => {
    let removed = 0;
    const page = await mount(within(attachment({ actions: ['Retry upload', 'Remove report.pdf'] })));
    const [retry, remove] = page.querySelectorAll('shadcn-attachment-action');
    remove.addEventListener('click', () => (removed += 1));

    expect(await accessibleNames(page, 'button')).toEqual(['Retry upload', 'Remove report.pdf']);
    expect(box(retry).width).toBe(24);
    expect(box(retry).height).toBe(24);
    await press('{Tab}{Tab}');
    expect(deepActiveElement()).toBe(part(remove, 'button'));
    await press('{Enter}');
    await click(remove);
    expect(removed).toBe(2);
  });
});

describe('shadcn-attachment-trigger', () => {
  const trigger = '<shadcn-attachment-trigger aria-label="Preview report.pdf"></shadcn-attachment-trigger>';

  test('covers the card, under the actions', async () => {
    const pressed: string[] = [];
    const page = await mount(within(attachment({ trigger })));
    const element = get(page, 'shadcn-attachment');
    const over = get(page, 'shadcn-attachment-trigger');
    over.addEventListener('click', () => pressed.push('trigger'));
    get(page, 'shadcn-attachment-action').addEventListener('click', () => pressed.push('action'));

    const title = box(get(page, 'shadcn-attachment-title'));
    const words = elementAt(title.x + 4, title.y + 4) as HTMLElement;
    expect(words).toBe(part(over, 'trigger'));
    words.click();
    await click(get(page, 'shadcn-attachment-action'));

    expect(pressed).toEqual(['trigger', 'action']);
    expect(box(over).width).toBeCloseTo(box(element).width - 2, 0);
    expect(box(over).height).toBeCloseTo(box(element).height - 2, 0);
  });

  test('is a button of its own beside the actions, not around them', async () => {
    const page = await mount(within(attachment({ trigger })));

    expect(await accessibleNames(page, 'button')).toEqual(['Remove report.pdf', 'Preview report.pdf']);
    expect(await axeViolations(page)).toEqual([]);
    await press('{Tab}{Tab}');
    expect(deepActiveElement()).toBe(part(get(page, 'shadcn-attachment-trigger'), 'trigger'));
  });

  test('href makes it a link', async () => {
    const page = await mount(
      within(
        attachment({
          trigger: '<shadcn-attachment-trigger href="#file" target="_blank" rel="noreferrer" aria-label="Open report.pdf"></shadcn-attachment-trigger>',
        }),
      ),
    );
    const link = part<HTMLAnchorElement>(get(page, 'shadcn-attachment-trigger'), 'trigger');

    expect(link.localName).toBe('a');
    expect(link.target).toBe('_blank');
    expect(await accessibleNames(page, 'link')).toEqual(['Open report.pdf']);
  });

  test('opens a dialog from inside its trigger element, and takes focus back', async () => {
    const page = await mount(
      within(`<shadcn-dialog>
        ${attachment({ trigger: `<shadcn-dialog-trigger>${trigger}</shadcn-dialog-trigger>` })}
        <shadcn-dialog-content><shadcn-dialog-title>report.pdf</shadcn-dialog-title></shadcn-dialog-content>
      </shadcn-dialog>`),
    );
    const element = get(page, 'shadcn-attachment');
    const over = get(page, 'shadcn-attachment-trigger');
    const content = get(page, 'shadcn-attachment-content');

    // The wrapper takes no room of its own in the row.
    expect(box(over).width).toBeCloseTo(box(element).width - 2, 0);
    expect(box(get(page, 'shadcn-attachment-actions')).right).toBeCloseTo(box(element).right - 9, 0);
    expect(box(content).right).toBeCloseTo(box(get(page, 'shadcn-attachment-actions')).left - 8, 0);
    const [, preview] = (await accessibleNodes(element)).filter((node) => node.role === 'button');
    expect(preview.name).toBe('Preview report.pdf');
    // Read from the control: not every engine's tree reports a closed state.
    expect(part(over, 'trigger').getAttribute('aria-expanded')).toBe('false');

    const at = box(content);
    const target = elementAt(at.x + 4, at.y + 4) as HTMLElement;
    target.focus();
    await press('{Enter}');
    expect(get<HTMLElement & { open: boolean }>(page, 'shadcn-dialog').open).toBe(true);
    await press('{Escape}');
    await expect.poll(() => deepActiveElement()).toBe(part(over, 'trigger'));
  });

  test('shows a ring around the card when the keyboard reaches it', async () => {
    const page = await mount(within(attachment({ actions: [], trigger })));
    const button = part(get(page, 'shadcn-attachment-trigger'), 'trigger');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(button);
    expect(getComputedStyle(button).outlineStyle).toBe('solid');
    expect(parseFloat(getComputedStyle(button).outlineWidth)).toBeGreaterThanOrEqual(2);
  });
});

describe('shadcn-attachment-group', () => {
  const group = (attributes = '', count = 6, actions: string[] = []) =>
    `<shadcn-attachment-group ${attributes}>${Array.from({ length: count }, (_, index) =>
      attachment({ title: `file-${index + 1}.pdf`, actions: actions.map((name) => `${name} ${index + 1}`) }),
    ).join('')}</shadcn-attachment-group>`;

  test('scrolls a row that does not fit, without shrinking its cards', async () => {
    const page = await mount(within(group(), 300));
    const row = scroller(page);
    const cards = [...page.querySelectorAll('shadcn-attachment')].map(box);

    expect(box(get(page, 'shadcn-attachment-group')).width).toBe(300);
    expect(row.scrollWidth).toBeGreaterThan(300);
    expect(new Set(cards.map((each) => each.top)).size).toBe(1);
    expect(cards[1].left - cards[0].right).toBeCloseTo(12, 0);
    expect(cards[0].width).toBeGreaterThanOrEqual(160);
  });

  test('a row of things that cannot take focus is a stop the arrow keys scroll', async () => {
    const page = await mount(within(group('aria-label="Files"'), 300));
    const row = scroller(page);
    await expect.poll(() => row.tabIndex).toBe(0);
    expect(await accessibleNames(page, 'group')).toContain('Files');

    await press('{Tab}');
    expect(deepActiveElement()).toBe(row);
    await press('{ArrowRight}');
    await expect.poll(() => row.scrollLeft).toBeGreaterThan(0);
  });

  test('a row with buttons, or one that fits, is not a stop of its own', async () => {
    const withActions = await mount(within(group('', 6, ['Remove']), 300));
    await settle();
    expect(scroller(withActions).hasAttribute('tabindex')).toBe(false);

    const fits = await mount(within(group('', 1), 300));
    await settle();
    expect(scroller(fits).hasAttribute('tabindex')).toBe(false);
  });

  test('right to left it starts at the right', async () => {
    const page = await mount(`<div dir="rtl" style="width: 300px">${group()}</div>`);
    const first = box(get(page, 'shadcn-attachment'));
    expect(first.right).toBeCloseTo(box(page.firstElementChild!).right, 0);
    expect(first.left).toBeGreaterThan(box(page.firstElementChild!).left);
  });
});

describe('attachments', () => {
  test('have nothing for axe to report in any state', async () => {
    const page = await mount(
      within(
        ['idle', 'uploading', 'processing', 'error', 'done']
          .map((state) => attachment({ attributes: `state="${state}"`, actions: [`Remove ${state}`] }))
          .join(''),
      ),
    );
    expect(await axeViolations(page)).toEqual([]);
  });
});
