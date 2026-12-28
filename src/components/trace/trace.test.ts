import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../dialog/index.js';
import './index.js';
import type { Trace, TraceCollapsible, TraceCollapsibleOpenChangeDetail, TraceLine } from './index.js';

const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9" /></svg>';

const line = (title: string, { status = '', description = '', trailing = false } = {}) => `
  <shadcn-trace-line ${status ? `status="${status}"` : ''}>
    <shadcn-trace-icon>${icon}</shadcn-trace-icon>
    <shadcn-trace-title>${title}</shadcn-trace-title>
    ${description ? `<shadcn-trace-description>${description}</shadcn-trace-description>` : ''}
    ${trailing ? `<shadcn-trace-icon>${icon}</shadcn-trace-icon>` : ''}
  </shadcn-trace-line>`;

const collapsible = (title: string, body: string, { attributes = '', status = '' } = {}) => `
  <shadcn-trace-collapsible ${attributes}>
    <shadcn-trace-collapsible-trigger>${line(title, { status })}</shadcn-trace-collapsible-trigger>
    <shadcn-trace-collapsible-content>${body}</shadcn-trace-collapsible-content>
  </shadcn-trace-collapsible>`;

const trace = (body: string, attributes = '') =>
  `<div style="width: 320px"><shadcn-trace ${attributes}>${body}</shadcn-trace></div>`;

const box = (element: Element) => element.getBoundingClientRect();
const css = (element: Element, property: string) => getComputedStyle(element).getPropertyValue(property);
const lines = (page: ParentNode) => [...page.querySelectorAll<TraceLine>('shadcn-trace-line')];
const titleOf = (of: Element) => part(get(of, 'shadcn-trace-title'), 'title');
const button = (page: ParentNode, index = 0) =>
  part<HTMLButtonElement>(page.querySelectorAll('shadcn-trace-collapsible-trigger')[index], 'collapsible-trigger');
const root = (page: ParentNode) => get<TraceCollapsible>(page, 'shadcn-trace-collapsible');
const contentBox = (page: ParentNode, index = 0) =>
  part(page.querySelectorAll('shadcn-trace-collapsible-content')[index], 'content');
/** Waits for the panel to finish opening or closing. */
const finished = async (page: ParentNode) => {
  await settle();
  const panel = part(get(page, 'shadcn-trace-collapsible-content'), 'panel');
  await Promise.allSettled(panel.getAnimations().map((animation) => animation.finished));
  await settle();
};

describe('a line', () => {
  test('lays an icon, a title, a description and an end icon in a row', async () => {
    const page = await mount(trace(line('Ran pnpm test', { description: '14s', trailing: true })));
    const [first, last] = [...page.querySelectorAll('shadcn-trace-icon')];
    const title = get(page, 'shadcn-trace-title');
    const description = get(page, 'shadcn-trace-description');

    expect(box(first).width).toBe(16);
    expect(box(get(first, 'svg')).width).toBe(16);
    expect(box(title).left).toBe(box(first).right + 8);
    expect(box(description).left).toBeCloseTo(box(title).right + 8, 0);
    // The end icon sits closer, as upstream's does.
    expect(box(get(last, 'svg')).left).toBeCloseTo(box(description).right + 4, 0);
    expect(css(lines(page)[0], 'font-size')).toBe('14px');
    expect(box(lines(page)[0]).height).toBe(20);
  });

  test('cuts a long title off and keeps the description whole', async () => {
    const page = await mount(
      trace(line('Edited components/settings/notification-preferences-form.tsx', { description: '+48 −12' })),
    );
    const title = titleOf(page);
    const description = get(page, 'shadcn-trace-description');

    expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    expect(css(title, 'text-overflow')).toBe('ellipsis');
    expect(description.scrollWidth).toBe(description.clientWidth);
    expect(box(description).right).toBeLessThanOrEqual(box(lines(page)[0]).right + 0.5);
    expect(box(lines(page)[0]).width).toBeLessThanOrEqual(320);
  });

  test('shimmers its title only while it is running', async () => {
    const page = await mount(trace(line('Running pnpm build', { status: 'running' })));
    const [row] = lines(page);
    const name = () => css(titleOf(row), 'animation-name');

    expect(name()).toBe('shadcn-shimmer');
    row.status = undefined;
    await settle();
    expect(name()).toBe('none');
    row.setAttribute('status', 'running');
    await settle();
    expect(name()).toBe('shadcn-shimmer');
  });

  test('shimmers a title that arrives after the line is running', async () => {
    const page = await mount(trace('<shadcn-trace-line status="running"></shadcn-trace-line>'));
    lines(page)[0].innerHTML = '<shadcn-trace-title>Running pnpm build</shadcn-trace-title>';
    await settle();

    expect(css(titleOf(page), 'animation-name')).toBe('shadcn-shimmer');
  });

  test('colours a failed line and fades the icon of a pending one, not its words', async () => {
    const page = await mount(
      trace(
        line('Ran pnpm install') +
          line('Failed to run pnpm lint', { status: 'error' }) +
          line('Run pnpm test', { status: 'pending' }),
      ),
    );
    const [done, failed, pending] = lines(page);

    expect(css(failed, 'color')).not.toBe(css(done, 'color'));
    expect(css(pending, 'color')).toBe(css(done, 'color'));
    expect(css(get(pending, 'shadcn-trace-icon'), 'opacity')).toBe('0.5');
    expect(css(get(done, 'shadcn-trace-icon'), 'opacity')).toBe('1');
  });
});

describe('the list', () => {
  const mixed = () =>
    line('Searched for useChat') +
    collapsible('Ran node --version', 'v24.18.0') +
    `<a href="#docs">${line('Read docs.ts', { trailing: true })}</a>`;

  test('is a list with one item for each child, and links stay links', async () => {
    const page = await mount(trace(mixed(), 'aria-label="Steps"'));
    const nodes = await accessibleNodes(page);

    expect(await accessibleNames(page, 'list')).toEqual(['Steps']);
    expect(nodes.filter((node) => node.role === 'listitem')).toHaveLength(3);
    expect(await accessibleNames(page, 'link')).toEqual(['Read docs.ts']);
    expect(nodes.filter((node) => node.role === 'img' || node.role === 'image')).toEqual([]);
    expect(get(page, 'a').getAttributeNames()).toEqual(['href']);
  });

  test('a link around a line is not underlined, even by the page', async () => {
    const page = await mount(`<style>a { text-decoration: underline }</style>${trace(mixed())}`);

    expect(css(get(page, 'a'), 'text-decoration-line')).toBe('none');
  });

  test('takes lines while it streams without moving what is there', async () => {
    const page = await mount(trace(mixed()));
    const list = get<Trace>(page, 'shadcn-trace');
    const items = [...list.shadowRoot!.querySelectorAll('[role="listitem"]')];
    const before = lines(page).map((each) => box(each).top);

    list.insertAdjacentHTML('beforeend', line('Thinking', { status: 'running' }) + collapsible('Edited a file', 'x'));
    await settle();

    expect(lines(page).slice(0, 3).map((each) => box(each).top)).toEqual(before);
    expect([...list.shadowRoot!.querySelectorAll('[role="listitem"]')].slice(0, 3)).toEqual(items);
    const moving = lines(page)
      .slice(0, 3)
      .flatMap((each) => each.getAnimations({ subtree: true }))
      .filter((animation) => animation.playState === 'running');
    expect(moving).toEqual([]);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'listitem')).toHaveLength(5);
    expect(box(lines(page)[3]).top).toBeGreaterThan(before[2]);
  });

  test('keeps the order of the page when a line goes in between, or leaves', async () => {
    const page = await mount(trace(line('one') + line('three')));
    const list = get(page, 'shadcn-trace');
    lines(page)[0].insertAdjacentHTML('afterend', line('two'));
    await settle();

    const tops = lines(page).map((each) => box(each).top);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops).size).toBe(3);

    lines(page)[0].remove();
    await settle();
    expect(list.shadowRoot!.querySelectorAll('[role="listitem"]')).toHaveLength(2);
  });

  test('leaves no gap and no item for a hidden line', async () => {
    const page = await mount(trace(line('one') + line('two') + line('three')));
    const [first, second, third] = lines(page);
    second.hidden = true;
    await settle();

    expect(box(third).top).toBe(box(first).bottom + 8);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'listitem')).toHaveLength(2);
  });

  test('shows text put straight into it', async () => {
    const page = await mount(trace('Nothing yet'));
    const list = get(page, 'shadcn-trace');

    expect(box(list).height).toBeGreaterThan(0);
  });
});

describe('a line that opens', () => {
  const tool = (attributes = '') => trace(collapsible('Ran node --version', 'v24.18.0', { attributes }));

  test('is a button named by its line, closed at first', async () => {
    const page = await mount(tool());
    const nodes = await accessibleNodes(page);
    const [trigger] = nodes.filter((node) => node.role === 'button');

    expect(trigger.name).toBe('Ran node --version');
    expect(button(page).getAttribute('aria-expanded')).toBe('false');
    expect(contentBox(page).checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })).toBe(false);
    expect(nodes.some((node) => node.name === 'v24.18.0')).toBe(false);
  });

  test('opens and closes by click and by keyboard, and says so first', async () => {
    const page = await mount(tool());
    const changes: TraceCollapsibleOpenChangeDetail[] = [];
    root(page).addEventListener('trace-collapsible-open-change', (event) => {
      expect(root(page).open).not.toBe((event as CustomEvent<TraceCollapsibleOpenChangeDetail>).detail.open);
      changes.push((event as CustomEvent<TraceCollapsibleOpenChangeDetail>).detail);
    });

    await click(get(page, 'shadcn-trace-title'));
    await finished(page);
    expect(root(page).open).toBe(true);
    expect(button(page).getAttribute('aria-expanded')).toBe('true');
    expect(box(contentBox(page)).height).toBeGreaterThan(20);

    button(page).focus();
    await press('{Enter}');
    await finished(page);
    expect(root(page).open).toBe(false);
    await press(' ');
    await finished(page);
    expect(root(page).open).toBe(true);
    expect(changes.map((change) => change.open)).toEqual([true, false, true]);
    expect(changes[0].reason).toBe('trigger-press');
  });

  test('stays as it is when the event is refused, and a script fires nothing', async () => {
    const page = await mount(tool());
    const refuse = vi.fn((event: Event) => event.preventDefault());
    root(page).addEventListener('trace-collapsible-open-change', refuse);

    await click(button(page));
    expect(root(page).open).toBe(false);
    expect(refuse).toHaveBeenCalledTimes(1);

    root(page).open = true;
    await finished(page);
    expect(refuse).toHaveBeenCalledTimes(1);
    expect(button(page).getAttribute('aria-expanded')).toBe('true');
  });

  test('starts open with `open`, without animating', async () => {
    const page = await mount(tool('open'));

    expect(box(contentBox(page)).height).toBeGreaterThan(20);
    expect(part(get(page, 'shadcn-trace-collapsible-content'), 'panel').getAnimations()).toEqual([]);
  });

  test('does nothing when disabled', async () => {
    const page = await mount(tool('disabled'));
    expect(button(page).disabled).toBe(true);
  });

  test('takes what streams into it and grows', async () => {
    const page = await mount(tool('open'));
    const content = get(page, 'shadcn-trace-collapsible-content');
    const before = box(contentBox(page)).height;

    content.insertAdjacentHTML('beforeend', '<div>one more line</div>');
    await settle();

    expect(box(contentBox(page)).height).toBeGreaterThan(before);
  });

  test('gives focus back to its button when it closes around it', async () => {
    const page = await mount(trace(collapsible('Sources', '<a href="#x">pnpm.io</a>', { attributes: 'open' })));
    get(page, 'a').focus();
    root(page).open = false;
    await finished(page);

    expect(hasFocusWithin(get(page, 'shadcn-trace-collapsible-trigger'))).toBe(true);
  });

  test('has a chevron that turns, and a failed line colours it', async () => {
    const page = await mount(trace(collapsible('Failed to run pnpm dev', 'x', { status: 'error' })));
    const chevron = part(get(page, 'shadcn-trace-collapsible-trigger'), 'icon');

    expect(css(chevron, 'color')).toBe(css(lines(page)[0], 'color'));
    expect(css(chevron, 'transform')).toBe('none');
    root(page).open = true;
    await finished(page);
    await Promise.allSettled(chevron.getAnimations().map((animation) => animation.finished));
    expect(css(chevron, 'transform')).toBe('matrix(0, 1, -1, 0, 0, 0)');
  });

  test('has a rail under the icon', async () => {
    const page = await mount(tool('open'));
    const content = contentBox(page);
    const rail = getComputedStyle(content, '::before');
    const iconBox = box(get(page, 'shadcn-trace-icon'));

    expect(rail.borderLeftWidth).toBe('1px');
    const at = box(content).left + parseFloat(rail.left);
    expect(at).toBeGreaterThanOrEqual(iconBox.left + 6);
    expect(at).toBeLessThanOrEqual(iconBox.left + 8);
  });

  test('nests, and each line keeps its own state', async () => {
    const page = await mount(
      trace(collapsible('Looking into it', `<shadcn-trace>${collapsible('Searched', 'found')}</shadcn-trace>`)),
    );
    const [outer, inner] = [...page.querySelectorAll<TraceCollapsible>('shadcn-trace-collapsible')];

    await click(button(page, 0));
    await finished(page);
    expect([outer.open, inner.open]).toEqual([true, false]);
    await click(button(page, 1));
    expect([outer.open, inner.open]).toEqual([true, true]);
    await click(button(page, 0));
    await finished(page);
    await click(button(page, 0));
    await finished(page);
    expect([outer.open, inner.open]).toEqual([true, true]);
  });
});

describe('a line in a link or a trigger', () => {
  test('brightens under the pointer, and a plain line does not', async () => {
    const page = await mount(trace(`${line('plain')}<a href="#x">${line('linked')}</a>`));
    const [plain, linked] = lines(page);
    const resting = css(plain, 'color');

    await userEvent.hover(plain);
    await settle();
    expect(css(plain, 'color')).toBe(resting);
    await userEvent.hover(linked);
    await expect.poll(() => css(linked, 'color')).not.toBe(resting);
  });

  test('stays red under the pointer when it failed', async () => {
    const page = await mount(
      trace(
        `<a href="#x">${line('Failed to run pnpm lint', { status: 'error' })}</a>` +
          collapsible('Failed to run pnpm test', 'x', { status: 'error' }),
      ),
    );
    const [linked, opening] = lines(page);
    const red = css(linked, 'color');

    for (const each of [linked, opening]) {
      await userEvent.hover(each);
      await settle();
      await Promise.allSettled(each.getAnimations().map((animation) => animation.finished));
      expect(css(each, 'color')).toBe(red);
    }
    expect(css(part(get(page, 'shadcn-trace-collapsible-trigger'), 'icon'), 'color')).toBe(red);
  });

  test('is reached by Tab with a ring', async () => {
    const page = await mount(trace(`<a href="#x">${line('Read docs.ts')}</a>`));
    await press('{Tab}');
    // WebKit leaves links out of the Tab order unless the user asks for them.
    if (deepActiveElement() !== get(page, 'a')) get(page, 'a').focus({ focusVisible: true } as FocusOptions);

    expect(css(get(page, 'a'), 'outline-style')).toBe('solid');
  });

  test('opens a dialog, which gives focus back', async () => {
    const page = await mount(
      trace(`
        <shadcn-dialog>
          <shadcn-dialog-trigger>${line('Searched the web', { trailing: true })}</shadcn-dialog-trigger>
          <shadcn-dialog-content>
            <shadcn-dialog-title>Results</shadcn-dialog-title>
          </shadcn-dialog-content>
        </shadcn-dialog>`),
    );
    const trigger = get(page, 'shadcn-dialog-trigger');
    expect(await accessibleNames(page, 'button')).toEqual(['Searched the web']);

    trigger.focus();
    await press('{Enter}');
    await expect.poll(() => get<HTMLElement & { open: boolean }>(page, 'shadcn-dialog').open).toBe(true);
    await press('{Escape}');
    await expect.poll(() => hasFocusWithin(trigger)).toBe(true);
  });
});

test('reads right to left', async () => {
  const page = await mount(
    `<div dir="rtl">${trace(collapsible('פתח', 'תוכן', { attributes: 'open' }))}</div>`,
  );
  const iconBox = box(get(page, 'shadcn-trace-icon'));
  const content = contentBox(page);
  const rail = getComputedStyle(content, '::before');
  const chevron = part(get(page, 'shadcn-trace-collapsible-trigger'), 'icon');

  expect(box(get(page, 'shadcn-trace-title')).right).toBeLessThan(iconBox.left);
  expect(box(chevron).right).toBeLessThan(box(get(page, 'shadcn-trace-title')).left);
  expect(rail.borderRightWidth).toBe('1px');
  const at = box(content).right - parseFloat(rail.right);
  expect(at).toBeGreaterThanOrEqual(iconBox.right - 8);
  expect(at).toBeLessThanOrEqual(iconBox.right - 6);
  expect(css(get(chevron, 'svg'), 'transform')).toBe('matrix(-1, 0, 0, 1, 0, 0)');
});

test('has no accessibility violations', async () => {
  const page = await mount(
    trace(
      line('Ran pnpm install', { description: '14s' }) +
        line('Failed to run pnpm lint', { status: 'error' }) +
        line('Running pnpm build', { status: 'running' }) +
        line('Run pnpm test', { status: 'pending' }) +
        `<a href="#x">${line('Read docs.ts', { trailing: true })}</a>` +
        collapsible('Ran node --version', 'v24.18.0', { attributes: 'open' }) +
        collapsible('Thought', 'Some thinking'),
      'aria-label="Steps"',
    ),
  );

  expect(await axeViolations(page)).toEqual([]);
});
