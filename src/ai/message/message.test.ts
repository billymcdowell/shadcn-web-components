import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { AiMessage, AiMessageAction } from './index.js';

const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9" /></svg>';
const action = (label: string, attributes = '') =>
  `<shadcn-ai-message-action slot="actions" label="${label}" ${attributes}>${attributes.includes('copy') ? '' : icon}</shadcn-ai-message-action>`;
const reply = (attributes = '', body = '<p>Install Dialog.</p>', actions = action('Retry')) =>
  `<shadcn-ai-message ${attributes}>${body}${actions}</shadcn-ai-message>`;
const thread = (markup: string) => `<div style="width: 400px">${markup}</div>`;

const box = (element: Element) => element.getBoundingClientRect();
const message = (page: ParentNode) => get<AiMessage>(page, 'shadcn-ai-message');
const actions = (page: ParentNode) => [...page.querySelectorAll<AiMessageAction>('shadcn-ai-message-action')];
const button = (host: Element) => part(get(host.shadowRoot!, 'shadcn-button'), 'button');
const bubbleOf = (host: Element) => host.shadowRoot!.querySelector('shadcn-bubble');
const footerOf = (host: Element) => host.shadowRoot!.querySelector('shadcn-message-footer');
const statusOf = (host: Element) => get(host.shadowRoot!, '[role="status"]').textContent!.trim();

afterEach(() => void vi.restoreAllMocks());

describe('shadcn-ai-message', () => {
  test("puts the user's turn in a muted bubble at the end", async () => {
    const page = await mount(thread(reply('from="user"', 'How do I add a dialog?')));
    const bubble = bubbleOf(message(page))!;

    expect(bubble.getAttribute('variant')).toBe('muted');
    expect(box(bubble).right).toBeCloseTo(box(message(page)).right, 0);
    expect(box(bubble).width).toBeLessThanOrEqual(320);
  });

  test('shows a reply as it is, with no bubble, over the full width', async () => {
    const page = await mount(thread(reply()));

    expect(bubbleOf(message(page))).toBeNull();
    expect(box(get(page, 'p')).left).toBe(box(message(page)).left);
    expect(box(get(page, 'p')).width).toBe(400);
    expect(getComputedStyle(get(page, 'p')).marginTop).toBe('0px');
  });

  test('keeps a sentence with code in it on one line', async () => {
    const page = await mount(thread(reply('', 'Open <code>a.ts</code> now.', '')));
    const code = get(page, 'code');

    expect(box(code).left).toBeGreaterThan(box(message(page)).left + 20);
  });

  test('stacks the blocks of a reply 8px apart', async () => {
    const page = await mount(thread(reply('', '<p>One.</p><p>Two.</p>', '')));
    const [first, second] = [...page.querySelectorAll('p')];

    expect(box(second).top - box(first).bottom).toBe(8);
  });

  test('mirrors right to left', async () => {
    const page = await mount(`<div dir="rtl">${thread(reply('from="user"', 'سؤال'))}</div>`);
    const bubble = bubbleOf(message(page))!;

    expect(box(bubble).left).toBeCloseTo(box(message(page)).left, 0);
  });

  test('puts the actions under the message, on its side', async () => {
    const page = await mount(thread(reply('', undefined, action('Copy', 'copy')) + reply('from="user"', 'Hi', action('Edit'))));
    const [assistant, user] = [...page.querySelectorAll('shadcn-ai-message')];
    const [copy, edit] = actions(page);

    expect(box(copy).top).toBeGreaterThanOrEqual(box(get(page, 'p')).bottom);
    expect(box(copy).left).toBe(box(assistant).left);
    expect(box(edit).right).toBeCloseTo(box(user).right - 12, 0);
    expect(box(button(edit)).width).toBe(28);
    expect(box(get(edit, 'svg')).width).toBe(16);
    expect(box(get(copy.shadowRoot!, 'svg')).width).toBe(16);
  });

  test('has no footer without actions, and gets one when they come', async () => {
    const page = await mount(thread(reply('', undefined, '')));
    expect(footerOf(message(page))).toBeNull();

    message(page).insertAdjacentHTML('beforeend', action('Retry'));
    await settle();

    expect(footerOf(message(page))).not.toBeNull();
  });

  test('keeps the text as text', async () => {
    const page = await mount(thread(reply('', '', '')));
    message(page).textContent = '<img src=x onerror=alert(1)> **bold**';
    await settle();

    expect(message(page).querySelector('img')).toBeNull();
    expect(message(page).text).toBe('<img src=x onerror=alert(1)> **bold**');
  });

  test('names each action by its label, and shows the label in a tooltip', async () => {
    const page = await mount(thread(reply('', undefined, action('Retry'))));
    const [retry] = actions(page);

    expect(await accessibleNames(page, 'button')).toEqual(['Retry']);

    await press('{Tab}');
    expect(deepActiveElement()).toBe(button(retry));
    const tooltip = get(retry.shadowRoot!, 'shadcn-tooltip-content');
    await vi.waitFor(() => expect(tooltip.getAttribute('data-state')).toBe('open'));
    expect(tooltip.textContent!.trim()).toBe('Retry');
  });

  test('fires click once for one press, and none when disabled', async () => {
    const page = await mount(thread(reply('', undefined, action('Retry') + action('Edit', 'disabled'))));
    const heard = vi.fn();
    page.addEventListener('click', heard);

    await click(actions(page)[0]);
    expect(heard).toHaveBeenCalledTimes(1);

    actions(page)[1].click();
    await settle();
    expect(button(actions(page)[1]).hasAttribute('disabled')).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('a toggle action', () => {
  const rated = () =>
    reply(
      '',
      undefined,
      action('Good response', 'toggle group="feedback" value="like"') +
        action('Bad response', 'toggle group="feedback" value="dislike"'),
    );
  const pressed = async (page: Element) =>
    (await accessibleNodes(page)).filter((node) => node.role === 'button').map((node) => String(node.pressed ?? false));

  test('is pressed and released, and releases the others of its group', async () => {
    const page = await mount(thread(rated()));
    const [good, bad] = actions(page);
    const heard: unknown[] = [];
    page.addEventListener('ai-message-pressed-change', (event) => heard.push((event as CustomEvent).detail));

    expect(await pressed(page)).toEqual(['false', 'false']);
    await click(good);
    expect(await pressed(page)).toEqual(['true', 'false']);
    expect(getComputedStyle(get(good, 'svg')).fill).not.toBe('none');
    await click(bad);
    expect(await pressed(page)).toEqual(['false', 'true']);
    await click(bad);
    expect(await pressed(page)).toEqual(['false', 'false']);
    expect(heard).toEqual([
      { value: 'like', pressed: true },
      { value: 'dislike', pressed: true },
      { value: 'dislike', pressed: false },
    ]);
  });

  test('stays as it is when the change is refused, and a script fires nothing', async () => {
    const page = await mount(thread(rated()));
    const [good] = actions(page);
    const heard = vi.fn((event: Event) => event.preventDefault());
    page.addEventListener('ai-message-pressed-change', heard);

    await click(good);
    expect(good.pressed).toBe(false);

    good.pressed = true;
    await settle();
    expect(heard).toHaveBeenCalledTimes(1);
    expect((await pressed(page))[0]).toBe('true');
  });
});

describe('a copy action', () => {
  const clipboard = () => vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

  test('copies the text of its message and says so for two seconds', async () => {
    const write = clipboard();
    const page = await mount(thread(reply('', '<p>One.</p><p>Two.</p>', action('Copy', 'copy') + action('Retry'))));
    const [copy] = actions(page);

    await click(copy);

    expect(write).toHaveBeenCalledWith('One.\n\nTwo.');
    expect(await accessibleNames(page, 'button')).toEqual(['Copied', 'Retry']);
    expect(statusOf(copy)).toBe('Copied');
    await vi.waitFor(async () => expect(await accessibleNames(page, 'button')).toEqual(['Copy', 'Retry']), { timeout: 4000 });
    expect(statusOf(copy)).toBe('');
  });

  test('copies copy-text when it has one, and nothing when refused', async () => {
    const write = clipboard();
    const page = await mount(thread(reply('', undefined, action('Copy', 'copy copy-text="npm test"'))));
    const [copy] = actions(page);
    await click(copy);
    expect(write).toHaveBeenCalledWith('npm test');

    write.mockClear();
    page.addEventListener('ai-message-copy', (event) => event.preventDefault());
    await click(copy);
    expect(write).not.toHaveBeenCalled();
  });

  test('says nothing when the clipboard refuses', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    const page = await mount(thread(reply('', undefined, action('Copy', 'copy'))));

    await click(actions(page)[0]);

    expect(await accessibleNames(page, 'button')).toEqual(['Copy']);
  });
});

describe('a reply that streams', () => {
  test('moves nothing above it, keeps focus, and is announced once at the end', async () => {
    const page = await mount(thread(reply('status="running"', '<p id="first">First.</p><p id="live"></p>')));
    const host = message(page);
    const [retry] = actions(page);
    expect(host.getAttribute('aria-busy')).toBe('true');
    button(retry).focus();
    const before = box(get(page, '#first')).top;
    const live = get(page, '#live');
    const region = get(host.shadowRoot!, '[role="status"]');
    const spoken: string[] = [];
    new MutationObserver(() => spoken.push(region.textContent!.trim())).observe(region, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    for (let token = 0; token < 300; token += 1) {
      live.textContent += 'word ';
      if (token % 50 === 0) await settle();
    }
    await settle();

    expect(box(get(page, '#first')).top).toBe(before);
    expect(deepActiveElement()).toBe(button(retry));
    expect(spoken).toEqual([]);

    host.status = null;
    await settle();

    expect(spoken).toEqual([host.text]);
    expect(host.hasAttribute('aria-busy')).toBe(false);
  });
});

describe('a page that asks for less', () => {
  test('has nothing for axe to report, in light and dark', async () => {
    const page = await mount(
      thread(reply('from="user"', 'Hi', action('Edit')) + reply('', undefined, action('Copy', 'copy') + action('Like', 'toggle pressed'))),
    );

    expect(await axeViolations(page)).toEqual([]);
  });
});
