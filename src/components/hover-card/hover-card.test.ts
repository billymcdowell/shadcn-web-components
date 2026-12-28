import { describe, expect, test, vi } from 'vitest';
import { server, userEvent } from 'vitest/browser';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  isHittable,
  mount,
  movePointer,
  part,
  press,
  settle,
  tap,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import './index.js';
import type { HoverCard, OpenChangeDetail } from './index.js';
import type { Dialog } from '../dialog/index.js';

/** Padded, so the pointer, which rests in the corner between tests, is not on the trigger. */
const card = (attributes = '', content = '') => `
  <div style="padding: 60px 200px">
    <shadcn-hover-card ${attributes}>
      <shadcn-hover-card-trigger><a href="#ada">@ada</a></shadcn-hover-card-trigger>
      <shadcn-hover-card-content style="--hover-card-width: 5rem" ${content}>
        <a href="#profile">Profile</a>
        <a href="#posts">Posts</a>
      </shadcn-hover-card-content>
    </shadcn-hover-card>
    <button type="button" id="next">Next</button>
  </div>
`;

const root = (page: ParentNode) => get<HoverCard>(page, 'shadcn-hover-card');
const surface = (page: ParentNode) => part(get(page, 'shadcn-hover-card-content'), 'content');
const trigger = (page: ParentNode) => get(page, 'shadcn-hover-card-trigger a');
const link = (page: ParentNode, href: string) => get(page, `a[href="#${href}"]`);
const shown = (page: ParentNode) => surface(page).checkVisibility({ visibilityProperty: true });
const opens = (page: ParentNode) => vi.waitFor(() => expect(root(page).open).toBe(true));
const closes = (page: ParentNode) => vi.waitFor(() => expect(root(page).open).toBe(false));
const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const still = (element: Element) => Promise.all(element.getAnimations().map((animation) => animation.finished));

const centre = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

async function pointAt(element: Element): Promise<void> {
  const { x, y } = centre(element);
  await movePointer(x, y);
  await settle();
}

async function pointAway(): Promise<void> {
  await movePointer(5, 5);
  await settle();
}

describe('shadcn-hover-card and the pointer', () => {
  test('opens after the delay, not before', async () => {
    const slow = await mount(card('open-delay="60000"'));
    await pointAt(trigger(slow));
    expect(root(slow).open).toBe(false);
    await pointAway();
    slow.remove();

    const quick = await mount(card('open-delay="20"'));
    await pointAt(trigger(quick));

    await opens(quick);
  });

  test.each(['top', 'right', 'bottom', 'left'])(
    'on the %s, the pointer can cross to it with no time to spare',
    async (side) => {
      const page = await mount(card('open-delay="0" close-delay="0"', `side="${side}" side-offset="24"`));
      await pointAt(trigger(page));
      await opens(page);
      await still(surface(page));

      const from = trigger(page).getBoundingClientRect();
      const to = surface(page).getBoundingClientRect();
      const middle = centre(trigger(page));
      const gap = {
        top: { x: middle.x, y: (from.top + to.bottom) / 2 },
        bottom: { x: middle.x, y: (from.bottom + to.top) / 2 },
        left: { x: (from.left + to.right) / 2, y: middle.y },
        right: { x: (from.right + to.left) / 2, y: middle.y },
      }[side]!;

      await movePointer(gap.x, gap.y);
      await pause(100);
      expect(root(page).open).toBe(true);
      await pointAt(surface(page));
      await pause(100);
      expect(root(page).open).toBe(true);
      await pointAway();
      await closes(page);
    },
  );

  test('a pointer that comes back within the close delay keeps it open', async () => {
    const page = await mount(card('open-delay="0" close-delay="60000"'));
    await pointAt(trigger(page));
    await opens(page);

    await pointAway();
    await pointAt(trigger(page));

    expect(root(page).open).toBe(true);
  });

  test('a press in the card keeps it open, and a press outside closes it', async () => {
    const page = await mount(card('open-delay="0"'));
    await pointAt(trigger(page));
    await opens(page);
    await still(surface(page));

    await click(link(page, 'profile'));
    expect(root(page).open).toBe(true);
    // The corner of the padding, clear of the card.
    await userEvent.click(page.firstElementChild!, { position: { x: 5, y: 5 } });

    await closes(page);
  });

  test('a press on the trigger does not open it through the focus it gives', async () => {
    const page = await mount(card('open-delay="60000"'));

    await click(trigger(page));

    expect(root(page).open).toBe(false);
  });

  test.runIf(server.browser === 'chromium')('a finger opens nothing', async () => {
    const page = await mount(card('open-delay="0"'));

    await tap(trigger(page));
    await pause(50);

    expect(root(page).open).toBe(false);
  });
});

describe('shadcn-hover-card and the keyboard', () => {
  test('opens at once on focus, Tab goes through its links and on', async () => {
    const page = await mount(card('open-delay="60000"'));

    await press('{Tab}');
    expect(root(page).open).toBe(true);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(link(page, 'profile'));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(link(page, 'posts'));
    expect(root(page).open).toBe(true);
    await press('{Shift>}{Tab}{/Shift}');
    await press('{Shift>}{Tab}{/Shift}');
    expect(deepActiveElement()).toBe(trigger(page));
    expect(root(page).open).toBe(true);
    await press('{Tab}');
    await press('{Tab}');
    await press('{Tab}');

    expect(deepActiveElement()).toBe(get(page, '#next'));
    await closes(page);
  });

  test('Escape in the card closes it and puts focus back on the trigger', async () => {
    const page = await mount(card());
    await press('{Tab}');
    await press('{Tab}');

    await press('{Escape}');

    expect(root(page).open).toBe(false);
    expect(deepActiveElement()).toBe(trigger(page));
    await pause(50);
    expect(root(page).open).toBe(false);
  });

  test('Escape closes a card that the pointer opened, and it stays closed', async () => {
    const page = await mount(card('open-delay="0"'));
    const focused = deepActiveElement();
    await pointAt(trigger(page));
    await opens(page);

    await press('{Escape}');
    await pause(100);

    expect(root(page).open).toBe(false);
    expect(deepActiveElement()).toBe(focused);
  });

  test('a script closing it with focus inside does not lose focus', async () => {
    const page = await mount(card());
    await press('{Tab}');
    await press('{Tab}');

    root(page).open = false;
    await settle();

    expect(deepActiveElement()).toBe(trigger(page));
    expect(root(page).open).toBe(false);
  });

  test('Escape closes only the card inside a dialog', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Settings</shadcn-dialog-title>
          ${card()}
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    await press('{Shift>}{Tab}{/Shift}');
    trigger(page).focus();
    await opens(page);

    await press('{Escape}');

    expect(root(page).open).toBe(false);
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
    await press('{Escape}');
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });
});

describe('shadcn-hover-card', () => {
  test('says why before each change a user makes, and can be refused', async () => {
    const page = await mount(card());
    const seen: OpenChangeDetail[] = [];
    let refuse = false;
    root(page).addEventListener('hover-card-open-change', (event) => {
      seen.push((event as CustomEvent<OpenChangeDetail>).detail);
      if (refuse) event.preventDefault();
    });

    await press('{Tab}');
    refuse = true;
    await press('{Escape}');
    expect(root(page).open).toBe(true);
    refuse = false;
    await press('{Escape}');

    expect(seen).toEqual([
      { open: true, reason: 'trigger-focus' },
      { open: false, reason: 'escape-key' },
      { open: false, reason: 'escape-key' },
    ]);
    root(page).open = true;
    root(page).open = false;
    await settle();
    expect(seen).toHaveLength(3);
  });

  test('the trigger is the link and nothing else', async () => {
    const page = await mount(card('open'));

    expect(await accessibleNames(page, 'link')).toEqual(['@ada', 'Profile', 'Posts']);
    expect(trigger(page).getAttributeNames()).toEqual(['href']);
  });

  test('shows out of an overflow: hidden parent', async () => {
    const page = await mount(`
      <div style="margin: 120px; overflow: hidden; width: 60px; height: 24px">
        <shadcn-hover-card open>
          <shadcn-hover-card-trigger><a href="#ada">@ada</a></shadcn-hover-card-trigger>
          <shadcn-hover-card-content><a href="#profile">Profile</a></shadcn-hover-card-content>
        </shadcn-hover-card>
      </div>
    `);
    await still(surface(page));

    expect(isHittable(link(page, 'profile'))).toBe(true);
  });

  test.each([
    ['ltr', 'left'],
    ['rtl', 'right'],
  ])('inline-start in %s is on the %s', async (dir, side) => {
    document.documentElement.dir = dir;
    const page = await mount(card('open', 'side="inline-start"'));
    await still(surface(page));
    const box = surface(page).getBoundingClientRect();
    const from = trigger(page).getBoundingClientRect();

    expect(side === 'left' ? box.right <= from.left : box.left >= from.right).toBe(true);
  });

  test('a script shows and hides it', async () => {
    const page = await mount(card());

    root(page).open = true;
    await settle();
    expect(shown(page)).toBe(true);
    root(page).open = false;

    await vi.waitFor(() => expect(shown(page)).toBe(false));
  });

  test('has no axe violations, light or dark', async () => {
    const page = await mount(card('open'));

    expect(await axeViolations(page)).toEqual([]);
  });
});
