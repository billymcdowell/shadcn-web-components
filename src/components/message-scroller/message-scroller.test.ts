import { afterEach, describe, expect, test, vi } from 'vitest';
import './message-scroller.js';
import {
  accessibleNames,
  axeViolations,
  cleanup,
  click,
  deepActiveElement,
  frame,
  get,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import type { MessageScrollerProvider, MessageScrollerViewport } from './message-scroller.js';

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface RowSpec {
  id?: string;
  height?: number;
  anchor?: boolean;
}

const row = ({ id, height = 100, anchor = false }: RowSpec) =>
  `<shadcn-message-scroller-item${id ? ` message-id="${id}"` : ''}${anchor ? ' scroll-anchor' : ''}>
    <div style="height: ${height}px">${id ?? 'marker'}</div>
  </shadcn-message-scroller-item>`;

/** `count` rows, `m0` upwards; every `turn`th starts a turn. */
const rows = (count: number, { from = 0, height = 100, turn = 2 } = {}) =>
  Array.from({ length: count }, (_, index) =>
    row({ id: `m${from + index}`, height, anchor: (from + index) % turn === 0 }),
  ).join('');

const scrollerMarkup = (content: string, attributes = '', viewport = '') => `
  <shadcn-message-scroller-provider ${attributes}>
    <div class="box" style="height: 400px; width: 320px">
      <shadcn-message-scroller>
        <shadcn-message-scroller-viewport ${viewport}>
          <shadcn-message-scroller-content>${content}</shadcn-message-scroller-content>
        </shadcn-message-scroller-viewport>
        <shadcn-message-scroller-button direction="start"></shadcn-message-scroller-button>
        <shadcn-message-scroller-button></shadcn-message-scroller-button>
      </shadcn-message-scroller>
    </div>
  </shadcn-message-scroller-provider>`;

async function chat(content: string, attributes = '', viewport = '') {
  const page = await mount(scrollerMarkup(content, attributes, viewport));
  await settle();
  const provider = get<MessageScrollerProvider>(page, 'shadcn-message-scroller-provider');
  const view = get<MessageScrollerViewport>(page, 'shadcn-message-scroller-viewport');
  const scroller = part(view, 'viewport');
  const list = get(page, 'shadcn-message-scroller-content');
  const item = (id: string) => get(page, `[message-id="${id}"]`);
  return {
    page,
    provider,
    view,
    scroller,
    list,
    item,
    box: get(page, '.box'),
    frame: get(page, 'shadcn-message-scroller'),
    start: get(page, 'shadcn-message-scroller-button[direction="start"]'),
    end: get(page, 'shadcn-message-scroller-button:not([direction="start"])'),
    /** From the top of the view to the top of a message. */
    top: (id: string) => Math.round(item(id).getBoundingClientRect().top - scroller.getBoundingClientRect().top),
    /** How far there still is to scroll. */
    below: () => Math.round(scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight),
    async append(markup: string) {
      list.insertAdjacentHTML('beforeend', markup);
      await settle();
    },
    async prepend(markup: string) {
      list.insertAdjacentHTML('afterbegin', markup);
      await settle();
    },
    /** As a reader who drags the scroll bar does. */
    async scrollTo(top: number) {
      scroller.scrollTop = top;
      await settle();
    },
  };
}

type Chat = Awaited<ReturnType<typeof chat>>;

const grow = async (chat: Chat, id: string, height: number) => {
  get(chat.item(id), 'div').style.height = `${height}px`;
  await settle();
};

const touch = (target: Element, type: string, clientY: number) =>
  target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, composed: true }), { touches: [{ clientY }] }));

describe('anchoring turns', () => {
  test('a new turn is put near the top, with a peek of what came before', async () => {
    const view = await chat(rows(8));
    await view.append(row({ id: 'question', anchor: true, height: 60 }));
    expect(view.top('question')).toBe(64);

    await view.append(row({ id: 'reply', height: 40 }));
    expect(view.top('question')).toBe(64);
    await grow(view, 'reply', 900);
    expect(view.top('question')).toBe(64);
    expect(view.provider.scrollable).toEqual({ start: true, end: true });
  });

  test('a row that starts no turn does not move the page', async () => {
    const view = await chat(rows(8));
    const before = view.scroller.scrollTop;
    await view.append(row({ id: 'typing' }));
    expect(view.scroller.scrollTop).toBe(before);
    expect(view.provider.scrollable.end).toBe(true);
  });

  test('with auto-scroll the reply is followed once it has filled the view', async () => {
    const view = await chat(rows(8), 'auto-scroll');
    await view.append(row({ id: 'question', anchor: true, height: 60 }) + row({ id: 'reply', height: 40 }));
    expect(view.top('question')).toBe(64);
    await grow(view, 'reply', 150);
    expect(view.top('question')).toBe(64);
    await grow(view, 'reply', 900);
    expect(view.below()).toBe(0);
    expect(view.top('question')).toBeLessThan(0);
  });

  test('several turns that arrive at once are followed to the end', async () => {
    const view = await chat(rows(8), 'auto-scroll');
    await view.append(rows(6, { from: 8 }));
    expect(view.below()).toBe(0);
  });

  test('a row without a message can start a turn, as in a group chat', async () => {
    const view = await chat(rows(8));
    await view.append('<shadcn-message-scroller-item scroll-anchor id="joined"><div style="height: 20px">Ana joined</div></shadcn-message-scroller-item>');
    const marker = get(view.page, '#joined');
    expect(Math.round(marker.getBoundingClientRect().top - view.scroller.getBoundingClientRect().top)).toBe(64);
  });

  test('the peek and the margin set where a turn lands', async () => {
    const view = await chat(rows(8), 'scroll-previous-item-peek="10" scroll-margin="20"');
    await view.append(row({ id: 'question', anchor: true }));
    expect(view.top('question')).toBe(30);
    view.provider.scrollPreviousItemPeek = 100;
    await settle();
    expect(view.top('question')).toBe(120);
  });
});

describe('following the live edge', () => {
  const following = async () => {
    const view = await chat(rows(8), 'auto-scroll');
    expect(view.below()).toBe(0);
    return view;
  };

  /** The next reply comes into view, or does not. */
  const follows = async (view: Chat) => {
    const before = view.scroller.scrollTop;
    await view.append(row({ id: `next${view.list.children.length}` }));
    return view.below() === 0 && view.scroller.scrollTop > before;
  };

  test('new rows and growing ones are followed while at the end', async () => {
    const view = await following();
    expect(await follows(view)).toBe(true);
    await grow(view, 'm7', 300);
    expect(view.below()).toBe(0);
  });

  test('without auto-scroll the end is not followed', async () => {
    const view = await chat(rows(8));
    expect(view.below()).toBe(0);
    expect(await follows(view)).toBe(false);
  });

  test('the wheel stops it, and coming back resumes it', async () => {
    const view = await following();
    await userEvent.wheel(view.scroller, { delta: { y: -150 } });
    await expect.poll(() => view.below()).toBeGreaterThan(50);
    await settle();
    expect(await follows(view)).toBe(false);

    await userEvent.wheel(view.scroller, { delta: { y: 2000 } });
    await expect.poll(() => view.below()).toBe(0);
    await settle();
    expect(await follows(view)).toBe(true);
  });

  test('keys stop it and resume it', async () => {
    const view = await following();
    view.scroller.focus();
    await press('{PageUp}');
    await expect.poll(() => view.below()).toBeGreaterThan(100);
    await wait(300);
    expect(await follows(view)).toBe(false);

    await press('{End}');
    await expect.poll(() => view.below()).toBe(0);
    await wait(300);
    await settle();
    expect(await follows(view)).toBe(true);
  });

  // Safari's rounding looks like that, and a write stops what it animates for a key.
  test('does not touch the scroll position for one pixel', async () => {
    const view = await following();
    await view.scrollTo(200);
    const write = vi.spyOn(view.scroller, 'scrollTo');
    await grow(view, 'm0', 101);
    await view.scrollTo(190);
    expect(write).not.toHaveBeenCalled();
    await grow(view, 'm0', 130);
    expect(write).toHaveBeenCalled();
  });

  test('a touch drag stops it, however small, and resumes at the end', async () => {
    const view = await following();
    touch(view.scroller, 'touchstart', 100);
    touch(view.scroller, 'touchmove', 104);
    // Less than the edge threshold, so only the gesture says so.
    await view.scrollTo(view.scroller.scrollTop - 4);
    expect(await follows(view)).toBe(false);

    await view.scrollTo(view.scroller.scrollHeight);
    expect(await follows(view)).toBe(true);
  });

  test('a scroll that no gesture announced, as from the scroll bar, stops it', async () => {
    const view = await following();
    await view.scrollTo(view.scroller.scrollTop - 200);
    expect(await follows(view)).toBe(false);
  });

  test('pressing on the scroll bar stops it before anything has moved', async () => {
    const view = await following();
    const box = view.scroller.getBoundingClientRect();
    const press = (x: number) =>
      view.scroller.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, bubbles: true, composed: true }));
    press(box.left + 10);
    expect(await follows(view)).toBe(true);

    press(box.left + view.scroller.clientWidth + 1);
    expect(await follows(view)).toBe(false);
    window.dispatchEvent(new PointerEvent('pointerup'));
  });

  test('a smooth scroll ends at the end, with what arrives on the way', async () => {
    const view = await following();
    await view.scrollTo(0);
    view.provider.scrollToEnd({ behavior: 'smooth' });
    view.list.insertAdjacentHTML('beforeend', row({ id: 'on-the-way', height: 200 }));
    await expect.poll(() => view.below(), { timeout: 3000 }).toBe(0);
    await wait(300);
    expect(view.below()).toBe(0);
    expect(await follows(view)).toBe(true);
  });

  test('the reader can stop a smooth scroll', async () => {
    const view = await following();
    view.provider.scrollToStart({ behavior: 'smooth' });
    view.scroller.dispatchEvent(new WheelEvent('wheel', { deltaY: -10, bubbles: true }));
    const stopped = view.scroller.scrollTop;
    await wait(500);
    expect(view.scroller.scrollTop).toBe(stopped);
    expect(stopped).toBeGreaterThan(0);
  });

  test('selecting text stops it until the selection is gone', async () => {
    const view = await following();
    document.getSelection()!.selectAllChildren(get(view.item('m7'), 'div'));
    await settle();
    expect(await follows(view)).toBe(false);

    await view.scrollTo(view.scroller.scrollHeight);
    document.getSelection()!.removeAllRanges();
    await settle();
    expect(await follows(view)).toBe(true);
  });

  test('the button goes to the end and follows again', async () => {
    const view = await following();
    await view.scrollTo(0);
    await click(view.end);
    await expect.poll(() => view.below(), { timeout: 3000 }).toBe(0);
    await wait(300);
    expect(await follows(view)).toBe(true);
  });

  test('data-autoscrolling is set while the scroller moves itself', async () => {
    const view = await following();
    await wait(300);
    expect(view.frame.hasAttribute('data-autoscrolling')).toBe(false);
    view.list.insertAdjacentHTML('beforeend', row({ id: 'late' }));
    await expect.poll(() => view.frame.hasAttribute('data-autoscrolling'), { interval: 5 }).toBe(true);
    expect(view.view.hasAttribute('data-autoscrolling')).toBe(true);
    await expect.poll(() => view.frame.hasAttribute('data-autoscrolling')).toBe(false);
  });

  test('turning auto-scroll on at the end starts following', async () => {
    const view = await chat(rows(8));
    view.provider.autoScroll = true;
    await settle();
    expect(await follows(view)).toBe(true);
    view.provider.autoScroll = false;
    await settle();
    expect(await follows(view)).toBe(false);
  });
});

describe('opening a saved thread', () => {
  const thread = rows(8, { turn: 100 }) + row({ id: 'last', anchor: true }) + row({ id: 'reply', height: 600 });

  test('at the end, which is the default', async () => {
    const view = await chat(thread);
    expect(view.below()).toBe(0);
  });

  test('at the start', async () => {
    const view = await chat(thread, 'default-scroll-position="start"');
    expect(view.scroller.scrollTop).toBe(0);
    expect(view.provider.scrollable).toEqual({ start: false, end: true });
  });

  test('at the last turn', async () => {
    const view = await chat(thread, 'default-scroll-position="last-anchor"');
    expect(view.top('last')).toBe(64);
  });

  test('at once, though rows that were never drawn have no known height', async () => {
    const long = rows(40, { turn: 100 }) + row({ id: 'last', anchor: true, height: 40 }) + row({ id: 'reply', height: 700 });
    for (const position of ['end', 'last-anchor']) {
      const view = await chat(long, `default-scroll-position="${position}"`);
      if (position === 'end') expect(view.below()).toBe(0);
      else expect(view.top('last')).toBe(64);
      await cleanup();
    }
  });

  test('at the end when the last turn fits, or there is none', async () => {
    const fits = await chat(rows(8, { turn: 100 }) + row({ id: 'last', anchor: true }), 'default-scroll-position="last-anchor"');
    expect(fits.below()).toBe(0);
    await cleanup();
    const none = await chat(row({ id: 'a', height: 900 }), 'default-scroll-position="last-anchor"');
    expect(none.below()).toBe(0);
  });

  test('at a message', async () => {
    const page = await mount(scrollerMarkup(''));
    const provider = get<MessageScrollerProvider>(page, 'shadcn-message-scroller-provider');
    expect(provider.scrollToMessage('m3')).toBe(true);
    get(page, 'shadcn-message-scroller-content').innerHTML = rows(8);
    await settle();
    const scroller = part(get(page, 'shadcn-message-scroller-viewport'), 'viewport');
    const target = get(page, '[message-id="m3"]');
    expect(Math.round(target.getBoundingClientRect().top - scroller.getBoundingClientRect().top)).toBe(0);
  });

  test('nothing is shown before it is in place', async () => {
    const page = document.createElement('div');
    page.innerHTML = scrollerMarkup(rows(30));
    const seen: number[] = [];
    let watching = true;
    const watch = () => {
      const view = page.querySelector('shadcn-message-scroller-viewport')!;
      const scroller = view.shadowRoot?.querySelector<HTMLElement>('.viewport');
      if (scroller?.scrollHeight && getComputedStyle(scroller).visibility === 'visible') {
        seen.push(Math.round(scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight));
      }
      if (watching) requestAnimationFrame(watch);
    };
    document.body.append(page);
    requestAnimationFrame(watch);
    const view = page.querySelector<MessageScrollerViewport>('shadcn-message-scroller-viewport')!;
    await view.updateComplete;
    expect(view.hasAttribute('data-pending-scroll')).toBe(true);
    await settle();
    await frame();
    watching = false;
    expect(view.hasAttribute('data-pending-scroll')).toBe(false);
    expect(seen.length).toBeGreaterThan(0);
    expect(new Set(seen)).toEqual(new Set([0]));
    page.remove();
  });

  test('another thread put in its place opens as the first did', async () => {
    const view = await chat(rows(10));
    await view.scrollTo(100);
    view.list.innerHTML = rows(12, { from: 50 });
    await settle();
    expect(view.below()).toBe(0);
  });

  test('an empty transcript is not left hidden, and opens at the end when filled', async () => {
    const view = await chat('', 'default-scroll-position="end"');
    expect(view.view.hasAttribute('data-pending-scroll')).toBe(false);
    await view.append(rows(10));
    expect(view.below()).toBe(0);
  });
});

describe('loading earlier messages', () => {
  const earlier = rows(5, { from: 100, height: 70 });

  test('does not move what is being read', async () => {
    const view = await chat(rows(10));
    await view.scrollTo(130);
    const before = view.top('m2');
    await view.prepend(earlier);
    expect(view.top('m2')).toBe(before);
  });

  test('also at the very top, under a row that loads more', async () => {
    const view = await chat('<shadcn-message-scroller-item id="more"><button>Load earlier</button></shadcn-message-scroller-item>' + rows(10));
    await view.scrollTo(0);
    const before = view.top('m0');
    get(view.page, '#more').insertAdjacentHTML('afterend', earlier);
    await settle();
    expect(view.top('m0')).toBe(before);
  });

  test('nor what follows a row that replaces the one that was first', async () => {
    const view = await chat(row({ height: 30 }) + rows(10));
    await view.scrollTo(0);
    const before = view.top('m0');
    view.list.firstElementChild!.remove();
    await view.prepend(row({ height: 30 }) + earlier);
    expect(view.top('m0')).toBe(before);
  });

  test('keeps the position instead when preserving is turned off', async () => {
    const view = await chat(rows(10), '', 'preserve-scroll-on-prepend="false"');
    await view.scrollTo(130);
    await view.prepend(earlier);
    expect(view.scroller.scrollTop).toBe(130);
  });
});

describe('rows that animate in', () => {
  test('a turn that slides in still lands in its place', async () => {
    const view = await chat(rows(8));
    const next = document.createElement('shadcn-message-scroller-item');
    next.setAttribute('message-id', 'question');
    next.setAttribute('scroll-anchor', '');
    next.innerHTML = '<div style="height: 100px">question</div>';
    const animation = next.animate([{ translate: '0 80px' }, { translate: '0 0' }], { duration: 600 });
    view.list.append(next);
    await settle();
    await animation.finished;
    await settle();
    expect(view.top('question')).toBe(64);
  });
});

describe('jumping to a message', () => {
  test('puts it where asked', async () => {
    const view = await chat(rows(20));
    expect(view.provider.scrollToMessage('m5')).toBe(true);
    await settle();
    expect(view.top('m5')).toBe(0);
    view.provider.scrollToMessage('m5', { align: 'center' });
    await settle();
    expect(view.top('m5')).toBe(150);
    view.provider.scrollToMessage('m5', { align: 'end' });
    await settle();
    expect(view.top('m5')).toBe(300);
    view.provider.scrollToMessage('m5', { align: 'nearest' });
    await settle();
    expect(view.top('m5')).toBe(300);
    view.provider.scrollToMessage('m5', { scrollMargin: 12 });
    await settle();
    expect(view.top('m5')).toBe(12);
  });

  test('puts the last message at the top too', async () => {
    const view = await chat(rows(10));
    view.provider.scrollToMessage('m9');
    await settle();
    expect(view.top('m9')).toBe(0);
  });

  test('says no for a message that is not there', async () => {
    const view = await chat(rows(10));
    const before = view.scroller.scrollTop;
    expect(view.provider.scrollToMessage('nothing')).toBe(false);
    expect(view.scroller.scrollTop).toBe(before);
  });

  test('works for a message in the same task that added it', async () => {
    const view = await chat(rows(10));
    view.list.insertAdjacentHTML('beforeend', rows(10, { from: 10, turn: 100 }));
    expect(view.provider.scrollToMessage('m12')).toBe(true);
    await settle();
    expect(view.top('m12')).toBe(0);
  });

  test('smoothly', async () => {
    const view = await chat(rows(20));
    view.provider.scrollToMessage('m2', { behavior: 'smooth' });
    await expect.poll(() => view.top('m2'), { timeout: 3000 }).toBe(0);
    await wait(300);
    expect(view.top('m2')).toBe(0);
  });

  test('stays at the message while what is above it changes', async () => {
    const view = await chat(rows(20), 'auto-scroll');
    view.provider.scrollToMessage('m5');
    await settle();
    await grow(view, 'm4', 250);
    expect(view.top('m5')).toBe(0);
    await view.append(row({ id: 'arrived' }));
    expect(view.top('m5')).toBe(0);
  });
});

describe('what a script can read', () => {
  test('the messages in view and the current turn', async () => {
    const changes: unknown[] = [];
    const view = await chat(rows(10, { turn: 4 }), 'default-scroll-position="start"');
    view.page.addEventListener('message-scroller-visibility-change', (event) => changes.push((event as CustomEvent).detail));
    expect(view.provider.visibility).toEqual({ currentAnchorId: 'm0', visibleMessageIds: ['m0', 'm1', 'm2', 'm3'] });

    view.provider.scrollToMessage('m5');
    await settle();
    // What is under the peek line counts as passed.
    expect(view.provider.visibility).toEqual({ currentAnchorId: 'm4', visibleMessageIds: ['m5', 'm6', 'm7', 'm8'] });
    expect(changes[changes.length - 1]).toEqual(view.provider.visibility);

    const told = changes.length;
    view.provider.scrollToMessage('m5');
    await settle();
    expect(changes).toHaveLength(told);
  });

  test('which way it can scroll, told when it changes', async () => {
    const changes: unknown[] = [];
    const view = await chat(rows(10));
    view.page.addEventListener('message-scroller-scrollable-change', (event) => changes.push((event as CustomEvent).detail));
    expect(view.provider.scrollable).toEqual({ start: true, end: false });
    expect(view.frame.getAttribute('data-scrollable')).toBe('start');

    await view.scrollTo(200);
    expect(view.frame.getAttribute('data-scrollable')).toBe('start end');
    expect(view.view.getAttribute('data-scrollable')).toBe('start end');
    view.provider.scrollToStart();
    await settle();
    expect(view.frame.getAttribute('data-scrollable')).toBe('end');
    expect(changes).toEqual([
      { start: true, end: true },
      { start: false, end: true },
    ]);
    view.provider.scrollToEnd();
    await settle();
    expect(view.below()).toBe(0);
  });

  test('nothing to scroll leaves no attribute', async () => {
    const view = await chat(rows(2));
    expect(view.frame.hasAttribute('data-scrollable')).toBe(false);
    expect(view.provider.scrollable).toEqual({ start: false, end: false });
  });
});

describe('the buttons', () => {
  test('show only the ways that lead somewhere', async () => {
    const view = await chat(rows(10));
    expect(view.end.getAttribute('data-active')).toBe('false');
    expect(view.end.inert).toBe(true);
    expect(view.start.getAttribute('data-active')).toBe('true');
    expect(view.start.inert).toBe(false);

    await click(view.start);
    await expect.poll(() => view.scroller.scrollTop, { timeout: 3000 }).toBe(0);
    await settle();
    expect(view.start.inert).toBe(true);
    expect(view.end.inert).toBe(false);
  });

  test('lose focus when pressed', async () => {
    const view = await chat(rows(10));
    view.start.focus();
    await press('{Enter}');
    await expect.poll(() => view.scroller.scrollTop, { timeout: 3000 }).toBe(0);
    expect(deepActiveElement()).toBe(document.body);
  });

  test('can be stopped by the page', async () => {
    const view = await chat(rows(10));
    view.start.addEventListener('click', (event) => event.preventDefault());
    const before = view.scroller.scrollTop;
    await click(view.start);
    await wait(100);
    expect(view.scroller.scrollTop).toBe(before);
  });

  test('are named, and can be renamed and filled', async () => {
    const view = await chat(rows(10));
    await view.scrollTo(100);
    expect(await accessibleNames(view.page, 'button')).toEqual(['Scroll to start', 'Scroll to end']);
    view.end.setAttribute('aria-label', 'Newest');
    view.start.textContent = 'Top';
    await settle();
    expect(await accessibleNames(view.page, 'button')).toContain('Newest');
    expect(view.start.textContent).toBe('Top');
  });
});

describe('rows far from view', () => {
  const uneven = Array.from({ length: 200 }, (_, index) => row({ id: `m${index}`, height: 40 + ((index * 37) % 200) })).join('');

  test('are skipped by the browser', async () => {
    const view = await chat(uneven);
    expect(getComputedStyle(view.item('m0')).contentVisibility).toBe('auto');
    await expect.poll(() => view.item('m199').hasAttribute('data-near')).toBe(true);
    expect(view.item('m0').hasAttribute('data-near')).toBe(false);
  });

  test('do not move the page when their real size is learned', async () => {
    const view = await chat(uneven);
    view.provider.scrollToMessage('m100');
    await settle();
    await settle();
    expect(view.top('m100')).toBe(0);
    for (let step = 0; step < 12; step += 1) {
      const [first] = view.provider.visibility.visibleMessageIds;
      const before = view.top(first);
      await view.scrollTo(view.scroller.scrollTop - 250);
      await settle();
      expect(view.top(first) - before).toBe(250);
    }
  });
});

describe('a long thread', () => {
  test('of 1,000 messages opens and scrolls without a visible delay', async () => {
    const markup = scrollerMarkup(rows(1000, { height: 60 }));
    const started = performance.now();
    const page = await mount('');
    page.innerHTML = markup;
    const view = get<MessageScrollerViewport>(page, 'shadcn-message-scroller-viewport');
    await expect.poll(() => view.hasAttribute('data-pending-scroll') || !view.scrollElement?.scrollTop, { interval: 5, timeout: 10000 }).toBe(false);
    const opened = performance.now() - started;

    const provider = get<MessageScrollerProvider>(page, 'shadcn-message-scroller-provider');
    const scroller = view.scrollElement!;
    await settle();

    // The work of one scroll, without waiting for the screen.
    let worst = 0;
    for (let step = 0; step < 30; step += 1) {
      await frame();
      const before = performance.now();
      scroller.scrollTop -= 200;
      scroller.dispatchEvent(new Event('scroll'));
      worst = Math.max(worst, performance.now() - before);
    }
    const jumpStarted = performance.now();
    provider.scrollToMessage('m10');
    const jumped = performance.now() - jumpStarted;
    const appendStarted = performance.now();
    get(page, 'shadcn-message-scroller-content').insertAdjacentHTML('beforeend', row({ id: 'new', anchor: true }));
    await expect.poll(() => Math.abs(get(page, '[message-id="new"]').getBoundingClientRect().top - scroller.getBoundingClientRect().top - 64), { interval: 5 }).toBeLessThan(1);
    const appended = performance.now() - appendStarted;

    console.log(
      `1,000 messages: open ${opened.toFixed(0)}ms, worst scroll ${worst.toFixed(1)}ms, jump ${jumped.toFixed(1)}ms, new turn ${appended.toFixed(0)}ms`,
    );
    // Generous, for a busy machine; the numbers above are the measurement.
    expect(opened).toBeLessThan(4000);
    expect(worst).toBeLessThan(100);
    expect(appended).toBeLessThan(1000);
  });
});

describe('a page that adds and removes rows itself', () => {
  test('keeps what is being read while rows are dropped above', async () => {
    const view = await chat(rows(20, { turn: 1000 }));
    await view.scrollTo(900);
    const before = view.top('m10');
    for (let index = 0; index < 5; index += 1) view.item(`m${index}`).remove();
    await view.append(rows(5, { from: 20, turn: 1000 }));
    expect(view.top('m10')).toBe(before);
  });

  test('does not hold on to elements a virtualizer reuses', async () => {
    const view = await chat(
      '<div id="space" style="position: relative; height: 5000px"></div>',
      'default-scroll-position="start"',
    );
    const space = get(view.page, '#space');
    const nodes = Array.from({ length: 8 }, () => {
      const node = document.createElement('div');
      node.style.cssText = 'position: absolute; inset-inline: 0; height: 100px';
      space.append(node);
      return node;
    });
    const place = (from: number) => nodes.forEach((node, index) => (node.style.top = `${(from + index) * 100}px`));
    place(20);
    await view.scrollTo(2000);
    // The same elements, moved on to other rows, and the space grows.
    place(40);
    space.style.height = '6000px';
    await settle();
    expect(view.scroller.scrollTop).toBe(2000);
  });

  test('leaves rows that a virtualizer places to it', async () => {
    const placed = (from: number) =>
      Array.from(
        { length: 8 },
        (_, index) =>
          `<shadcn-message-scroller-item message-id="v${from + index}" style="position: absolute; inset-inline: 0; transform: translateY(${(from + index) * 100}px)"><div style="height: 100px">${from + index}</div></shadcn-message-scroller-item>`,
      ).join('');
    const view = await chat(
      `<div id="space" style="position: relative; height: 5000px">${placed(0)}</div>`,
      'default-scroll-position="start"',
    );
    await view.scrollTo(2000);
    get(view.page, '#space').innerHTML = placed(18);
    await settle();
    expect(view.scroller.scrollTop).toBe(2000);
    expect(view.top('v20')).toBe(0);
    expect(view.provider.visibility.visibleMessageIds).toContain('v21');
  });

  test('lets go of a viewport that is taken elsewhere', async () => {
    const view = await chat(rows(20));
    const errors: string[] = [];
    const note = (event: ErrorEvent) => {
      event.preventDefault();
      errors.push(event.message);
    };
    const elsewhere = document.createElement('div');
    elsewhere.style.cssText = 'display: flex; height: 300px';
    view.page.append(elsewhere);
    window.addEventListener('error', note);
    try {
      elsewhere.append(view.view);
      await settle();
      await view.scrollTo(200);
    } finally {
      window.removeEventListener('error', note);
    }
    expect(view.scroller.scrollTop).toBe(200);
    expect(errors).toEqual([]);
  });
});

describe('changes of size', () => {
  const image = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="240"></svg>';
  const pictured = '<shadcn-message-scroller-item message-id="picture"><img alt="" style="display: block"></shadcn-message-scroller-item>';
  const load = async (view: Chat) => {
    const picture = get<HTMLImageElement>(view.item('picture'), 'img');
    picture.src = image;
    await picture.decode();
    await settle();
  };

  test('an image that loads above what is read does not move it', async () => {
    const view = await chat(rows(3) + pictured + rows(10, { from: 3 }));
    await view.scrollTo(600);
    const before = view.top('m6');
    await load(view);
    expect(view.top('m6')).toBe(before);
  });

  test('an image that loads at the end is followed', async () => {
    const view = await chat(rows(10) + pictured, 'auto-scroll');
    await load(view);
    expect(view.below()).toBe(0);
  });

  test('a box that shrinks, as under a keyboard, keeps the end in view', async () => {
    for (const attributes of ['auto-scroll', '']) {
      const view = await chat(rows(10), attributes);
      view.box.style.height = '220px';
      await settle();
      expect(view.below()).toBe(0);
      view.box.style.height = '400px';
      await settle();
      expect(view.below()).toBe(0);
      await cleanup();
    }
  });

  test('a box that is resized keeps the place of a reader', async () => {
    const view = await chat(rows(10));
    await view.scrollTo(250);
    const before = view.top('m3');
    view.box.style.height = '220px';
    await settle();
    expect(view.top('m3')).toBe(before);
    view.box.style.width = '200px';
    await settle();
    expect(view.top('m3')).toBe(before);
  });

  test('a scaled or zoomed page puts messages where asked', async () => {
    for (const style of ['zoom: 1.5', 'transform: scale(0.5); transform-origin: top left']) {
      const view = await chat(rows(20));
      view.page.setAttribute('style', style);
      await settle();
      view.provider.scrollToMessage('m5');
      await settle();
      expect(Math.abs(view.top('m5'))).toBeLessThanOrEqual(1);
      await view.append(row({ id: 'question', anchor: true }));
      const wanted = 64 * (style.startsWith('zoom') ? 1.5 : 0.5);
      await expect.poll(() => Math.abs(view.top('question') - wanted)).toBeLessThanOrEqual(1);
      await cleanup();
    }
  });

  test('a transcript that was hidden or moved keeps its place', async () => {
    const view = await chat(rows(10));
    await view.scrollTo(250);
    const before = view.top('m3');
    view.page.style.display = 'none';
    await settle();
    view.page.style.display = '';
    await settle();
    expect(view.top('m3')).toBe(before);

    const elsewhere = document.createElement('div');
    view.page.append(elsewhere);
    elsewhere.append(view.provider);
    await settle();
    expect(view.top('m3')).toBe(before);
    await view.prepend(row({ id: 'older' }));
    expect(view.top('m3')).toBe(before);
  });
});

describe('accessibility', () => {
  test('is a named region that the keyboard reaches and scrolls', async () => {
    const view = await chat(rows(10), 'default-scroll-position="start"');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(view.scroller);
    expect(await accessibleNames(view.page, 'region')).toEqual(['Messages']);
    await press('{ArrowDown}');
    await expect.poll(() => view.scroller.scrollTop).toBeGreaterThan(0);

    view.view.setAttribute('aria-label', 'Conversation with Ana');
    await settle();
    expect(await accessibleNames(view.page, 'region')).toEqual(['Conversation with Ana']);
  });

  test('asks for rows that are added to be announced, not changes of text', async () => {
    const view = await chat(rows(3));
    expect(view.list.getAttribute('role')).toBe('log');
    expect(view.list.getAttribute('aria-relevant')).toBe('additions');
  });

  test('has no violations', async () => {
    const view = await chat(rows(10));
    await view.scrollTo(100);
    expect(await axeViolations(view.page)).toEqual([]);
  });
});
