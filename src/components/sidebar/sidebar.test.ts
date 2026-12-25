import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { page as screen, server } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  elementAt,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import './index.js';
import type { Sidebar, SidebarOpenChangeDetail, SidebarProvider } from './index.js';

const narrow = { width: window.innerWidth, height: window.innerHeight };

beforeAll(async () => {
  await screen.viewport(1000, 700);
});

afterAll(async () => {
  await screen.viewport(narrow.width, narrow.height);
});

const app = (providerAttributes = '', sidebarAttributes = '') => `
  <shadcn-sidebar-provider ${providerAttributes}>
    <shadcn-sidebar ${sidebarAttributes}>
      <shadcn-sidebar-header><a href="#home">Acme</a></shadcn-sidebar-header>
      <shadcn-sidebar-content>
        <shadcn-sidebar-group>
          <shadcn-sidebar-group-label>Platform</shadcn-sidebar-group-label>
          <shadcn-sidebar-menu>
            <shadcn-sidebar-menu-item>
              <shadcn-sidebar-menu-button href="#inbox"><span>Inbox</span></shadcn-sidebar-menu-button>
            </shadcn-sidebar-menu-item>
          </shadcn-sidebar-menu>
        </shadcn-sidebar-group>
      </shadcn-sidebar-content>
      <shadcn-sidebar-rail></shadcn-sidebar-rail>
    </shadcn-sidebar>
    <shadcn-sidebar-inset>
      <shadcn-sidebar-trigger></shadcn-sidebar-trigger>
      <input aria-label="Body field" />
      <div contenteditable="true" aria-label="Editor" role="textbox">text</div>
      <button type="button">Body button</button>
    </shadcn-sidebar-inset>
  </shadcn-sidebar-provider>
`;

const provider = (page: ParentNode) => get<SidebarProvider>(page, 'shadcn-sidebar-provider');
const sidebar = (page: ParentNode) => get<Sidebar>(page, 'shadcn-sidebar');
const trigger = (page: ParentNode) => get(page, 'shadcn-sidebar-trigger');
const triggerButton = (page: ParentNode) => part(trigger(page), 'button');
const container = (page: ParentNode) => part(sidebar(page), 'container');
const link = (page: ParentNode) => get(page, 'shadcn-sidebar-menu-button');

/** Waits until nothing under `page` is moving. */
async function atRest(page: ParentNode) {
  await settle();
  const moving = [sidebar(page), ...sidebar(page).shadowRoot!.querySelectorAll('*')];
  await Promise.all(moving.flatMap((element) => element.getAnimations()).map((animation) => animation.finished));
  await settle();
}

function record(page: HTMLElement) {
  const events: SidebarOpenChangeDetail[] = [];
  page.addEventListener('sidebar-open-change', (event) => {
    events.push((event as CustomEvent<SidebarOpenChangeDetail>).detail);
  });
  return events;
}

const mod = server.platform === 'darwin' ? 'Meta' : 'Control';

describe('shadcn-sidebar-trigger', () => {
  test('is a button that says whether the sidebar is open', async () => {
    const page = await mount(app());

    const node = (await accessibleNodes(trigger(page))).find((each) => each.role === 'button');
    expect(node).toMatchObject({ name: 'Toggle Sidebar', expanded: true });

    await click(triggerButton(page));

    // Firefox and WebKit leave a state that is off out of the node.
    expect((await accessibleNodes(trigger(page))).find((each) => each.role === 'button')?.expanded ?? false).toBe(false);
    const native = part(part(trigger(page), 'button'), 'button');
    expect(native.getAttribute('aria-expanded')).toBe('false');
    expect(provider(page).open).toBe(false);
  });

  test('announces a change before it happens', async () => {
    const page = await mount(app());
    const events = record(page);
    const seen: boolean[] = [];
    page.addEventListener('sidebar-open-change', () => seen.push(provider(page).open));

    await click(triggerButton(page));
    await click(triggerButton(page));

    expect(events).toEqual([
      { open: false, mobile: false, reason: 'trigger-press' },
      { open: true, mobile: false, reason: 'trigger-press' },
    ]);
    expect(seen).toEqual([true, false]);
  });

  test('keeps it as it is when the event is cancelled', async () => {
    const page = await mount(app());
    page.addEventListener('sidebar-open-change', (event) => event.preventDefault());

    await click(triggerButton(page));

    expect(provider(page).open).toBe(true);
    expect(container(page).getBoundingClientRect().x).toBe(0);
  });

  test('fires nothing for a script', async () => {
    const page = await mount(app());
    const events = record(page);

    provider(page).open = false;
    await settle();
    provider(page).toggle();
    await settle();
    provider(page).setAttribute('open', 'false');
    await settle();

    expect(events).toEqual([]);
    expect(provider(page).open).toBe(false);
  });

  test('can be your own control', async () => {
    const page = await mount(
      app().replace(
        '<shadcn-sidebar-trigger></shadcn-sidebar-trigger>',
        '<shadcn-sidebar-trigger><button type="button">Menu</button></shadcn-sidebar-trigger>',
      ),
    );

    expect(await accessibleNames(trigger(page), 'button')).toEqual(['Menu']);
    await click(get(trigger(page), 'button'));

    expect(provider(page).open).toBe(false);
    expect(get(trigger(page), 'button').getAttribute('aria-expanded')).toBe('false');
  });

  test('takes a name from the page', async () => {
    const page = await mount(app().replace('<shadcn-sidebar-trigger>', '<shadcn-sidebar-trigger aria-label="Menü">'));

    expect(await accessibleNames(trigger(page), 'button')).toEqual(['Menü']);
  });

  test.each([
    ['ltr', 'none'],
    ['rtl', 'matrix(-1, 0, 0, 1, 0, 0)'],
  ])('mirrors its icon in %s', async (dir, transform) => {
    document.documentElement.dir = dir;
    const page = await mount(app());

    const icon = trigger(page).shadowRoot!.querySelector('svg')!;
    expect(getComputedStyle(icon).transform).toBe(transform);
  });
});

describe('a closed sidebar, off canvas', () => {
  test('takes no room and is out of the Tab order and the accessibility tree', async () => {
    const page = await mount(app());
    await click(triggerButton(page));
    await atRest(page);

    expect(sidebar(page).getBoundingClientRect().width).toBe(0);
    expect(await accessibleNames(page, 'link')).toEqual([]);
    expect(await accessibleNames(page, 'complementary')).toEqual([]);

    (document.activeElement as HTMLElement | null)?.blur();
    triggerButton(page).focus();
    await press('{Shift>}{Tab}{/Shift}');
    expect(hasFocusWithin(sidebar(page))).toBe(false);
  });

  test('comes back', async () => {
    const page = await mount(app());
    await click(triggerButton(page));
    await atRest(page);
    await click(triggerButton(page));
    await atRest(page);

    expect(sidebar(page).getBoundingClientRect().width).toBe(256);
    expect(await accessibleNames(page, 'link')).toEqual(['Acme', 'Inbox']);
    expect(isHittable(link(page))).toBe(true);
  });

  test('hands focus to the trigger if focus was inside', async () => {
    const page = await mount(app());
    link(page).focus();

    await press(`{${mod}>}b{/${mod}}`);

    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));
  });

  test('never shows open first when it starts closed', async () => {
    const page = await mount('');
    page.innerHTML = app('open="false"');
    await sidebar(page).updateComplete;

    const widths = [sidebar(page).getBoundingClientRect().width];
    const left = [container(page).getBoundingClientRect().right];
    await new Promise(requestAnimationFrame);
    widths.push(sidebar(page).getBoundingClientRect().width);
    left.push(container(page).getBoundingClientRect().right);
    await settle();
    widths.push(sidebar(page).getBoundingClientRect().width);
    left.push(container(page).getBoundingClientRect().right);

    expect(widths).toEqual([0, 0, 0]);
    expect(left).toEqual([0, 0, 0]);
  });

  test('does not slide when it is closed before it has been seen', async () => {
    const page = await mount('');
    page.innerHTML = app();
    await sidebar(page).updateComplete;
    expect(container(page).getBoundingClientRect().left).toBe(0);

    provider(page).open = false;
    await provider(page).updateComplete;
    await sidebar(page).updateComplete;

    expect(sidebar(page).getBoundingClientRect().width).toBe(0);
    expect(container(page).getBoundingClientRect().right).toBe(0);
  });
});

describe('the keyboard shortcut', () => {
  test.each(['Control', 'Meta'])('%s+B toggles', async (key) => {
    const page = await mount(app());
    const events = record(page);

    await press(`{${key}>}b{/${key}}`);

    expect(provider(page).open).toBe(false);
    expect(events).toEqual([{ open: false, mobile: false, reason: 'keyboard-shortcut' }]);
  });

  test.each(['Body field', 'Editor'])('leaves %s alone', async (name) => {
    const page = await mount(app());
    get(page, `[aria-label="${name}"]`).focus();

    await press(`{${mod}>}b{/${mod}}`);

    expect(provider(page).open).toBe(true);
  });

  test('leaves a key alone that something else used', async () => {
    const page = await mount(app());
    const button = get(page, 'shadcn-sidebar-inset > button');
    button.addEventListener('keydown', (event) => event.preventDefault());
    button.focus();

    await press(`{${mod}>}b{/${mod}}`);

    expect(provider(page).open).toBe(true);
  });

  test('can be another letter', async () => {
    const page = await mount(app('shortcut="k"'));

    await press(`{${mod}>}b{/${mod}}`);
    expect(provider(page).open).toBe(true);
    await press(`{${mod}>}k{/${mod}}`);
    expect(provider(page).open).toBe(false);
  });

  test.each(['', 'false'])('is off with shortcut="%s"', async (value) => {
    const page = await mount(app(`shortcut="${value}"`));

    await press(`{${mod}>}b{/${mod}}`);

    expect(provider(page).open).toBe(true);
  });

  test('stops with its provider', async () => {
    const page = await mount(app());
    const gone = provider(page);
    gone.remove();

    await press(`{${mod}>}b{/${mod}}`);

    expect(gone.open).toBe(true);
  });

  test('goes to the provider that has focus, else the first', async () => {
    const page = await mount(app('id="one"') + app('id="two"'));
    const [one, two] = page.querySelectorAll<SidebarProvider>('shadcn-sidebar-provider');

    await press(`{${mod}>}b{/${mod}}`);
    expect([one.open, two.open]).toEqual([false, true]);

    get(two, 'shadcn-sidebar-inset > button').focus();
    await press(`{${mod}>}b{/${mod}}`);
    expect([one.open, two.open]).toEqual([false, false]);
  });
});

describe('two sidebars, left and right', () => {
  const both = `
    <shadcn-sidebar-provider id="left">
      <shadcn-sidebar side="left"><a href="#a">Left link</a></shadcn-sidebar>
      <shadcn-sidebar-inset>
        <shadcn-sidebar-trigger label="Toggle left"></shadcn-sidebar-trigger>
        <shadcn-sidebar-provider id="right">
          <shadcn-sidebar-inset><shadcn-sidebar-trigger label="Toggle right"></shadcn-sidebar-trigger></shadcn-sidebar-inset>
          <shadcn-sidebar side="right"><a href="#b">Right link</a></shadcn-sidebar>
        </shadcn-sidebar-provider>
      </shadcn-sidebar-inset>
    </shadcn-sidebar-provider>
  `;

  test('open and close on their own', async () => {
    const page = await mount(both);
    const left = get<SidebarProvider>(page, '#left');
    const right = get<SidebarProvider>(page, '#right');
    const events: string[] = [];
    page.addEventListener('sidebar-open-change', (event) => events.push((event.target as Element).id));

    await click(part(get(page, '[label="Toggle right"]'), 'button'));
    expect([left.open, right.open]).toEqual([true, false]);
    await click(part(get(page, '[label="Toggle left"]'), 'button'));
    expect([left.open, right.open]).toEqual([false, false]);
    expect(events).toEqual(['right', 'left']);
  });

  test('has one main landmark', async () => {
    const page = await mount(both);

    expect((await accessibleNodes(page)).filter((node) => node.role === 'main')).toHaveLength(1);
  });
});

describe('remembering', () => {
  const name = 'sidebar_test_state';
  const stored = () => document.cookie.split('; ').find((each) => each.startsWith(`${name}=`));
  const forget = () => {
    document.cookie = `${name}=; path=/; max-age=0`;
  };

  beforeAll(forget);
  afterAll(forget);

  test('is off unless asked for', async () => {
    const before = document.cookie;
    const page = await mount(app());

    await click(triggerButton(page));

    expect(document.cookie).toBe(before);
  });

  test('keeps what a user chose under the given name', async () => {
    forget();
    const page = await mount(app(`remember="${name}"`));
    await click(triggerButton(page));
    expect(stored()).toBe(`${name}=false`);

    page.innerHTML = app(`remember="${name}"`);
    await settle();
    expect(provider(page).open).toBe(false);
    expect(sidebar(page).getBoundingClientRect().width).toBe(0);

    await click(triggerButton(page));
    expect(stored()).toBe(`${name}=true`);
  });

  test('wins over the attribute, and a script does not write it', async () => {
    document.cookie = `${name}=true; path=/`;
    const page = await mount(app(`open="false" remember="${name}"`));
    expect(provider(page).open).toBe(true);

    provider(page).open = false;
    await settle();

    expect(stored()).toBe(`${name}=true`);
  });
});

describe('sides', () => {
  test.each([
    ['left', 'ltr', 'left'],
    ['left', 'rtl', 'left'],
    ['right', 'ltr', 'right'],
    ['right', 'rtl', 'right'],
    ['inline-start', 'ltr', 'left'],
    ['inline-start', 'rtl', 'right'],
    ['inline-end', 'ltr', 'right'],
    ['inline-end', 'rtl', 'left'],
  ])('side="%s" in %s is at the %s, beside the inset', async (side, dir, edge) => {
    document.documentElement.dir = dir;
    const page = await mount(app('', `side="${side}"`));
    const width = document.documentElement.clientWidth;
    const inset = get(page, 'shadcn-sidebar-inset');

    const panel = container(page).getBoundingClientRect();
    expect([panel.left, panel.right]).toEqual(edge === 'left' ? [0, 256] : [width - 256, width]);
    const main = inset.getBoundingClientRect();
    expect(edge === 'left' ? main.left : width - main.right).toBe(256);

    await click(triggerButton(page));
    await atRest(page);
    const closed = container(page).getBoundingClientRect();
    expect(edge === 'left' ? closed.right : closed.left).toBe(edge === 'left' ? 0 : width);
    expect(inset.getBoundingClientRect().width).toBe(width);
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test('is inline-start by default', async () => {
    const page = await mount(app());

    expect(sidebar(page).side).toBe('inline-start');
  });
});

describe('collapsible and variants', () => {
  const widths = (page: ParentNode) => [
    sidebar(page).getBoundingClientRect().width,
    container(page).getBoundingClientRect().width,
  ];

  test.each([
    ['sidebar', 256, 48, 48],
    ['floating', 256, 64, 66],
    ['inset', 256, 64, 66],
  ])('variant="%s" collapses to icons', async (variant, open, gap, panel) => {
    const page = await mount(app('', `variant="${variant}" collapsible="icon"`));
    expect(widths(page)).toEqual([open, open]);

    await click(triggerButton(page));
    await atRest(page);

    expect(widths(page)).toEqual([gap, panel]);
    expect(sidebar(page).dataset.state).toBe('collapsed');
    expect(sidebar(page).dataset.collapsible).toBe('icon');
    expect(await accessibleNames(page, 'link')).toContain('Inbox');
  });

  test('takes its widths from custom properties', async () => {
    const page = await mount(
      app('style="--sidebar-width: 20rem; --sidebar-width-icon: 4rem"', 'collapsible="icon"'),
    );
    expect(widths(page)).toEqual([320, 320]);

    provider(page).open = false;
    await atRest(page);

    expect(widths(page)).toEqual([64, 64]);
  });

  test('collapsible="none" never collapses', async () => {
    const page = await mount(app('open="false"', 'collapsible="none"'));

    expect(sidebar(page).getBoundingClientRect().width).toBe(256);
    expect(await accessibleNames(page, 'link')).toEqual(['Acme', 'Inbox']);
  });

  test('floating and inset have room around them', async () => {
    const page = await mount(app('', 'variant="inset"'));
    const main = part(get(page, 'shadcn-sidebar-inset'), 'inset');

    expect(part(sidebar(page), 'sidebar').getBoundingClientRect().x).toBe(8);
    expect(main.getBoundingClientRect().x).toBe(256);
    expect(main.getBoundingClientRect().y).toBe(8);

    provider(page).open = false;
    await atRest(page);
    expect(main.getBoundingClientRect().x).toBe(8);
  });
});

describe('the rail', () => {
  const rail = (page: ParentNode) => part(get(page, 'shadcn-sidebar-rail'), 'rail');

  /** What is under a point half way down the window. */
  const under = (x: number) => elementAt(x, window.innerHeight / 2);

  test('toggles, and is not a Tab stop', async () => {
    const page = await mount(app());
    expect(rail(page).tabIndex).toBe(-1);

    await click(rail(page));
    await atRest(page);
    expect(provider(page).open).toBe(false);

    // Half of it is still on the screen, to open it again.
    expect(under(3)).toBe(rail(page));
    await userEvent.click(rail(page), { position: { x: 13, y: 100 } });
    await settle();
    expect(provider(page).open).toBe(true);
  });

  test.each([
    ['left', 'ltr', 256],
    ['right', 'ltr', 1000 - 256],
    ['inline-start', 'rtl', 1000 - 256],
  ])('side="%s" in %s sits on the inner edge', async (side, dir, edge) => {
    document.documentElement.dir = dir;
    const page = await mount(app('', `side="${side}"`));
    const box = rail(page).getBoundingClientRect();
    const scrollbar = 1000 - document.documentElement.clientWidth;

    // Within the border's width of the edge of the column.
    expect(Math.abs(box.x + box.width / 2 - (edge === 256 ? edge : edge - scrollbar))).toBeLessThanOrEqual(1);
  });
});

describe('the landmark', () => {
  test('is complementary and named Sidebar', async () => {
    const page = await mount(app());

    expect(await accessibleNames(page, 'complementary')).toEqual(['Sidebar']);
  });

  test('takes the page’s name', async () => {
    const page = await mount(app('', 'aria-label="Workspace"'));

    expect(await accessibleNames(page, 'complementary')).toEqual(['Workspace']);
  });

  test('takes a name from another element', async () => {
    const page = await mount(`<h2 id="nav-title">Docs</h2>${app('', 'aria-labelledby="nav-title"')}`);

    expect(await accessibleNames(page, 'complementary')).toEqual(['Docs']);
  });

  test('can be navigation, or nothing', async () => {
    const page = await mount(app('', 'landmark="navigation" label="Main"'));
    expect(await accessibleNames(page, 'navigation')).toEqual(['Main']);
    expect(await accessibleNames(page, 'complementary')).toEqual([]);

    sidebar(page).landmark = 'none';
    await settle();
    expect(await accessibleNames(page, 'navigation')).toEqual([]);
    expect(await accessibleNames(page, 'complementary')).toEqual([]);
  });

  test.each(['sidebar', 'floating', 'inset'])('axe finds nothing in variant="%s"', async (variant) => {
    const page = await mount(app('', `variant="${variant}"`));

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('in a box of the page', () => {
  test('stays inside it', async () => {
    const page = await mount(`
      <div style="margin: 40px; width: 600px; height: 300px; position: relative">
        ${app('contained')}
      </div>
    `);
    const box = get(page, 'div').getBoundingClientRect();
    const panel = container(page).getBoundingClientRect();

    expect([panel.x, panel.y, panel.height]).toEqual([box.x, box.y, 300]);
    expect(provider(page).getBoundingClientRect().height).toBe(300);

    await click(triggerButton(page));
    await atRest(page);
    expect(container(page).getBoundingClientRect().right).toBe(box.x);
    expect(elementAt(box.x + 3, box.y + 150)).toBe(part(get(page, 'shadcn-sidebar-rail'), 'rail'));
  });
});

describe('a sidebar without a provider, as in 0.2.1', () => {
  const alone = '<shadcn-sidebar style="height: 300px"><a href="#x">Link</a></shadcn-sidebar>';
  const panel = (page: ParentNode) => part(sidebar(page), 'sidebar');

  test('is 250px wide, and 64px collapsed', async () => {
    const page = await mount(alone);
    expect(panel(page).getBoundingClientRect().width).toBe(250);
    expect(panel(page).getBoundingClientRect().height).toBe(300);

    sidebar(page).collapsed = true;
    await atRest(page);

    expect(panel(page).getBoundingClientRect().width).toBe(64);
    expect(await accessibleNames(page, 'link')).toEqual(['Link']);
  });

  test('takes --sidebar-width and --sidebar-collapsed-width', async () => {
    const page = await mount(
      alone.replace('height: 300px', '--sidebar-width: 300px; --sidebar-collapsed-width: 80px'),
    );
    expect(panel(page).getBoundingClientRect().width).toBe(300);

    sidebar(page).setAttribute('collapsed', '');
    await atRest(page);

    expect(panel(page).getBoundingClientRect().width).toBe(80);
  });

  test('stays in the page on a narrow screen', async () => {
    await screen.viewport(400, 700);
    const page = await mount(alone);

    expect(panel(page).getBoundingClientRect().width).toBe(250);
    await screen.viewport(1000, 700);
  });
});
