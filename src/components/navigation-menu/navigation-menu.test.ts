import { describe, expect, test, vi } from 'vitest';
import { page as screen } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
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
  userEvent,
} from '../../../test/helpers.js';
import '../dialog/index.js';
import './index.js';
import type { Dialog } from '../dialog/index.js';
import type { NavigationMenu, NavigationMenuValueChangeDetail } from './index.js';

type Markup = string;

const link = (text: string, attributes = '') =>
  `<shadcn-navigation-menu-link href="#${text.toLowerCase()}" ${attributes}>${text}</shadcn-navigation-menu-link>`;
const entry = (value: string, label: string, content: Markup, attributes = '') => `
  <shadcn-navigation-menu-item value="${value}">
    <shadcn-navigation-menu-trigger ${attributes}>${label}</shadcn-navigation-menu-trigger>
    <shadcn-navigation-menu-content>${content}</shadcn-navigation-menu-content>
  </shadcn-navigation-menu-item>
`;
const plain = (content: Markup) => `<shadcn-navigation-menu-item>${content}</shadcn-navigation-menu-item>`;

const products = entry(
  'products',
  'Products',
  `<div style="width: 200px">${link('Analytics')}${link('Billing')}${link('Chat')}</div>`,
);
const company = entry('company', 'Company', `<div style="width: 320px; height: 200px">${link('About')}${link('Careers')}</div>`);
const docs = plain(link('Docs'));

const nav = (attributes = '', items: Markup = products + company + docs, after: Markup = '') => `
  <shadcn-navigation-menu ${attributes}>
    <shadcn-navigation-menu-list>${items}</shadcn-navigation-menu-list>
    ${after}
  </shadcn-navigation-menu>
`;

const host = (page: ParentNode) => get<NavigationMenu>(page, 'shadcn-navigation-menu');
const trigger = (page: ParentNode, label: string) => {
  const found = [...page.querySelectorAll<HTMLElement>('shadcn-navigation-menu-trigger')].find(
    (each) => each.textContent?.trim() === label,
  );
  if (!found) throw new Error(`No trigger reads ${label}`);
  return found;
};
const button = (page: ParentNode, label: string) => part(trigger(page, label), 'trigger');
const contentOf = (page: ParentNode, label: string) =>
  get(trigger(page, label).parentElement!, ':scope > shadcn-navigation-menu-content');
const panel = (page: ParentNode, label: string) => part(contentOf(page, label), 'content');
const named = (page: ParentNode, text: string) => {
  const found = [...page.querySelectorAll<HTMLElement>('shadcn-navigation-menu-link')].find(
    (each) => each.textContent?.trim() === text,
  );
  if (!found) throw new Error(`No link reads ${text}`);
  return found;
};
const shown = (page: ParentNode, label: string) => {
  const surface = panel(page, label);
  return surface.matches(':popover-open') && surface.dataset.state === 'open';
};

/** What has focus: a trigger or link by its text, or the element's id. */
function focused(): string {
  const active = deepActiveElement();
  if (!active) return '';
  const owner = (active.getRootNode() as ShadowRoot).host;
  if (owner) return owner.textContent!.trim();
  return active.id || active.localName;
}

/** Waits until the panel is placed and has stopped moving. */
async function arrived(page: ParentNode, label: string): Promise<HTMLElement> {
  const surface = panel(page, label);
  await vi.waitFor(() => {
    expect(surface.matches(':popover-open')).toBe(true);
    expect(surface.checkVisibility({ visibilityProperty: true })).toBe(true);
    expect(surface.getAnimations({ subtree: true })).toHaveLength(0);
  });
  return surface;
}

async function mounted(markup = nav(), style = 'padding: 20px 100px') {
  await screen.viewport(900, 700);
  return mount(`<div style="${style}"><button id="before">Before</button>${markup}<button id="after">After</button></div>`);
}

const middle = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
async function pointAt(element: Element): Promise<void> {
  await movePointer(middle(element).x, middle(element).y);
  await settle();
}
/** Longer than any delay a test sets, unless it says so. */
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

async function openByClick(page: ParentNode, label: string) {
  await click(trigger(page, label));
  await arrived(page, label);
}

describe('the triggers', () => {
  test('a press opens the panel and another closes it', async () => {
    const page = await mounted();

    await openByClick(page, 'Products');
    expect(host(page).value).toBe('products');
    expect(button(page, 'Products').getAttribute('aria-expanded')).toBe('true');
    await click(trigger(page, 'Products'));

    expect(host(page).value).toBe('');
    expect(button(page, 'Products').getAttribute('aria-expanded')).toBe('false');
  });

  test.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('%s opens the panel and closes it, with focus on the trigger', async (_, key) => {
    const page = await mounted();
    trigger(page, 'Products').focus();

    await press(key);
    await arrived(page, 'Products');
    expect(focused()).toBe('Products');
    await press(key);

    expect(shown(page, 'Products')).toBe(false);
  });

  test('links in a closed panel cannot be reached', async () => {
    const page = await mounted();

    expect(await accessibleNames(page, 'link')).toEqual(['Docs']);
    trigger(page, 'Products').focus();
    await press('{Tab}');

    expect(focused()).toBe('Company');
  });

  test('Tab goes through an open panel and closes it on the way out', async () => {
    const page = await mounted();
    await openByClick(page, 'Products');
    trigger(page, 'Products').focus();

    const seen: string[] = [];
    for (let step = 0; step < 4; step += 1) {
      await press('{Tab}');
      seen.push(focused());
    }

    expect(seen).toEqual(['Analytics', 'Billing', 'Chat', 'Company']);
    expect(host(page).value).toBe('');
  });

  test('Escape closes the panel and returns focus to its trigger', async () => {
    const page = await mounted();
    await openByClick(page, 'Products');
    named(page, 'Billing').focus();

    await press('{Escape}');

    expect(host(page).value).toBe('');
    expect(focused()).toBe('Products');
  });

  test('a press outside closes the panel', async () => {
    const page = await mounted();
    await openByClick(page, 'Products');

    await click(get(page, '#before'));

    expect(host(page).value).toBe('');
  });

  test('a disabled one opens nothing', async () => {
    const page = await mounted(nav('delay="0"', entry('a', 'Off', link('A'), 'disabled')));

    await userEvent.click(button(page, 'Off'), { force: true });
    await pointAt(trigger(page, 'Off'));
    await wait(100);

    expect(host(page).value).toBe('');
  });
});

describe('arrow keys', () => {
  test('move between the triggers and links of the list, Home and End jump', async () => {
    const page = await mounted();
    trigger(page, 'Products').focus();

    const seen: string[] = [];
    for (const key of ['{ArrowRight}', '{ArrowRight}', '{ArrowRight}', '{ArrowLeft}', '{Home}', '{End}']) {
      await press(key);
      seen.push(focused());
    }

    expect(seen).toEqual(['Company', 'Docs', 'Docs', 'Company', 'Products', 'Docs']);
    expect(host(page).value).toBe('');
  });

  test('right to left, they swap', async () => {
    const page = await mounted(`<div dir="rtl">${nav()}</div>`);
    trigger(page, 'Products').focus();

    await press('{ArrowLeft}');

    expect(focused()).toBe('Company');
  });

  test('Down opens the panel and goes into it, Up and Down move there', async () => {
    const page = await mounted();
    trigger(page, 'Products').focus();

    await press('{ArrowDown}');
    await vi.waitFor(() => expect(focused()).toBe('Analytics'));
    const seen: string[] = [];
    for (const key of ['{ArrowDown}', '{End}', '{ArrowDown}', '{Home}', '{ArrowUp}']) {
      await press(key);
      seen.push(focused());
    }

    expect(seen).toEqual(['Billing', 'Chat', 'Chat', 'Analytics', 'Products']);
    expect(host(page).value).toBe('products');
  });

  test('keys of a field in the panel stay with it', async () => {
    const page = await mounted(nav('', entry('a', 'Search', '<input aria-label="Query" value="abc" />' + link('A'))));
    await openByClick(page, 'Search');
    const input = get<HTMLInputElement>(page, 'input');
    input.focus();

    await press('{Home}{ArrowDown}x');

    expect(deepActiveElement()).toBe(input);
  });
});

describe('the pointer', () => {
  test('resting on a trigger opens its panel after the delay', async () => {
    const page = await mounted(nav('delay="800"'));

    await pointAt(trigger(page, 'Products'));
    expect(host(page).value).toBe('');

    await vi.waitFor(() => expect(host(page).value).toBe('products'), { timeout: 4000 });
  });

  test('leaving before the delay opens nothing', async () => {
    const page = await mounted(nav('delay="800"'));

    await pointAt(trigger(page, 'Products'));
    await movePointer(5, 600);
    await wait(1000);

    expect(host(page).value).toBe('');
  });

  test('moving to another trigger switches at once', async () => {
    const page = await mounted(nav('delay="5000" close-delay="5000"'));
    await openByClick(page, 'Products');

    await pointAt(trigger(page, 'Company'));

    expect(host(page).value).toBe('company');
    await arrived(page, 'Company');
    expect(shown(page, 'Products')).toBe(false);
  });

  test('leaving the trigger and panel closes it', async () => {
    const page = await mounted(nav('delay="0"'));
    await pointAt(trigger(page, 'Products'));
    await arrived(page, 'Products');

    await movePointer(5, 600);

    await vi.waitFor(() => expect(host(page).value).toBe(''));
  });

  test('the way from the trigger to the panel, and the panel, keep it open', async () => {
    const page = await mounted(nav('delay="0" close-delay="100"'));
    await pointAt(trigger(page, 'Products'));
    const surface = await arrived(page, 'Products');
    const from = button(page, 'Products').getBoundingClientRect();

    // Half way across the gap.
    await movePointer(from.x + from.width / 2, (from.bottom + surface.getBoundingClientRect().top) / 2);
    await wait(300);
    expect(host(page).value).toBe('products');
    await pointAt(named(page, 'Billing'));
    await wait(300);

    expect(host(page).value).toBe('products');
  });

  test('leaving does not close a panel that holds keyboard focus', async () => {
    const page = await mounted(nav('delay="0" close-delay="0"'));
    trigger(page, 'Products').focus();
    await press('{ArrowDown}');
    await arrived(page, 'Products');
    await pointAt(named(page, 'Chat'));

    await movePointer(5, 600);
    await wait(150);

    expect(host(page).value).toBe('products');
  });

  test('a press on a trigger that hover opened keeps it open, the next closes it', async () => {
    const page = await mounted(nav('delay="0" close-delay="5000"'));
    await pointAt(trigger(page, 'Products'));
    await arrived(page, 'Products');

    await click(trigger(page, 'Products'));
    expect(host(page).value).toBe('products');
    await click(trigger(page, 'Products'));

    expect(host(page).value).toBe('');
  });

  test('closed by a press or Escape, it stays closed until the pointer comes again', async () => {
    const page = await mounted(nav('delay="0" close-delay="5000"'));
    await openByClick(page, 'Products');
    await click(trigger(page, 'Products'));
    const box = button(page, 'Products').getBoundingClientRect();

    await movePointer(box.x + 4, box.y + 4);
    await wait(100);
    expect(host(page).value).toBe('');
    await movePointer(5, 600);
    await pointAt(trigger(page, 'Products'));

    await vi.waitFor(() => expect(host(page).value).toBe('products'));
    await press('{Escape}');
    await movePointer(box.x + 4, box.y + 4);
    await wait(100);
    expect(host(page).value).toBe('');
  });

  test('a finger moving over a trigger is not a hover', async () => {
    const page = await mounted(nav('delay="0"'));

    button(page, 'Products').dispatchEvent(
      new PointerEvent('pointermove', { pointerType: 'touch', bubbles: true, composed: true }),
    );
    await wait(100);

    expect(host(page).value).toBe('');
  });
});

describe('links', () => {
  test('active marks the current page', async () => {
    const page = await mounted(nav('', plain(link('Docs', 'active')) + plain(link('Blog'))));

    const anchors = [...page.querySelectorAll('shadcn-navigation-menu-link')].map((each) => part(each, 'link'));

    expect(anchors.map((each) => each.getAttribute('aria-current'))).toEqual(['page', null]);
    expect(getComputedStyle(anchors[0]).backgroundColor).not.toBe(getComputedStyle(anchors[1]).backgroundColor);
  });

  test('passes href, target and rel to a real link', async () => {
    const page = await mounted(
      nav('', plain('<shadcn-navigation-menu-link href="/x" target="_blank" rel="noopener">X</shadcn-navigation-menu-link>')),
    );

    const anchor = part(named(page, 'X'), 'link');

    expect([anchor.localName, anchor.getAttribute('href'), anchor.getAttribute('target'), anchor.getAttribute('rel')]).toEqual(
      ['a', '/x', '_blank', 'noopener'],
    );
  });

  test('a press on one leaves the panel open, unless close-on-click is set', async () => {
    const page = await mounted(
      nav(
        '',
        entry(
          'a',
          'Menu',
          '<shadcn-navigation-menu-link href="#stay">Stay</shadcn-navigation-menu-link>' +
            '<shadcn-navigation-menu-link href="#go" close-on-click>Go</shadcn-navigation-menu-link>',
        ),
      ),
    );
    await openByClick(page, 'Menu');

    await click(named(page, 'Stay'));
    expect(host(page).value).toBe('a');
    await click(named(page, 'Go'));

    expect(host(page).value).toBe('');
    expect(location.hash).toBe('#go');
    history.replaceState(null, '', location.pathname + location.search);
  });
});

describe('one panel at a time', () => {
  test('a user change fires value-change with the new value, and can be refused', async () => {
    const page = await mounted();
    const seen: NavigationMenuValueChangeDetail[] = [];
    let refuse = false;
    page.addEventListener('navigation-menu-value-change', (event) => {
      seen.push((event as CustomEvent<NavigationMenuValueChangeDetail>).detail);
      if (refuse) event.preventDefault();
    });

    await openByClick(page, 'Products');
    await press('{Escape}');
    refuse = true;
    await click(trigger(page, 'Company'));

    expect(seen.map((detail) => detail.value)).toEqual(['products', '', 'company']);
    expect(seen[1].reason).toBe('escape-key');
    expect(host(page).value).toBe('');
    expect(shown(page, 'Company')).toBe(false);
  });

  test('a script sets value and fires nothing', async () => {
    const page = await mounted();
    const seen: Event[] = [];
    page.addEventListener('navigation-menu-value-change', (event) => seen.push(event));

    host(page).value = 'company';
    await arrived(page, 'Company');
    host(page).value = 'products';
    await arrived(page, 'Products');
    expect(shown(page, 'Company')).toBe(false);
    host(page).value = '';
    await settle();

    expect(shown(page, 'Products')).toBe(false);
    expect(seen).toEqual([]);
  });

  test('value in the markup opens that panel', async () => {
    const page = await mounted(nav('value="company"'));

    await arrived(page, 'Company');
    expect(button(page, 'Company').getAttribute('aria-expanded')).toBe('true');
  });

  test('open on the trigger or content of earlier versions still works', async () => {
    const page = await mounted();

    (trigger(page, 'Products') as HTMLElement & { open: boolean }).open = true;
    await arrived(page, 'Products');
    expect(host(page).value).toBe('products');
    (contentOf(page, 'Products') as HTMLElement & { open: boolean }).open = false;
    await settle();

    expect(host(page).value).toBe('');
  });
});

describe('the panel', () => {
  test.each(['ltr', 'rtl'])('in %s, opens 8px below its trigger with the start edges in line', async (dir) => {
    const page = await mounted(`<div dir="${dir}">${nav()}</div>`, 'padding: 20px 300px');
    await openByClick(page, 'Products');

    const at = button(page, 'Products').getBoundingClientRect();
    const box = panel(page, 'Products').getBoundingClientRect();

    expect(Math.abs(box.top - (at.bottom + 8))).toBeLessThan(1);
    expect(Math.abs(dir === 'rtl' ? box.right - at.right : box.left - at.left)).toBeLessThan(1);
  });

  test('align on the menu reaches the panels', async () => {
    const page = await mounted(nav('align="center"'), 'padding: 20px 300px');
    await openByClick(page, 'Products');

    const at = middle(button(page, 'Products')).x;

    expect(Math.abs(middle(panel(page, 'Products')).x - at)).toBeLessThan(1);
  });

  test('switching animates to the new size and place', async () => {
    const page = await mounted(nav('close-delay="5000"'), 'padding: 20px 100px');
    await openByClick(page, 'Products');
    const before = panel(page, 'Products').getBoundingClientRect();

    await movePointer(middle(trigger(page, 'Company')).x, middle(trigger(page, 'Company')).y);
    const surface = panel(page, 'Company');
    await vi.waitFor(() => expect(surface.getAnimations()).not.toHaveLength(0));
    const [animation] = surface.getAnimations();
    animation.pause();
    animation.currentTime = 0;
    const start = surface.getBoundingClientRect();
    animation.finish();
    const end = surface.getBoundingClientRect();

    expect([Math.round(start.width), Math.round(start.left)]).toEqual([Math.round(before.width), Math.round(before.left)]);
    expect(end.width).toBeGreaterThan(before.width + 50);
    expect(end.left).toBeGreaterThan(before.left);
  });

  test('its panel is not clipped by a parent with overflow: hidden', async () => {
    const page = await mounted(`<div style="overflow: hidden; height: 3rem">${nav()}</div>`);

    await openByClick(page, 'Products');

    expect(isHittable(named(page, 'Chat'))).toBe(true);
  });

  test('its panel stays on screen at the bottom of the window', async () => {
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 0">${nav()}</div>`);

    await openByClick(page, 'Products');

    const box = panel(page, 'Products').getBoundingClientRect();
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(box.top).toBeGreaterThanOrEqual(0);
  });

  test('its panel stays on screen at the side of a narrow window', async () => {
    const page = await mount(`<div style="position: fixed; top: 0; right: 0">${nav()}</div>`);
    await screen.viewport(360, 600);

    await openByClick(page, 'Company');

    const box = panel(page, 'Company').getBoundingClientRect();
    expect(box.right).toBeLessThanOrEqual(window.innerWidth);
    expect(box.left).toBeGreaterThanOrEqual(0);
  });

  test('in a dialog, shows above it and Escape closes only the panel', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Site</shadcn-dialog-title>
          ${nav()}
        </shadcn-dialog-content>
      </shadcn-dialog>`);
    await openByClick(page, 'Products');
    expect(isHittable(named(page, 'Chat'))).toBe(true);

    await press('{Escape}');

    expect(host(page).value).toBe('');
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });
});

describe('the indicator', () => {
  const marked = () => nav('close-delay="5000"', undefined, '<shadcn-navigation-menu-indicator></shadcn-navigation-menu-indicator>');
  const indicator = (page: ParentNode) => part(get(page, 'shadcn-navigation-menu-indicator'), 'indicator');
  const under = async (page: ParentNode, label: string) => {
    await vi.waitFor(() => {
      expect(indicator(page).matches(':popover-open')).toBe(true);
      expect(Math.abs(middle(indicator(page)).x - middle(button(page, label)).x)).toBeLessThan(1);
    });
  };

  test('points at the open trigger, moves with it and goes with the panel', async () => {
    const page = await mounted(marked());
    expect(indicator(page).checkVisibility()).toBe(false);

    await openByClick(page, 'Products');
    await under(page, 'Products');
    await pointAt(trigger(page, 'Company'));
    await under(page, 'Company');
    await press('{Escape}');

    await vi.waitFor(() => expect(indicator(page).checkVisibility()).toBe(false));
  });

  test('stays between trigger and panel when the panel opens upwards', async () => {
    await screen.viewport(900, 700);
    const page = await mount(`<div style="position: fixed; bottom: 0; left: 100px">${marked()}</div>`);

    await openByClick(page, 'Company');

    await vi.waitFor(() => {
      const box = indicator(page).getBoundingClientRect();
      expect(box.bottom).toBeLessThanOrEqual(button(page, 'Company').getBoundingClientRect().top);
      expect(box.top).toBeGreaterThanOrEqual(panel(page, 'Company').getBoundingClientRect().bottom - 1);
    });
  });
});

describe('names and roles', () => {
  test('is a navigation landmark with a list, buttons and links', async () => {
    const page = await mounted();
    await openByClick(page, 'Products');

    const nodes = await accessibleNodes(page);
    const of = (role: string) => nodes.filter((node) => node.role === role);

    expect(of('navigation').map((node) => node.name)).toEqual(['Main']);
    expect(of('list')).toHaveLength(1);
    expect(of('listitem')).toHaveLength(3);
    expect(of('link').map((node) => node.name)).toEqual(['Analytics', 'Billing', 'Chat', 'Docs']);
    expect(of('button').map((node) => [node.name, node.expanded ?? false]).slice(1, 3)).toEqual([
      ['Products', true],
      ['Company', false],
    ]);
    expect(of('menu')).toHaveLength(0);
  });

  test.each([
    ['aria-label', 'aria-label="Site"'],
    ['label', 'label="Site"'],
  ])('%s names the landmark', async (_, attribute) => {
    const page = await mounted(nav(attribute));

    expect(await accessibleNames(page, 'navigation')).toEqual(['Site']);
  });

  test('axe finds nothing, light or dark, closed and open', async () => {
    const page = await mounted(
      nav('', products + company + plain(link('Docs', 'active')), '<shadcn-navigation-menu-indicator></shadcn-navigation-menu-indicator>'),
    );
    expect(await axeViolations(page)).toEqual([]);

    await openByClick(page, 'Products');

    expect(await axeViolations(page)).toEqual([]);
  });

  test('has the base-nova sizes', async () => {
    const page = await mounted();

    expect(button(page, 'Products').getBoundingClientRect().height).toBe(36);
    expect(part(named(page, 'Docs'), 'link').getBoundingClientRect().height).toBe(36);
  });
});

test('a trigger outside a menu takes the pointer without an error', async () => {
  const errors: string[] = [];
  const record = (event: ErrorEvent) => errors.push(event.message);
  window.addEventListener('error', record);
  try {
    const host = await mount('<shadcn-navigation-menu-trigger>Alone</shadcn-navigation-menu-trigger>');
    await userEvent.hover(host.firstElementChild!);
    await userEvent.unhover(host.firstElementChild!);
  } finally {
    window.removeEventListener('error', record);
  }
  expect(errors).toEqual([]);
});
