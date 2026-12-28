import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { page as screen, server } from 'vitest/browser';
import {
  accessibleNames,
  axeViolations,
  click,
  elementAt,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../collapsible/index.js';
import './index.js';
import type { SidebarOpenChangeDetail, SidebarProvider } from './index.js';

const initial = { width: window.innerWidth, height: window.innerHeight };
const narrow = () => screen.viewport(400, 700);
const wide = () => screen.viewport(1000, 700);

beforeEach(narrow);
afterAll(() => screen.viewport(initial.width, initial.height));

const rows = Array.from(
  { length: 30 },
  (_, index) => `
    <shadcn-sidebar-menu-item>
      <shadcn-sidebar-menu-button tooltip="Page ${index}"><span>Page ${index}</span></shadcn-sidebar-menu-button>
    </shadcn-sidebar-menu-item>`,
).join('');

const app = (providerAttributes = '', sidebarAttributes = '') => `
  <shadcn-sidebar-provider ${providerAttributes}>
    <shadcn-sidebar ${sidebarAttributes}>
      <shadcn-sidebar-header><shadcn-sidebar-input aria-label="Search"></shadcn-sidebar-input></shadcn-sidebar-header>
      <shadcn-sidebar-content>
        <shadcn-collapsible>
          <shadcn-collapsible-trigger>Help</shadcn-collapsible-trigger>
          <shadcn-collapsible-content>Docs and support</shadcn-collapsible-content>
        </shadcn-collapsible>
        <shadcn-sidebar-menu>${rows}</shadcn-sidebar-menu>
      </shadcn-sidebar-content>
      <shadcn-sidebar-rail></shadcn-sidebar-rail>
    </shadcn-sidebar>
    <shadcn-sidebar-inset>
      <shadcn-sidebar-trigger></shadcn-sidebar-trigger>
      <button type="button">Body button</button>
    </shadcn-sidebar-inset>
  </shadcn-sidebar-provider>
`;

const provider = (page: ParentNode) => get<SidebarProvider>(page, 'shadcn-sidebar-provider');
const sidebar = (page: ParentNode) => get(page, 'shadcn-sidebar');
const trigger = (page: ParentNode) => part(get(page, 'shadcn-sidebar-trigger'), 'button');
const sheetContent = (page: ParentNode) => sidebar(page).shadowRoot!.querySelector('shadcn-sheet-content');
const dialog = (page: ParentNode) => sheetContent(page)?.shadowRoot!.querySelector('dialog');
const panel = (page: ParentNode) => part(sheetContent(page)!, 'content');
const content = (page: ParentNode) => get(page, 'shadcn-sidebar-content');
const input = (page: ParentNode) => part<HTMLInputElement>(get(page, 'shadcn-sidebar-input'), 'input');
const collapsible = (page: ParentNode) => get<HTMLElement & { open: boolean }>(page, 'shadcn-collapsible');

async function finished(page: ParentNode) {
  await settle();
  const element = sheetContent(page);
  if (element) {
    const animations = [...element.shadowRoot!.querySelectorAll('*')].flatMap((each) => each.getAnimations());
    await Promise.allSettled(animations.map((animation) => animation.finished));
  }
  await settle();
}

async function opened(page: ParentNode) {
  await click(trigger(page));
  await finished(page);
}

const closed = (page: ParentNode) => vi.waitFor(() => expect(dialog(page)?.open).toBe(false));

async function resized(page: ParentNode, size: () => Promise<void>, mobile: boolean) {
  await size();
  await vi.waitFor(() => expect(provider(page).mobile).toBe(mobile));
  await finished(page);
}

function record(page: HTMLElement) {
  const events: SidebarOpenChangeDetail[] = [];
  page.addEventListener('sidebar-open-change', (event) => {
    events.push((event as CustomEvent<SidebarOpenChangeDetail>).detail);
  });
  return events;
}

const mod = server.platform === 'darwin' ? 'Meta' : 'Control';

describe('on a narrow screen', () => {
  test('the sidebar is out of the way, and the page has the width', async () => {
    const page = await mount(app());

    expect(dialog(page)?.open).toBe(false);
    expect(get(page, 'shadcn-sidebar-inset').getBoundingClientRect().x).toBe(0);
    expect(get(page, 'shadcn-sidebar-inset').getBoundingClientRect().width).toBe(document.documentElement.clientWidth);
    expect(await accessibleNames(page, 'searchbox')).toEqual([]);
    expect(await accessibleNames(page, 'textbox')).toEqual([]);
    const native = part(trigger(page), 'button');
    expect([native.getAttribute('aria-expanded'), native.getAttribute('aria-haspopup')]).toEqual(['false', 'dialog']);
  });

  test('the trigger opens it as a dialog, with focus inside', async () => {
    const page = await mount(app());
    const events = record(page);

    await opened(page);

    expect(await accessibleNames(page, 'dialog')).toEqual(['Sidebar']);
    expect(await accessibleNames(page, 'textbox')).toEqual(['Search']);
    expect(hasFocusWithin(sidebar(page))).toBe(true);
    expect(panel(page).getBoundingClientRect().width).toBe(288);
    expect(panel(page).getBoundingClientRect().x).toBe(0);
    expect(panel(page).getBoundingClientRect().height).toBe(700);
    expect(events).toEqual([{ open: true, mobile: true, reason: 'trigger-press' }]);
    expect(provider(page).openMobile).toBe(true);
    // The desktop's state is its own.
    expect(provider(page).open).toBe(true);
  });

  test('Escape closes it and returns focus to the trigger', async () => {
    const page = await mount(app());
    const events = record(page);
    await opened(page);

    await press('{Escape}');
    await closed(page);

    expect(events[events.length - 1]).toEqual({ open: false, mobile: true, reason: 'escape-key' });
    await vi.waitFor(() => expect(hasFocusWithin(get(page, 'shadcn-sidebar-trigger'))).toBe(true));
  });

  test('a press outside closes it', async () => {
    const page = await mount(app());
    const events = record(page);
    await opened(page);

    await userEvent.click(part(sheetContent(page)!, 'overlay'), { position: { x: 380, y: 300 } });
    await closed(page);

    expect(events[events.length - 1]).toEqual({ open: false, mobile: true, reason: 'outside-press' });
  });

  test('the shortcut opens and closes it', async () => {
    const page = await mount(app());
    const events = record(page);

    await press(`{${mod}>}b{/${mod}}`);
    await finished(page);
    expect(dialog(page)?.open).toBe(true);

    get(page, 'shadcn-sidebar-menu-button').focus();
    await press(`{${mod}>}b{/${mod}}`);
    await closed(page);

    expect(events.map((event) => event.reason)).toEqual(['keyboard-shortcut', 'keyboard-shortcut']);
  });

  test('stays as it is when the change is cancelled', async () => {
    const page = await mount(app());
    await opened(page);
    page.addEventListener('sidebar-open-change', (event) => event.preventDefault());

    await press('{Escape}');
    await finished(page);

    expect(dialog(page)?.open).toBe(true);
  });

  test('a script opens and closes it silently', async () => {
    const page = await mount(app());
    const events = record(page);

    provider(page).openMobile = true;
    await finished(page);
    expect(dialog(page)?.open).toBe(true);
    provider(page).toggle();
    await closed(page);

    expect(events).toEqual([]);
  });

  test('keeps the sheet’s events to itself', async () => {
    const page = await mount(app());
    const events = vi.fn();
    page.addEventListener('sheet-open-change', events);
    await opened(page);

    await press('{Escape}');
    await closed(page);

    expect(events).not.toHaveBeenCalled();
  });

  test('has the name the page gave the sidebar', async () => {
    const page = await mount(app('', 'aria-label="Workspace"'));
    await opened(page);

    expect(await accessibleNames(page, 'dialog')).toEqual(['Workspace']);
  });

  test.each([
    ['left', 'ltr', 'left'],
    ['right', 'ltr', 'right'],
    ['inline-start', 'rtl', 'right'],
    ['inline-end', 'rtl', 'left'],
  ])('side="%s" in %s comes from the %s', async (side, dir, edge) => {
    document.documentElement.dir = dir;
    const page = await mount(app('style="--sidebar-width-mobile: 15rem"', `side="${side}"`));
    await opened(page);
    const box = panel(page).getBoundingClientRect();

    expect(box.width).toBe(240);
    expect(edge === 'left' ? box.left : box.right).toBe(edge === 'left' ? 0 : window.innerWidth);
  });

  test('shows the whole menu and no tooltips, whatever the desktop does', async () => {
    const page = await mount(app('open="false"', 'collapsible="icon"'));
    await opened(page);
    const button = get(page, 'shadcn-sidebar-menu-button');

    await userEvent.hover(button);
    await settle();

    expect(button.getBoundingClientRect().width).toBeGreaterThan(200);
    expect(button.shadowRoot!.querySelector('shadcn-tooltip-content')).toBeNull();
  });

  test('always shows an action that waits for hover on a wide screen', async () => {
    const page = await mount(
      app().replace(
        '<shadcn-sidebar-menu>',
        `<shadcn-sidebar-menu><shadcn-sidebar-menu-item>
          <shadcn-sidebar-menu-button><span>Design</span></shadcn-sidebar-menu-button>
          <shadcn-sidebar-menu-action show-on-hover aria-label="More">+</shadcn-sidebar-menu-action>
        </shadcn-sidebar-menu-item>`,
      ),
    );
    await opened(page);

    expect(getComputedStyle(get(page, 'shadcn-sidebar-menu-action')).opacity).toBe('1');
  });

  test('collapsible="none" stays in the page', async () => {
    const page = await mount(app('', 'collapsible="none"'));

    expect(sheetContent(page)).toBeNull();
    expect(sidebar(page).getBoundingClientRect().width).toBe(256);
  });

  test('scrolls inside the sheet', async () => {
    const page = await mount(app());
    await opened(page);

    expect(content(page).scrollHeight).toBeGreaterThan(content(page).clientHeight);
    expect(content(page).getBoundingClientRect().bottom).toBeLessThanOrEqual(700);
    expect(elementAt(100, 30)).toBe(input(page));
  });

  test('axe finds nothing in the open sheet', async () => {
    const page = await mount(app());
    await opened(page);

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('the width where it switches', () => {
  test('can be set', async () => {
    await wide();
    const page = await mount(app('mobile-breakpoint="1200"'));
    expect(provider(page).mobile).toBe(true);

    provider(page).mobileBreakpoint = 900;
    await finished(page);

    expect(provider(page).mobile).toBe(false);
    expect(part(sidebar(page), 'container').getBoundingClientRect().width).toBe(256);
  });

  test('0 never switches', async () => {
    const page = await mount(app('mobile-breakpoint="0"'));

    expect(provider(page).mobile).toBe(false);
    expect(part(sidebar(page), 'container').getBoundingClientRect().width).toBe(256);
  });

  test('is 768px', async () => {
    await screen.viewport(767, 700);
    const page = await mount(app());
    expect(provider(page).mobile).toBe(true);

    await resized(page, () => screen.viewport(768, 700), false);

    expect(part(sidebar(page), 'container').getBoundingClientRect().width).toBe(256);
  });
});

describe('when the screen changes size', () => {
  /** Types, opens the section and scrolls down. */
  async function use(page: ParentNode) {
    await userEvent.fill(input(page), 'deploy');
    collapsible(page).open = true;
    await settle();
    // Content that is still growing above would move the position that is set.
    const panel = get(page, 'shadcn-collapsible-content').shadowRoot!.querySelector('.panel')!;
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));
    content(page).scrollTop = 300;
    await vi.waitFor(() => expect(content(page).scrollTop).toBe(300));
    // Its scroll event comes with the next frame.
    await settle();
  }

  async function expectKept(page: ParentNode) {
    expect(input(page).value).toBe('deploy');
    expect(collapsible(page).open).toBe(true);
    await vi.waitFor(() => expect(content(page).scrollTop).toBe(300));
  }

  test('keeps the same elements, once', async () => {
    const page = await mount(app());
    const before = [content(page), get(page, 'shadcn-sidebar-input')];

    await resized(page, wide, false);
    expect([content(page), get(page, 'shadcn-sidebar-input')]).toEqual(before);
    expect(page.querySelectorAll('shadcn-sidebar-menu-button')).toHaveLength(30);
    expect(sheetContent(page)).toBeNull();

    await resized(page, narrow, true);
    expect(sidebar(page).shadowRoot!.querySelectorAll('slot:not([name])')).toHaveLength(1);
  });

  test('keeps text, open sections and scroll position from wide to narrow and back', async () => {
    await wide();
    const page = await mount(app());
    await use(page);

    await resized(page, narrow, true);
    await opened(page);
    await expectKept(page);

    // With the sheet still open.
    await resized(page, wide, false);
    await expectKept(page);
  });

  test('keeps them from a closed sheet too', async () => {
    const page = await mount(app());
    await opened(page);
    await use(page);
    await press('{Escape}');
    await closed(page);

    await resized(page, wide, false);
    await expectKept(page);

    await resized(page, narrow, true);
    await opened(page);
    await expectKept(page);
  });

  test('lets go of the page when the sheet goes', async () => {
    const page = await mount(app());
    await opened(page);
    const clicks = vi.fn();
    get(page, 'shadcn-sidebar-inset > button').addEventListener('click', clicks);

    await resized(page, wide, false);
    await click(get(page, 'shadcn-sidebar-inset > button'));

    expect(clicks).toHaveBeenCalled();
    expect(document.documentElement.style.overflow).toBe('');

    // And it does not come back on its own.
    await resized(page, narrow, true);
    expect(dialog(page)?.open).toBe(false);
    expect(provider(page).openMobile).toBe(false);
  });

  test('keeps focus on what had it', async () => {
    const page = await mount(app());
    await opened(page);
    input(page).focus();

    await resized(page, wide, false);

    await vi.waitFor(() => expect(hasFocusWithin(get(page, 'shadcn-sidebar-input'))).toBe(true));
  });
});
