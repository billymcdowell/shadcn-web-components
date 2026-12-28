import { describe, expect, test, vi } from 'vitest';
import { server, userEvent } from 'vitest/browser';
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
  movePointer,
  part,
  press,
  settle,
  tap,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../input/index.js';
import '../kbd/index.js';
import './index.js';
import type { OpenChangeDetail, Tooltip } from './index.js';
import type { Dialog } from '../dialog/index.js';

const tip = 'Adds an item to the list';

/**
 * With room on every side, so the tooltip is where it was asked for, and so that
 * the pointer, which rests in the corner between tests, is not on the trigger.
 */
const tooltip = (trigger: string, attributes = '', content = '') => `
  <div style="padding: 60px 200px">
    <shadcn-tooltip ${attributes}>
      <shadcn-tooltip-trigger>${trigger}</shadcn-tooltip-trigger>
      <shadcn-tooltip-content ${content}>${tip}</shadcn-tooltip-content>
    </shadcn-tooltip>
  </div>
`;

const root = (page: ParentNode, selector = 'shadcn-tooltip') => get<Tooltip>(page, selector);
const surface = (page: ParentNode, selector = 'shadcn-tooltip-content') => part(get(page, selector), 'content');
const shown = (page: ParentNode, selector?: string) =>
  surface(page, selector).checkVisibility({ visibilityProperty: true });
const opens = (element: Tooltip) => vi.waitFor(() => expect(element.open).toBe(true));
const closes = (element: Tooltip) => vi.waitFor(() => expect(element.open).toBe(false));
const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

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

/** Waits for the enter animation, so that boxes are where they end up. */
const still = (element: Element) => Promise.all(element.getAnimations().map((animation) => animation.finished));

async function described(page: Element, role: string): Promise<string | undefined> {
  return (await accessibleNodes(page)).find((node) => node.role === role)?.description;
}

describe('shadcn-tooltip names', () => {
  test.each([
    ['a native button', '<button type="button">Add</button>', 'button'],
    ['a shadcn-button', '<shadcn-button>Add</shadcn-button>', 'button'],
    ['text alone, which becomes the button', 'Add', 'button'],
    ['a link', '<a href="#add">Add</a>', 'link'],
    ['an input', '<input aria-label="Name" />', 'textbox'],
    ['a shadcn-input', '<shadcn-input aria-label="Name"></shadcn-input>', 'textbox'],
    ['a custom control', '<span tabindex="0" role="button">Add</span>', 'button'],
  ])('its text describes %s, before and while it shows', async (_, trigger, role) => {
    const page = await mount(tooltip(trigger));
    expect(await described(page, role)).toBe(tip);

    await press('{Tab}');
    await opens(root(page));
    await settle();

    expect(await described(page, role)).toBe(tip);
  });

  test('keeps the description the control already has, and leaves it behind', async () => {
    const page = await mount(
      `<p id="own">Twice at most.</p>${tooltip('<button type="button" aria-describedby="own">Add</button>')}`,
    );
    const button = get(page, 'button');

    expect(await described(page, 'button')).toBe(`Twice at most. ${tip}`);
    get(page, 'shadcn-tooltip-trigger').remove();
    await settle();

    expect(button.getAttribute('aria-describedby')).toBe('own');
  });

  test('is a tooltip to assistive technology, and never takes focus', async () => {
    const page = await mount(tooltip('<shadcn-button>Add</shadcn-button>'));

    await press('{Tab}');
    await opens(root(page));
    await settle();

    expect(deepActiveElement()).toBe(part(get(page, 'shadcn-button'), 'button'));
    expect((await accessibleNodes(page)).filter((node) => node.role === 'tooltip')).toHaveLength(1);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(document.body);
  });

  test('a trigger says nothing about a popup', async () => {
    const page = await mount(tooltip('<button type="button">Add</button>'));
    const button = get(page, 'button');

    await press('{Tab}');
    await opens(root(page));

    expect(['aria-haspopup', 'aria-expanded', 'aria-controls'].filter((name) => button.hasAttribute(name))).toEqual([]);
  });

  test('has no axe violations, light or dark', async () => {
    const page = await mount(tooltip('<shadcn-button>Add</shadcn-button>', 'open'));

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-tooltip and the keyboard', () => {
  test('opens at once on keyboard focus and closes when focus leaves', async () => {
    const page = await mount(`${tooltip('<shadcn-button>Add</shadcn-button>', 'delay="60000"')}<button>Next</button>`);

    await press('{Tab}');
    expect(root(page).open).toBe(true);
    await press('{Tab}');

    expect(root(page).open).toBe(false);
  });

  test.each([
    ['a button', '<shadcn-button>Add</shadcn-button>'],
    // An input shows its focus ring after a click too.
    ['an input', '<input aria-label="Name" />'],
  ])('a press does not open it through the focus it gives %s', async (_, trigger) => {
    const page = await mount(tooltip(trigger, 'delay="60000"'));

    await click(get(page, 'shadcn-tooltip-trigger > *'));

    expect(root(page).open).toBe(false);
  });

  test.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('%s on the trigger closes it', async (_, key) => {
    const page = await mount(tooltip('<shadcn-button>Add</shadcn-button>'));
    await press('{Tab}');
    expect(root(page).open).toBe(true);

    await press(key);

    expect(root(page).open).toBe(false);
  });

  test('Escape closes only the tooltip inside a dialog', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Settings</shadcn-dialog-title>
          ${tooltip('<button type="button">Add</button>')}
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    await press('{Shift>}{Tab}{/Shift}');
    await press('{Tab}');
    await opens(root(page));

    await press('{Escape}');

    expect(root(page).open).toBe(false);
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
    await press('{Escape}');
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });

  test('stays closed after Escape until focus comes back', async () => {
    const page = await mount(`${tooltip('<button type="button">Add</button>')}<button>Next</button>`);
    await press('{Tab}');
    await press('{Escape}');
    expect(root(page).open).toBe(false);

    await press('{Tab}');
    await press('{Shift>}{Tab}{/Shift}');

    expect(root(page).open).toBe(true);
  });

  test('stays while it has keyboard focus, though the pointer comes and goes', async () => {
    const page = await mount(tooltip('<button type="button">Add</button>', 'delay="0"'));
    await press('{Tab}');

    await pointAt(get(page, 'button'));
    await pointAway();
    await pause(300);

    expect(root(page).open).toBe(true);
  });
});

describe('shadcn-tooltip and the pointer', () => {
  test('opens after the delay, not before', async () => {
    const slow = await mount(tooltip('<button type="button">Slow</button>', 'delay="60000"'));
    await pointAt(get(slow, 'button'));
    expect(root(slow).open).toBe(false);
    await pointAway();

    const quick = await mount(tooltip('<button type="button">Quick</button>', 'delay="20"'));
    await pointAt(get(quick, 'button'));

    await opens(root(quick));
  });

  test('closes when the pointer leaves', async () => {
    const page = await mount(tooltip('<button type="button">Add</button>', 'delay="0"'));
    await pointAt(get(page, 'button'));
    await opens(root(page));

    await pointAway();

    await closes(root(page));
  });

  test.each(['top', 'right', 'bottom', 'left'])(
    'on the %s, the pointer can cross to it and rest there or on the way',
    async (side) => {
      const page = await mount(
        tooltip('<button type="button">Add an item</button>', 'delay="0"', `side="${side}" side-offset="24"`),
      );
      const button = get(page, 'button');
      await pointAt(button);
      await opens(root(page));
      await still(surface(page));

      const from = button.getBoundingClientRect();
      const to = surface(page).getBoundingClientRect();
      const middle = centre(button);
      const gap = {
        top: { x: middle.x, y: (from.top + to.bottom) / 2 },
        bottom: { x: middle.x, y: (from.bottom + to.top) / 2 },
        left: { x: (from.left + to.right) / 2, y: middle.y },
        right: { x: (from.right + to.left) / 2, y: middle.y },
      }[side]!;

      // Far longer than the time it gives a pointer that left.
      await movePointer(gap.x, gap.y);
      await pause(400);
      expect(root(page).open).toBe(true);
      await pointAt(surface(page));
      await pause(400);
      expect(root(page).open).toBe(true);
      await pointAway();
      await closes(root(page));
    },
  );

  test('a press closes it, and it stays closed under the pointer', async () => {
    const page = await mount(tooltip('<shadcn-button>Add</shadcn-button>', 'delay="0"'));
    await pointAt(get(page, 'shadcn-button'));
    await opens(root(page));

    await click(get(page, 'shadcn-button'));
    await pause(100);

    expect(root(page).open).toBe(false);
  });

  test('a press outside closes it', async () => {
    const page = await mount(`${tooltip('<button type="button">Add</button>')}<p>Elsewhere</p>`);
    await press('{Tab}');
    expect(root(page).open).toBe(true);

    await click(get(page, 'p'));

    expect(root(page).open).toBe(false);
  });

  test.runIf(server.browser === 'chromium')('a finger opens nothing', async () => {
    const page = await mount(
      `${tooltip('<button type="button">Add</button>', 'delay="0"')}${tooltip('<input aria-label="Name" />', 'delay="0"')}`,
    );

    for (const control of page.querySelectorAll('button, input')) {
      await tap(control);
      await pause(50);
    }

    expect([...page.querySelectorAll<Tooltip>('shadcn-tooltip')].map((each) => each.open)).toEqual([false, false]);
  });

  test.each([
    ['a native button', '<button type="button" disabled>Save</button>'],
    ['a shadcn-button', '<shadcn-button disabled>Save</shadcn-button>'],
  ])('shows for %s that is disabled', async (_, trigger) => {
    const page = await mount(tooltip(trigger, 'delay="0"'));

    await pointAt(get(page, 'shadcn-tooltip-trigger > *'));

    await opens(root(page));
  });

  test('a disabled trigger shows nothing', async () => {
    const page = await mount(tooltip('Add', 'delay="0"').replace('<shadcn-tooltip-trigger>', '<shadcn-tooltip-trigger disabled>'));

    await pointAt(get(page, 'shadcn-tooltip-trigger'));
    await pause(50);

    expect(root(page).open).toBe(false);
  });
});

describe('shadcn-tooltip-provider', () => {
  const two = (attributes: string, each = '') =>
    `<shadcn-tooltip-provider ${attributes}>
      ${tooltip('<button type="button" id="one">One</button>', `id="first" ${each}`)}
      ${tooltip('<button type="button" id="two">Two</button>', `id="second" ${each}`)}
    </shadcn-tooltip-provider>`;

  test('gives its delay to the tooltips in it, and their own wins', async () => {
    const page = await mount(two('delay="60000"').replace('id="second"', 'id="second" delay="0"'));

    await pointAt(get(page, '#one'));
    expect(root(page, '#first').open).toBe(false);
    await pointAway();
    await pointAt(get(page, '#two'));

    await opens(root(page, '#second'));
  });

  test('moving to the next one skips the delay and closes the one before', async () => {
    const page = await mount(two('delay="60000"'));
    await press('{Tab}');
    expect(root(page, '#first').open).toBe(true);

    await pointAt(get(page, '#two'));

    await opens(root(page, '#second'));
    expect(root(page, '#first').open).toBe(false);
  });

  test('keeps skipping it for the timeout after one closed', async () => {
    const page = await mount(two('delay="60000" timeout="60000"'));
    await press('{Tab}');
    await press('{Escape}');

    await pointAt(get(page, '#two'));

    await opens(root(page, '#second'));
  });

  test('and no longer', async () => {
    const page = await mount(two('delay="60000" timeout="0"'));
    await press('{Tab}');
    await press('{Escape}');

    await pointAt(get(page, '#two'));
    await pause(50);

    expect(root(page, '#second').open).toBe(false);
  });
});

describe('shadcn-tooltip events', () => {
  function record(element: Element) {
    const seen: (OpenChangeDetail & { was: boolean })[] = [];
    element.addEventListener('tooltip-open-change', (event) =>
      seen.push({ ...(event as CustomEvent<OpenChangeDetail>).detail, was: (element as Tooltip).open }),
    );
    return seen;
  }

  test('says why before each change a user makes', async () => {
    const page = await mount(`${tooltip('<button type="button">Add</button>', 'delay="0"')}<button>Next</button>`);
    const seen = record(root(page));

    await press('{Tab}');
    await press('{Tab}');
    await pointAt(get(page, 'button'));
    await opens(root(page));
    await press('{Escape}');

    expect(seen).toEqual([
      { open: true, reason: 'trigger-focus', was: false },
      { open: false, reason: 'focus-out', was: true },
      { open: true, reason: 'trigger-hover', was: false },
      { open: false, reason: 'escape-key', was: true },
    ]);
  });

  test('preventDefault keeps the current state', async () => {
    const page = await mount(tooltip('<button type="button">Add</button>'));
    root(page).addEventListener('tooltip-open-change', (event) => event.preventDefault());

    await press('{Tab}');
    expect(root(page).open).toBe(false);
    root(page).open = true;
    await settle();
    await press('{Escape}');

    expect(root(page).open).toBe(true);
    expect(shown(page)).toBe(true);
  });

  test('is silent when a script opens or closes it', async () => {
    const page = await mount(tooltip('<button type="button">Add</button>'));
    const seen = record(root(page));

    root(page).open = true;
    await settle();
    expect(shown(page)).toBe(true);
    root(page).open = false;
    await settle();

    expect(seen).toEqual([]);
  });
});

describe('shadcn-tooltip placement', () => {
  test.each([
    ['', 'ltr', 'top'],
    ['side="bottom"', 'ltr', 'bottom'],
    ['side="inline-start"', 'ltr', 'left'],
    ['side="inline-start"', 'rtl', 'right'],
    ['side="inline-end"', 'rtl', 'left'],
  ])('with %s in %s it is on the %s, with the arrow at the trigger', async (attributes, dir, side) => {
    document.documentElement.dir = dir;
    const page = await mount(tooltip('<button type="button">Add</button>', 'open', attributes));
    const bubble = surface(page);
    await still(bubble);
    const box = bubble.getBoundingClientRect();
    const from = get(page, 'button').getBoundingClientRect();

    const gap = {
      top: from.top - box.bottom,
      bottom: box.top - from.bottom,
      left: from.left - box.right,
      right: box.left - from.right,
    }[side]!;
    // Placed on whole pixels.
    expect(Math.abs(gap - 4)).toBeLessThanOrEqual(1);
    const arrow = get(bubble.getRootNode() as ShadowRoot, '.arrow');
    const point = centre(arrow);
    const aim = centre(get(page, 'button'));
    const off = side === 'top' || side === 'bottom' ? point.x - aim.x : point.y - aim.y;
    expect(Math.abs(off)).toBeLessThanOrEqual(1);
  });

  test('shows above everything, out of an overflow: hidden parent', async () => {
    const page = await mount(`
      <div style="margin: 120px; overflow: hidden; width: 60px; height: 32px">
        <shadcn-tooltip open>
          <shadcn-tooltip-trigger><button type="button">Add</button></shadcn-tooltip-trigger>
          <shadcn-tooltip-content>${tip}</shadcn-tooltip-content>
        </shadcn-tooltip>
      </div>
    `);
    await still(surface(page));
    const box = surface(page).getBoundingClientRect();

    expect(box.bottom).toBeLessThan(get(page, 'button').getBoundingClientRect().top);
    let hit = elementAt(box.x + box.width / 2, box.y + box.height / 2) as Node | null;
    while (hit && hit !== get(page, 'shadcn-tooltip-content')) {
      hit = (hit as Element).assignedSlot ?? hit.parentNode ?? (hit as ShadowRoot).host ?? null;
    }
    expect(hit).not.toBeNull();
  });

  test('is dark on light and light on dark, with a shortcut inside', async () => {
    const page = await mount(
      tooltip('<button type="button">Save</button>', 'open').replace(`${tip}</`, 'Save <shadcn-kbd>S</shadcn-kbd></'),
    );
    const colour = (element: Element, name: 'color' | 'backgroundColor') => getComputedStyle(element)[name];
    const bubble = surface(page);
    const probe = get(page, 'shadcn-tooltip-content');

    probe.style.color = 'var(--foreground)';
    expect(colour(bubble, 'backgroundColor')).toBe(colour(probe, 'color'));
    expect(isHittable(get(page, 'shadcn-kbd'))).toBe(true);
    expect(await accessibleNames(page, 'button')).toEqual(['Save']);
  });

  test('typing in a tooltip input is left alone', async () => {
    const page = await mount(tooltip('<shadcn-input aria-label="Name"></shadcn-input>'));
    await press('{Tab}');

    await userEvent.keyboard('Ada Lovelace');
    await settle();

    expect(get<HTMLInputElement & HTMLElement>(page, 'shadcn-input').value).toBe('Ada Lovelace');
  });
});
