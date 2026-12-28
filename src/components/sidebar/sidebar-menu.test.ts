import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { page as screen } from 'vitest/browser';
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
import '../button/index.js';
import '../collapsible/index.js';
import '../dropdown-menu/index.js';
import './index.js';
import type { Sidebar, SidebarMenuButton, SidebarProvider } from './index.js';

const narrow = { width: window.innerWidth, height: window.innerHeight };

beforeAll(async () => {
  await screen.viewport(1000, 700);
});

afterAll(async () => {
  await screen.viewport(narrow.width, narrow.height);
});

const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /></svg>';

const app = (providerAttributes = '', sidebarAttributes = 'collapsible="icon"') => `
  <shadcn-sidebar-provider ${providerAttributes}>
    <shadcn-sidebar ${sidebarAttributes}>
      <shadcn-sidebar-header><shadcn-sidebar-input aria-label="Search" name="q"></shadcn-sidebar-input></shadcn-sidebar-header>
      <shadcn-sidebar-separator></shadcn-sidebar-separator>
      <shadcn-sidebar-content>
        <shadcn-sidebar-group>
          <shadcn-sidebar-group-label>Platform</shadcn-sidebar-group-label>
          <shadcn-sidebar-group-action aria-label="Add project">${icon}</shadcn-sidebar-group-action>
          <shadcn-sidebar-group-content>
            <shadcn-sidebar-menu>
              <shadcn-sidebar-menu-item id="home">
                <shadcn-sidebar-menu-button href="#home" active tooltip="Home">${icon}<span>Home</span></shadcn-sidebar-menu-button>
              </shadcn-sidebar-menu-item>
              <shadcn-sidebar-menu-item id="inbox">
                <shadcn-sidebar-menu-button tooltip="Inbox">${icon}<span>Inbox</span></shadcn-sidebar-menu-button>
                <shadcn-sidebar-menu-badge>24</shadcn-sidebar-menu-badge>
              </shadcn-sidebar-menu-item>
              <shadcn-sidebar-menu-item id="design">
                <shadcn-sidebar-menu-button>${icon}<span>Design</span></shadcn-sidebar-menu-button>
                <shadcn-sidebar-menu-action show-on-hover aria-label="More">${icon}</shadcn-sidebar-menu-action>
                <shadcn-sidebar-menu-sub>
                  <shadcn-sidebar-menu-sub-item>
                    <shadcn-sidebar-menu-sub-button href="#history">History</shadcn-sidebar-menu-sub-button>
                  </shadcn-sidebar-menu-sub-item>
                  <shadcn-sidebar-menu-sub-item>
                    <shadcn-sidebar-menu-sub-button href="#starred" active>Starred</shadcn-sidebar-menu-sub-button>
                  </shadcn-sidebar-menu-sub-item>
                </shadcn-sidebar-menu-sub>
              </shadcn-sidebar-menu-item>
              <shadcn-sidebar-menu-item><shadcn-sidebar-menu-skeleton show-icon></shadcn-sidebar-menu-skeleton></shadcn-sidebar-menu-item>
            </shadcn-sidebar-menu>
          </shadcn-sidebar-group-content>
        </shadcn-sidebar-group>
      </shadcn-sidebar-content>
    </shadcn-sidebar>
    <shadcn-sidebar-inset><shadcn-sidebar-trigger></shadcn-sidebar-trigger><button type="button">Body</button></shadcn-sidebar-inset>
  </shadcn-sidebar-provider>
`;

const provider = (page: ParentNode) => get<SidebarProvider>(page, 'shadcn-sidebar-provider');
const sidebar = (page: ParentNode) => get<Sidebar>(page, 'shadcn-sidebar');
const button = (page: ParentNode, id: string) => get<SidebarMenuButton>(page, `#${id} shadcn-sidebar-menu-button`);
const inner = (element: Element) => part(element, 'button');
const action = (page: ParentNode) => get(page, 'shadcn-sidebar-menu-action');
const box = (element: Element) => element.getBoundingClientRect();
const opacity = (element: Element) => Number(getComputedStyle(element).opacity);

async function collapse(page: ParentNode) {
  provider(page).open = false;
  await atRest(page);
}

async function atRest(page: ParentNode) {
  await settle();
  const moving = (root: ParentNode): Element[] =>
    [...root.querySelectorAll('*')].flatMap((element) => [
      element,
      ...(element.shadowRoot ? moving(element.shadowRoot) : []),
    ]);
  const animations = moving(page)
    .flatMap((element) => element.getAnimations())
    .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
  await Promise.allSettled(animations.map((animation) => animation.finished));
  await settle();
}

/** The names of what Tab stops on inside the sidebar, in order. */
async function tabStops(page: ParentNode): Promise<string[]> {
  const names: string[] = [];
  part(get(page, 'shadcn-sidebar-trigger'), 'button').focus();
  for (let step = 0; step < 20; step += 1) {
    await press('{Shift>}{Tab}{/Shift}');
    let active = document.activeElement;
    let host = active;
    while (active?.shadowRoot?.activeElement) {
      host = active;
      active = active.shadowRoot.activeElement;
    }
    if (!host || !sidebar(page).contains(host)) break;
    names.unshift(host.getAttribute('aria-label') ?? host.textContent!.trim());
  }
  return names;
}

describe('the menu', () => {
  test('is lists inside lists', async () => {
    const page = await mount(app());
    const roles = (await accessibleNodes(sidebar(page))).map((node) => node.role);

    expect(roles.filter((role) => role === 'list')).toHaveLength(2);
    expect(roles.filter((role) => role === 'listitem')).toHaveLength(6);
  });

  test('a group is named by its label', async () => {
    const page = await mount(app());

    expect(await accessibleNames(page, 'group')).toContain('Platform');
  });

  test('has a button, or with href a link that says where you are', async () => {
    const page = await mount(app());

    expect(inner(button(page, 'home')).localName).toBe('a');
    expect(inner(button(page, 'home')).getAttribute('aria-current')).toBe('page');
    expect(await accessibleNames(page, 'link')).toEqual(['Home', 'History', 'Starred']);
    expect(inner(button(page, 'inbox')).localName).toBe('button');
    expect(await accessibleNames(page, 'button')).toContain('Inbox');

    const starred = get(page, 'shadcn-sidebar-menu-sub-button[href="#starred"]');
    expect(inner(starred).getAttribute('aria-current')).toBe('page');

    button(page, 'home').active = false;
    button(page, 'inbox').active = true;
    await settle();
    expect(inner(button(page, 'home')).hasAttribute('aria-current')).toBe(false);
    expect(inner(button(page, 'inbox')).hasAttribute('aria-current')).toBe(false);
  });

  test('reads the badge after its button, and names the action', async () => {
    const page = await mount(app());

    expect(get(page, '#inbox').textContent).toContain('24');
    expect(await accessibleNames(page, 'button')).toContain('More');
    expect(await accessibleNames(page, 'button')).toContain('Add project');
  });

  test('gives the click to the page, and none when disabled', async () => {
    const page = await mount(app());
    const clicks = vi.fn();
    button(page, 'inbox').addEventListener('click', clicks);

    await click(button(page, 'inbox'));
    expect(clicks).toHaveBeenCalledTimes(1);

    button(page, 'inbox').disabled = true;
    await settle();
    button(page, 'inbox').click();
    expect(clicks).toHaveBeenCalledTimes(1);
    expect((inner(button(page, 'inbox')) as HTMLButtonElement).disabled).toBe(true);
  });

  test('a disabled link goes nowhere', async () => {
    const page = await mount(app());
    button(page, 'home').disabled = true;
    await settle();

    const link = inner(button(page, 'home'));
    expect(link.hasAttribute('href')).toBe(false);
    expect((await accessibleNodes(button(page, 'home'))).find((node) => node.role === 'link')).toMatchObject({
      disabled: true,
    });
  });

  test.each([
    ['sm', 28],
    ['default', 32],
    ['lg', 48],
  ])('size="%s" is %ipx high, with the action and badge centred on it', async (size, height) => {
    const page = await mount(app().replaceAll('<shadcn-sidebar-menu-button', `<shadcn-sidebar-menu-button size="${size}"`));
    const middle = (element: Element) => box(element).y + box(element).height / 2;

    expect(box(inner(button(page, 'inbox'))).height).toBe(height);
    expect(middle(get(page, 'shadcn-sidebar-menu-badge'))).toBe(middle(button(page, 'inbox')));
    expect(middle(action(page))).toBe(middle(button(page, 'design')));
  });

  test('variant="outline" draws a ring', async () => {
    const page = await mount(app().replace('<shadcn-sidebar-menu-button>', '<shadcn-sidebar-menu-button variant="outline">'));

    expect(getComputedStyle(inner(button(page, 'design'))).boxShadow).not.toBe('none');
    expect(getComputedStyle(inner(button(page, 'inbox'))).boxShadow).toBe('none');
  });

  test('leaves room for the action', async () => {
    const page = await mount(app());

    expect(getComputedStyle(inner(button(page, 'design'))).paddingInlineEnd).toBe('32px');
    expect(getComputedStyle(inner(button(page, 'inbox'))).paddingInlineEnd).toBe('8px');
  });

  test('the field takes part in a form', async () => {
    const page = await mount(`<form>${app()}</form>`);
    await userEvent.fill(part(get(page, 'shadcn-sidebar-input'), 'input'), 'deploy');

    expect(new FormData(get<HTMLFormElement>(page, 'form')).get('q')).toBe('deploy');
  });

  test.each(['ltr', 'rtl'])('mirrors in %s', async (dir) => {
    document.documentElement.dir = dir;
    const page = await mount(app());
    const row = box(button(page, 'design'));
    const end = (element: Element) =>
      dir === 'ltr' ? row.right - box(element).right : box(element).left - row.left;

    expect(end(action(page))).toBe(4);
  });

  test('axe finds nothing, open and collapsed', async () => {
    const page = await mount(app());
    expect(await axeViolations(page)).toEqual([]);

    await collapse(page);
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('an action with show-on-hover', () => {
  test('shows when its item is hovered', async () => {
    const page = await mount(app());
    expect(opacity(action(page))).toBe(0);

    await userEvent.hover(button(page, 'design'));
    await settle();

    expect(opacity(action(page))).toBe(1);
  });

  test('shows when the keyboard reaches the item', async () => {
    const page = await mount(app());

    button(page, 'design').focus();
    await settle();
    expect(opacity(action(page))).toBe(1);

    await press('{Tab}');
    expect(hasFocusWithin(action(page))).toBe(true);
    expect(opacity(action(page))).toBe(1);
  });
});

describe('collapsed to icons', () => {
  test('a button is its icon, with its whole name', async () => {
    const page = await mount(app());
    await collapse(page);

    expect([box(button(page, 'home')).width, box(button(page, 'home')).height]).toEqual([32, 32]);
    expect(await accessibleNames(page, 'link')).toEqual(['Home']);
    expect(await accessibleNames(page, 'button')).toEqual(expect.arrayContaining(['Inbox', 'Design']));
  });

  test('a large button keeps its whole picture', async () => {
    const page = await mount(
      app().replace('<shadcn-sidebar-menu-button>', '<shadcn-sidebar-menu-button size="lg">'),
    );
    await collapse(page);

    expect([box(button(page, 'design')).width, box(button(page, 'design')).height]).toEqual([32, 32]);
    expect(getComputedStyle(inner(button(page, 'design'))).padding).toBe('0px');
  });

  test('drops what does not fit, from the Tab order too', async () => {
    const page = await mount(app());
    const all = ['Search', 'Add project', 'Home', 'Inbox', 'Design', 'More', 'History', 'Starred'];
    expect(await tabStops(page)).toEqual(all);

    await collapse(page);

    expect(await tabStops(page)).toEqual(['Home', 'Inbox', 'Design']);
    for (const tag of ['group-action', 'menu-action', 'menu-badge', 'menu-sub', 'input']) {
      expect(box(get(page, `shadcn-sidebar-${tag}`)).width, tag).toBe(0);
    }
    expect(isHittable(part(get(page, 'shadcn-sidebar-group-label'), 'label'))).toBe(false);
    // The group keeps its name.
    expect(await accessibleNames(page, 'group')).toContain('Platform');
  });

  test('brings it all back', async () => {
    const page = await mount(app());
    await collapse(page);
    provider(page).open = true;
    await atRest(page);

    expect(await accessibleNames(page, 'link')).toEqual(['Home', 'History', 'Starred']);
    expect(box(get(page, 'shadcn-sidebar-group-label')).height).toBe(32);
    expect(box(get(page, 'shadcn-sidebar-menu-badge')).width).toBeGreaterThan(0);
  });

  test('shows a tooltip, and only then', async () => {
    const page = await mount(app());
    const tooltip = () => button(page, 'inbox').shadowRoot!.querySelector('shadcn-tooltip-content');
    const shown = () => button(page, 'inbox').shadowRoot!.querySelector('shadcn-tooltip')!.open;

    await userEvent.hover(button(page, 'inbox'));
    await settle();
    expect(tooltip()).toBeNull();
    expect(shown()).toBe(false);
    await userEvent.hover(get(page, 'shadcn-sidebar-inset'));

    await collapse(page);
    await userEvent.hover(button(page, 'inbox'));

    await vi.waitFor(() => expect(shown()).toBe(true));
    await settle();
    const middle = () => {
      const bubble = box(part(tooltip()!, 'content'));
      return elementAt(bubble.x + bubble.width / 2, bubble.y + bubble.height / 2);
    };
    // Painted over the page, not clipped by the rail. Browsers differ on which node of it they name.
    const inside = (node: Node | null): boolean =>
      node !== null && (node === tooltip() || inside(node instanceof ShadowRoot ? node.host : node.parentNode));
    await vi.waitFor(() => expect(inside(middle())).toBe(true));
    // Beside the button, towards the page.
    expect(box(part(tooltip()!, 'content')).left).toBeGreaterThanOrEqual(box(button(page, 'inbox')).right);

    provider(page).open = true;
    await atRest(page);
    expect(shown()).toBe(false);
  });

  test('shows the tooltip to the keyboard, on the other side for a right sidebar', async () => {
    const page = await mount(app('', 'collapsible="icon" side="right"'));
    await collapse(page);
    get(page, 'shadcn-sidebar-inset > button').focus();
    button(page, 'home').focus({ focusVisible: true } as FocusOptions);
    await press('{Tab}');
    const host = button(page, 'inbox');

    await vi.waitFor(() => expect(host.shadowRoot!.querySelector('shadcn-tooltip')!.open).toBe(true));
    await settle();
    const content = part(host.shadowRoot!.querySelector('shadcn-tooltip-content')!, 'content');
    expect(box(content).right).toBeLessThanOrEqual(box(host).left);
  });

  test('keeps the tooltip’s events to itself', async () => {
    const page = await mount(app('open="false"'));
    const events = vi.fn();
    page.addEventListener('tooltip-open-change', events);

    await userEvent.hover(button(page, 'inbox'));
    await vi.waitFor(() => expect(button(page, 'inbox').shadowRoot!.querySelector('shadcn-tooltip')!.open).toBe(true));

    expect(events).not.toHaveBeenCalled();
  });

  test('keeps focus on a button through collapsing', async () => {
    const page = await mount(app());
    button(page, 'inbox').focus();

    await press('{Control>}b{/Control}');
    await atRest(page);

    expect(hasFocusWithin(button(page, 'inbox'))).toBe(true);
  });

  test('moves focus to the trigger when what had it goes away', async () => {
    const page = await mount(app());
    get(page, 'shadcn-sidebar-menu-sub-button').focus();

    await press('{Control>}b{/Control}');

    await vi.waitFor(() => expect(hasFocusWithin(get(page, 'shadcn-sidebar-trigger'))).toBe(true));
  });
});

describe('with other components', () => {
  const dropdown = (control: string) => `
    <shadcn-dropdown-menu>
      <shadcn-dropdown-menu-trigger>${control}</shadcn-dropdown-menu-trigger>
      <shadcn-dropdown-menu-content>
        <shadcn-dropdown-menu-item>Rename</shadcn-dropdown-menu-item>
      </shadcn-dropdown-menu-content>
    </shadcn-dropdown-menu>
  `;
  const menus = (
    attributes = '',
  ) => `
    <shadcn-sidebar-provider ${attributes}>
      <shadcn-sidebar collapsible="icon">
        <shadcn-sidebar-content>
          <shadcn-sidebar-menu>
            <shadcn-sidebar-menu-item id="team">
              ${dropdown(`<shadcn-sidebar-menu-button tooltip="Team">${icon}<span>Acme</span></shadcn-sidebar-menu-button>`)}
              ${dropdown(`<shadcn-sidebar-menu-action show-on-hover aria-label="More">${icon}</shadcn-sidebar-menu-action>`)}
            </shadcn-sidebar-menu-item>
            <shadcn-sidebar-menu-item id="playground">
              <shadcn-collapsible>
                <shadcn-collapsible-trigger>
                  <shadcn-sidebar-menu-button>${icon}<span>Playground</span></shadcn-sidebar-menu-button>
                </shadcn-collapsible-trigger>
                <shadcn-collapsible-content>
                  <shadcn-sidebar-menu-sub>
                    <shadcn-sidebar-menu-sub-item>
                      <shadcn-sidebar-menu-sub-button href="#history">History</shadcn-sidebar-menu-sub-button>
                    </shadcn-sidebar-menu-sub-item>
                  </shadcn-sidebar-menu-sub>
                </shadcn-collapsible-content>
              </shadcn-collapsible>
            </shadcn-sidebar-menu-item>
          </shadcn-sidebar-menu>
        </shadcn-sidebar-content>
      </shadcn-sidebar>
      <shadcn-sidebar-inset><shadcn-sidebar-trigger></shadcn-sidebar-trigger></shadcn-sidebar-inset>
    </shadcn-sidebar-provider>
  `;

  const team = (page: ParentNode) => button(page, 'team');
  const node = async (element: Element, role = 'button') =>
    (await accessibleNodes(element)).find((each) => each.role === role);

  test('a menu button fills its row in a dropdown menu and in a collapsible', async () => {
    const page = await mount(menus());
    for (const id of ['team', 'playground']) {
      const row = box(get(page, `#${id}`)).width;
      expect(row).toBeGreaterThan(100);
      expect(box(inner(button(page, id))).width).toBe(row);
    }
  });

  test('a menu button opens a dropdown menu', async () => {
    const page = await mount(menus());
    expect(await node(team(page))).toMatchObject({ name: 'Acme' });
    expect(inner(team(page)).getAttribute('aria-expanded')).toBe('false');
    expect(inner(team(page)).getAttribute('aria-haspopup')).toBe('menu');

    await click(team(page));

    expect(await node(team(page))).toMatchObject({ expanded: true });
    expect(box(get(page, '#team shadcn-dropdown-menu-item')).height).toBeGreaterThan(0);

    await press('{Escape}');
    await vi.waitFor(() => expect(hasFocusWithin(team(page))).toBe(true));
  });

  test('a menu button that is collapsed opens it too', async () => {
    const page = await mount(menus('open="false"'));

    team(page).focus();
    await press('{Enter}');

    expect(await node(team(page))).toMatchObject({ expanded: true });
  });

  test('an action opens one, and stays while it is open', async () => {
    const page = await mount(menus());

    action(page).focus();
    await press('{Enter}');

    expect(await node(action(page))).toMatchObject({ name: 'More', expanded: true });
    expect(opacity(action(page))).toBe(1);
    await press('{Escape}');
    await vi.waitFor(() => expect(hasFocusWithin(action(page))).toBe(true));
  });

  test('a menu button opens a collapsible', async () => {
    const page = await mount(menus());
    const playground = button(page, 'playground');
    expect(await node(playground)).toMatchObject({ name: 'Playground' });
    expect(inner(playground).getAttribute('aria-expanded')).toBe('false');
    expect(await accessibleNames(page, 'link')).toEqual([]);

    playground.focus();
    await press('{Enter}');
    await atRest(page);

    expect(await node(playground)).toMatchObject({ expanded: true });
    expect(await accessibleNames(page, 'link')).toEqual(['History']);
  });

  test('a group label collapses its group, and leaves the Tab order with it', async () => {
    const page = await mount(`
      <shadcn-sidebar-provider>
        <shadcn-sidebar collapsible="icon">
          <shadcn-collapsible open>
            <shadcn-sidebar-group>
              <shadcn-sidebar-group-label>
                <shadcn-collapsible-trigger>Help</shadcn-collapsible-trigger>
              </shadcn-sidebar-group-label>
              <shadcn-collapsible-content>Docs and support</shadcn-collapsible-content>
            </shadcn-sidebar-group>
          </shadcn-collapsible>
        </shadcn-sidebar>
        <shadcn-sidebar-inset><shadcn-sidebar-trigger></shadcn-sidebar-trigger></shadcn-sidebar-inset>
      </shadcn-sidebar-provider>
    `);
    const trigger = get(page, 'shadcn-collapsible-trigger');
    expect(await accessibleNames(page, 'group')).toContain('Help');

    await click(trigger);
    expect(get<HTMLElement & { open: boolean }>(page, 'shadcn-collapsible').open).toBe(false);

    await collapse(page);
    await press('{Tab}');
    part(get(page, 'shadcn-sidebar-trigger'), 'button').focus();
    await press('{Shift>}{Tab}{/Shift}');
    expect(hasFocusWithin(trigger)).toBe(false);
  });
});
