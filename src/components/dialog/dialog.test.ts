import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  elementAt,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../input/index.js';
import './index.js';
import type { Dialog, OpenChangeDetail } from './index.js';

const basic = (attributes = '', content = '<button>Save</button>') => `
  <shadcn-dialog ${attributes}>
    <shadcn-dialog-trigger><shadcn-button>Open</shadcn-button></shadcn-dialog-trigger>
    <shadcn-dialog-content>
      <shadcn-dialog-title>Edit profile</shadcn-dialog-title>
      ${content}
    </shadcn-dialog-content>
  </shadcn-dialog>
  <button id="elsewhere">Elsewhere</button>
`;

const nested = `
  <shadcn-dialog id="outer" open>
    <shadcn-dialog-content id="outer-content">
      <shadcn-dialog-title>Outer</shadcn-dialog-title>
      <shadcn-dialog id="inner">
        <shadcn-dialog-trigger><shadcn-button>Open inner</shadcn-button></shadcn-dialog-trigger>
        <shadcn-dialog-content id="inner-content">
          <shadcn-dialog-title>Inner</shadcn-dialog-title>
        </shadcn-dialog-content>
      </shadcn-dialog>
    </shadcn-dialog-content>
  </shadcn-dialog>
`;

const nativeDialog = (content: Element) => get<HTMLDialogElement>(content.shadowRoot!, 'dialog');
const isShown = (content: Element) => nativeDialog(content).open;
const content = (page: ParentNode) => get(page, 'shadcn-dialog-content');
const openButton = (page: ParentNode) => get(page, 'shadcn-dialog-trigger shadcn-button');

/** A press on the overlay, clear of the panel. */
async function pressOverlay(element: Element): Promise<void> {
  const target = element.shadowRoot!.querySelector('.overlay') ?? nativeDialog(element);
  await userEvent.click(target, { position: { x: 5, y: 5 } });
  await settle();
}

const closed = (element: Element) => vi.waitFor(() => expect(isShown(element)).toBe(false));

describe('shadcn-dialog', () => {
  test('its title is its name', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content>
          <shadcn-dialog-header><shadcn-dialog-title>Edit profile</shadcn-dialog-title></shadcn-dialog-header>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);

    expect(await accessibleNames(page, 'dialog')).toEqual(['Edit profile']);
  });

  test('its description describes it, and aria-label wins over the title', async () => {
    const page = await mount(`
      <shadcn-dialog open>
        <shadcn-dialog-content aria-label="Account">
          <shadcn-dialog-title>Edit profile</shadcn-dialog-title>
          <shadcn-dialog-description>Change your name.</shadcn-dialog-description>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);

    const [dialog] = (await accessibleNodes(page)).filter((node) => node.role === 'dialog');

    expect(dialog).toMatchObject({ name: 'Account', description: 'Change your name.' });
  });

  test('closing it returns focus to the button that opened it', async () => {
    const page = await mount(`
      <shadcn-dialog>
        <shadcn-dialog-trigger><shadcn-button>Open</shadcn-button></shadcn-dialog-trigger>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Edit profile</shadcn-dialog-title>
          <button>Save</button>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    const dialog = get<Dialog>(page, 'shadcn-dialog');

    await press('{Tab}');
    await press('{Enter}');
    expect(dialog.open).toBe(true);
    await press('{Escape}');
    expect(dialog.open).toBe(false);

    // Focus returns once the exit animation has run.
    await vi.waitFor(() => expect(hasFocusWithin(get(page, 'shadcn-dialog-trigger shadcn-button'))).toBe(true));
  });

  test('returns focus to the trigger after a mouse click opened it', async () => {
    const page = await mount(basic());

    await click(openButton(page));
    await click(part(content(page), 'close'));

    await vi.waitFor(() => expect(hasFocusWithin(openButton(page))).toBe(true));
  });

  test('opened by a script, returns focus to what had it', async () => {
    const page = await mount(basic());
    const elsewhere = get(page, '#elsewhere');
    elsewhere.focus();
    get<Dialog>(page, 'shadcn-dialog').open = true;
    await settle();
    page.querySelector('shadcn-dialog-trigger')!.remove();

    await press('{Escape}');

    await vi.waitFor(() => expect(deepActiveElement()).toBe(elsewhere));
  });

  test('Escape closes only the top one of two nested dialogs', async () => {
    const page = await mount(`
      <shadcn-dialog id="outer" open>
        <shadcn-dialog-content>
          <shadcn-dialog-title>Outer</shadcn-dialog-title>
          <shadcn-dialog id="inner">
            <shadcn-dialog-trigger><shadcn-button>Open inner</shadcn-button></shadcn-dialog-trigger>
            <shadcn-dialog-content><shadcn-dialog-title>Inner</shadcn-dialog-title></shadcn-dialog-content>
          </shadcn-dialog>
        </shadcn-dialog-content>
      </shadcn-dialog>
    `);
    const inner = get<Dialog>(page, '#inner');

    await click(part(get(page, '#inner shadcn-button'), 'button'));
    expect(inner.open).toBe(true);
    await press('{Escape}');

    expect(inner.open).toBe(false);
    expect(get<Dialog>(page, '#outer').open).toBe(true);
  });

  test('each further Escape closes the next one down', async () => {
    const page = await mount(nested);
    await click(get(page, '#inner shadcn-button'));

    await press('{Escape}');
    await closed(get(page, '#inner-content'));
    await press('{Escape}');

    expect(get<Dialog>(page, '#outer').open).toBe(false);
  });

  test('a nested dialog draws no second overlay, and one press closes only it', async () => {
    const page = await mount(nested);
    await click(get(page, '#inner shadcn-button'));
    const overlays = () =>
      [...page.querySelectorAll('shadcn-dialog-content')].filter((each) => each.shadowRoot!.querySelector('.overlay'));
    expect(overlays()).toEqual([get(page, '#outer-content')]);

    await pressOverlay(get(page, '#inner-content'));

    expect(get<Dialog>(page, '#inner').open).toBe(false);
    expect(get<Dialog>(page, '#outer').open).toBe(true);
  });

  test('two dialogs open from the start stack with the nested one on top', async () => {
    const page = await mount(nested.replace('id="inner"', 'id="inner" open'));

    expect(isHittable(get(page, '#inner-content shadcn-dialog-title'))).toBe(true);
    await press('{Escape}');

    expect(get<Dialog>(page, '#inner').open).toBe(false);
    expect(get<Dialog>(page, '#outer').open).toBe(true);
  });

  test('closing a dialog closes the one written inside it', async () => {
    const page = await mount(nested);
    await click(get(page, '#inner shadcn-button'));

    get<Dialog>(page, '#outer').open = false;

    await closed(get(page, '#outer-content'));
    expect(get<Dialog>(page, '#inner').open).toBe(false);
  });

  test('a press on the overlay closes it', async () => {
    const page = await mount(basic('open'));

    await pressOverlay(content(page));

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });

  test('disable-pointer-dismissal keeps it open on an overlay press, not on Escape', async () => {
    const page = await mount(basic('open disable-pointer-dismissal'));
    const dialog = get<Dialog>(page, 'shadcn-dialog');

    await pressOverlay(content(page));
    expect(dialog.open).toBe(true);
    await press('{Escape}');

    expect(dialog.open).toBe(false);
  });

  test.each([
    ['starts inside and ends outside', true],
    ['starts outside and ends inside', false],
  ])('a drag that %s closes nothing', async (_, fromInside) => {
    const page = await mount(basic('open', '<p>Some text that can be selected.</p>'));
    const text = get(page, 'p');
    const overlay = part(content(page), 'overlay');
    const corner = { x: 5, y: 5 };

    if (fromInside) await userEvent.dragAndDrop(text, overlay, { targetPosition: corner });
    else await userEvent.dragAndDrop(overlay, text, { sourcePosition: corner });
    await settle();

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });

  test('ignores an Escape that something inside already handled', async () => {
    const page = await mount(basic('open', '<input aria-label="Name" />'));
    get(page, 'input').addEventListener('keydown', (event) => event.preventDefault());
    get(page, 'input').focus();

    await press('{Escape}');
    await press('{Escape}');

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
    expect(isShown(content(page))).toBe(true);
  });

  test('stays open when something inside stops Escape, however often it is pressed', async () => {
    const page = await mount(basic('open', '<input aria-label="Name" />'));
    get(page, 'input').addEventListener('keydown', (event) => event.stopPropagation());
    get(page, 'input').focus();

    await press('{Escape}');
    await press('{Escape}');
    await press('{Escape}');

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
    expect(isShown(content(page))).toBe(true);
  });

  test('ignores Escape while an input method is composing', async () => {
    const page = await mount(basic('open', '<input aria-label="Name" />'));

    get(page, 'input').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, composed: true }),
    );
    await settle();

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });

  test('closes the top dialog when the browser asks, as for a back gesture', async () => {
    const page = await mount(nested);
    await click(get(page, '#inner shadcn-button'));
    const inner = nativeDialog(get(page, '#inner-content'));
    if (!('requestClose' in inner)) return;

    inner.requestClose();
    await settle();

    expect(get<Dialog>(page, '#inner').open).toBe(false);
    expect(get<Dialog>(page, '#outer').open).toBe(true);
  });

  test('stays shown when the browser asks again after a refusal', async () => {
    const page = await mount(basic('open'));
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    dialog.addEventListener('dialog-open-change', (event) => event.preventDefault());
    const native = nativeDialog(content(page));
    if (!('requestClose' in native)) return;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      native.requestClose();
      await settle();
    }

    expect(dialog.open).toBe(true);
    await vi.waitFor(() => expect(native.matches(':modal')).toBe(true));
    expect(hasFocusWithin(content(page))).toBe(true);
  });

  test('is not closed by the cancel event of a file input inside', async () => {
    const page = await mount(basic('open', '<input type="file" aria-label="Photo" />'));

    get(page, 'input').dispatchEvent(new Event('cancel', { bubbles: true, cancelable: true }));
    await settle();

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });
});

describe('dialog focus', () => {
  const opened = async (inside: string) => {
    const page = await mount(basic('', inside));
    await click(openButton(page));
    return page;
  };

  test('goes to the element with autofocus', async () => {
    const page = await opened('<input aria-label="One" /><input aria-label="Two" autofocus />');

    expect(deepActiveElement()).toBe(get(page, '[aria-label="Two"]'));
  });

  test('goes to the control inside a shadcn-input with autofocus', async () => {
    const page = await opened('<input aria-label="One" /><shadcn-input aria-label="Two" autofocus></shadcn-input>');

    expect(deepActiveElement()).toBe(part(get(page, 'shadcn-input'), 'input'));
  });

  test('else to the first control, also one inside a shadow root', async () => {
    const page = await opened('<p>Intro</p><shadcn-input aria-label="Name"></shadcn-input><button>Save</button>');

    expect(deepActiveElement()).toBe(part(get(page, 'shadcn-input'), 'input'));
  });

  test('else to the panel', async () => {
    const page = await mount(basic('', '<p>Nothing to press.</p>').replace('<shadcn-dialog-content>', '<shadcn-dialog-content show-close-button="false">'));

    await click(openButton(page));

    expect(deepActiveElement()).toBe(part(content(page), 'content'));
  });

  test('Tab goes round inside, in both directions', async () => {
    const page = await opened('<shadcn-input aria-label="Name"></shadcn-input><shadcn-button>Save</shadcn-button>');
    const name = part(get(page, 'shadcn-input'), 'input');
    const save = part(get(page, 'shadcn-dialog-content > shadcn-button'), 'button');
    const close = part(part(content(page), 'close'), 'button');
    expect(deepActiveElement()).toBe(name);

    await press('{Tab}');
    expect(deepActiveElement()).toBe(save);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(close);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(name);
    await press('{Shift>}{Tab}{/Shift}');
    expect(deepActiveElement()).toBe(close);
  });

  test('the page behind cannot be focused', async () => {
    const page = await opened('<button>Save</button>');

    get(page, '#elsewhere').focus();

    expect(deepActiveElement()).not.toBe(get(page, '#elsewhere'));
  });

  test('form controls inside work from the keyboard', async () => {
    const page = await opened(`
      <form>
        <shadcn-input name="name" aria-label="Name"></shadcn-input>
        <shadcn-button type="submit">Save</shadcn-button>
      </form>
    `);
    const sent: string[] = [];
    get<HTMLFormElement>(page, 'form').addEventListener('submit', (event) => {
      event.preventDefault();
      sent.push(String(new FormData(event.target as HTMLFormElement).get('name')));
    });

    await userEvent.keyboard('Ada');
    await press('{Enter}');

    expect(sent).toEqual(['Ada']);
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });
});

describe('dialog events', () => {
  function record(element: Element) {
    const seen: OpenChangeDetail[] = [];
    element.addEventListener('dialog-open-change', (event) =>
      seen.push((event as CustomEvent<OpenChangeDetail>).detail),
    );
    return seen;
  }

  test('says why before each change a user makes', async () => {
    const page = await mount(basic('', '<shadcn-dialog-close><shadcn-button>Done</shadcn-button></shadcn-dialog-close>'));
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    const states: boolean[] = [];
    dialog.addEventListener('dialog-open-change', () => states.push(dialog.open));
    const seen = record(page);

    await click(openButton(page));
    await press('{Escape}');
    await closed(content(page));
    await click(openButton(page));
    await click(get(page, 'shadcn-dialog-close shadcn-button'));
    await closed(content(page));
    await click(openButton(page));
    await pressOverlay(content(page));

    expect(seen).toEqual([
      { open: true, reason: 'trigger-press' },
      { open: false, reason: 'escape-key' },
      { open: true, reason: 'trigger-press' },
      { open: false, reason: 'close-press' },
      { open: true, reason: 'trigger-press' },
      { open: false, reason: 'outside-press' },
    ]);
    // The state at the time of each event is the one before the change.
    expect(states).toEqual(seen.map((detail) => !detail.open));
  });

  test('preventDefault keeps the current state', async () => {
    const page = await mount(basic());
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    const refuse = (event: Event) => event.preventDefault();
    dialog.addEventListener('dialog-open-change', refuse);

    await click(openButton(page));
    expect(dialog.open).toBe(false);
    expect(isShown(content(page))).toBe(false);

    dialog.open = true;
    await settle();
    await press('{Escape}');
    await pressOverlay(content(page));
    await click(part(content(page), 'close'));

    expect(dialog.open).toBe(true);
    expect(isShown(content(page))).toBe(true);
  });

  test('is silent when a script opens or closes it', async () => {
    const page = await mount(basic());
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    const seen = record(page);
    const old = vi.fn();
    dialog.addEventListener('open', old);
    dialog.addEventListener('close', old);

    dialog.open = true;
    await settle();
    dialog.open = false;
    await closed(content(page));

    expect(seen).toEqual([]);
    expect(old).not.toHaveBeenCalled();
  });

  test('the old open and close events stay on the element that fired them', async () => {
    const page = await mount(nested);
    const outer: string[] = [];
    const inner: string[] = [];
    for (const type of ['open', 'close']) {
      get(page, '#outer').addEventListener(type, () => outer.push(type));
      get(page, '#inner').addEventListener(type, () => inner.push(type));
    }

    await click(get(page, '#inner shadcn-button'));
    await press('{Escape}');

    expect(inner).toEqual(['open', 'close']);
    expect(outer).toEqual([]);
  });
});

describe('dialog close buttons', () => {
  test('the footer is a padded band across the bottom of the panel, with the page reset loaded', async () => {
    const page = await mount(
      basic('open', '<shadcn-dialog-footer><shadcn-button>Save</shadcn-button></shadcn-dialog-footer>'),
    );
    const panel = part(content(page), 'content');
    await Promise.all(panel.getAnimations().map((animation) => animation.finished));
    const save = get(page, 'shadcn-dialog-footer shadcn-button').getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    const atLeftEdge = elementAt(box.x + 3, save.y + save.height / 2)!;

    // The band reaches the panel's edges, and keeps its own space around the button.
    expect((atLeftEdge.getRootNode() as ShadowRoot).host).toBe(get(page, 'shadcn-dialog-footer'));
    expect([box.right - save.right, box.bottom - save.bottom].map(Math.round)).toEqual([16, 16]);
  });

  test('has one in the corner by default, named Close', async () => {
    const page = await mount(basic('open'));

    expect(await accessibleNames(page, 'button')).toContain('Close');
    await click(part(content(page), 'close'));

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });

  test('can be renamed or turned off', async () => {
    const page = await mount(basic('open').replace('<shadcn-dialog-content>', '<shadcn-dialog-content close-label="Fermer">'));
    expect(await accessibleNames(page, 'button')).toContain('Fermer');

    content(page).setAttribute('show-close-button', 'false');
    await settle();

    expect(content(page).shadowRoot!.querySelector('[part="close"]')).toBeNull();
  });

  test('the footer can show one too', async () => {
    const page = await mount(
      basic('open', '<shadcn-dialog-footer show-close-button close-label="Dismiss"></shadcn-dialog-footer>'),
    );
    expect(await accessibleNames(page, 'button')).toContain('Dismiss');

    await click(part(get(page, 'shadcn-dialog-footer'), 'close'));

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });
});

describe('dialog triggers', () => {
  const controls = async (page: Element) =>
    (await accessibleNodes(page)).filter((node) => node.role === 'button' && node.name === 'Open');

  test('text alone makes the trigger the button, for pointer, Enter and Space', async () => {
    const page = await mount(basic().replace('<shadcn-button>Open</shadcn-button>', 'Open'));
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    const trigger = get(page, 'shadcn-dialog-trigger');
    expect(await controls(page)).toHaveLength(1);

    await press('{Tab}');
    expect(deepActiveElement()).toBe(trigger);
    for (const key of ['{Enter}', ' ']) {
      await press(key);
      expect(dialog.open).toBe(true);
      await press('{Escape}');
      await vi.waitFor(() => expect(deepActiveElement()).toBe(trigger));
    }
    await click(trigger);
    expect(dialog.open).toBe(true);
  });

  test('a control keeps the only Tab stop and carries the ARIA', async () => {
    const page = await mount(basic());
    const trigger = get(page, 'shadcn-dialog-trigger');

    await press('{Tab}');
    expect(deepActiveElement()).toBe(part(openButton(page), 'button'));
    expect(trigger.hasAttribute('tabindex')).toBe(false);
    expect(trigger.hasAttribute('role')).toBe(false);
    const [button, ...others] = await controls(page);
    expect(others).toEqual([]);
    // Firefox and WebKit leave `expanded` out when it is false.
    expect(button.expanded ?? false).toBe(false);
    expect(openButton(page).getAttribute('aria-haspopup')).toBe('dialog');

    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#elsewhere'));
  });

  test('says expanded while open', async () => {
    const page = await mount(basic());

    await click(openButton(page));

    expect(part(openButton(page), 'button').getAttribute('aria-expanded')).toBe('true');
  });

  test('follows a control that is added later', async () => {
    const page = await mount(basic().replace('<shadcn-button>Open</shadcn-button>', 'Open'));
    const trigger = get(page, 'shadcn-dialog-trigger');

    trigger.innerHTML = '<button type="button">Open</button>';
    await settle();

    expect(trigger.hasAttribute('tabindex')).toBe(false);
    expect(trigger.hasAttribute('role')).toBe(false);
    expect(get(page, 'button').getAttribute('aria-haspopup')).toBe('dialog');
    expect(await controls(page)).toHaveLength(1);
    await click(get(page, 'shadcn-dialog-trigger button'));
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
  });

  test.each([
    ['a disabled control', '<shadcn-button disabled>Open</shadcn-button>'],
    ['an aria-disabled control', '<button type="button" aria-disabled="true">Open</button>'],
  ])('does nothing for %s', async (_, control) => {
    const page = await mount(basic().replace('<shadcn-button>Open</shadcn-button>', control));
    const trigger = get(page, 'shadcn-dialog-trigger');

    await userEvent.click(trigger, { force: true });
    await settle();

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });

  test('a disabled text trigger is out of the Tab order', async () => {
    const page = await mount(
      basic().replace('<shadcn-dialog-trigger><shadcn-button>Open</shadcn-button>', '<shadcn-dialog-trigger disabled>Open'),
    );

    await press('{Tab}');

    expect(deepActiveElement()).toBe(get(page, '#elsewhere'));
    expect(await controls(page)).toMatchObject([{ disabled: true }]);
  });

  test('a close element with text alone is a button', async () => {
    const page = await mount(basic('open', '<shadcn-dialog-close>Done</shadcn-dialog-close>'));
    expect(deepActiveElement()).toBe(get(page, 'shadcn-dialog-close'));

    await press('{Enter}');

    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });
});

describe('dialog and the page', () => {
  const tall = '<div style="height: 3000px">Tall page</div>';
  const overflow = () => getComputedStyle(document.documentElement).overflow;

  test('the page does not scroll or move while open', async () => {
    const page = await mount(`${basic()}<p id="marker">Marker</p>${tall}`);
    const before = get(page, '#marker').getBoundingClientRect().left;

    await click(openButton(page));
    await userEvent.wheel(part(content(page), 'content'), { delta: { y: 400 } });
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(window.scrollY).toBe(0);
    expect(get(page, '#marker').getBoundingClientRect().left).toBe(before);
  });

  test.each([
    ['the last one opened closes first', ['#b', '#a']],
    ['the first one opened closes first', ['#a', '#b']],
  ])('scroll stays locked until both dialogs close, when %s', async (_, order) => {
    const two = ['a', 'b']
      .map((id) => `<shadcn-dialog id="${id}"><shadcn-dialog-content><button>${id}</button></shadcn-dialog-content></shadcn-dialog>`)
      .join('');
    const page = await mount(two + tall);
    document.documentElement.style.overflow = 'scroll';
    for (const id of ['#a', '#b']) {
      get<Dialog>(page, id).open = true;
      await settle();
    }
    expect(overflow()).toBe('hidden');

    get<Dialog>(page, order[0]).open = false;
    await closed(get(page, `${order[0]} shadcn-dialog-content`));
    expect(overflow()).toBe('hidden');
    get<Dialog>(page, order[1]).open = false;
    await closed(get(page, `${order[1]} shadcn-dialog-content`));

    expect(document.documentElement.style.overflow).toBe('scroll');
  });

  test('removing an open dialog unlocks the page and leaves Escape to the next layer', async () => {
    const page = await mount(nested);
    await click(get(page, '#inner shadcn-button'));

    get(page, '#inner').remove();
    await settle();
    expect(overflow()).toBe('hidden');
    await press('{Escape}');

    await closed(get(page, '#outer-content'));
    expect(overflow()).not.toBe('hidden');
  });

  test('removing the only open dialog unlocks the page', async () => {
    const page = await mount(basic('open'));

    get(page, 'shadcn-dialog').remove();
    await settle();

    expect(overflow()).not.toBe('hidden');
  });

  test('moving an open dialog leaves it modal and working', async () => {
    const page = await mount(`${basic('', '<input aria-label="One" /><input aria-label="Two" />')}<section></section>`);
    await click(openButton(page));
    get(page, '[aria-label="Two"]').focus();

    get(page, 'section').append(get(page, 'shadcn-dialog'));
    await settle();

    expect(nativeDialog(content(page)).matches(':modal')).toBe(true);
    expect(overflow()).toBe('hidden');
    expect(deepActiveElement()).toBe(get(page, '[aria-label="Two"]'));
    await press('{Escape}');
    await closed(content(page));
    expect(overflow()).not.toBe('hidden');
    expect(hasFocusWithin(openButton(page))).toBe(true);
  });

  test('plays its exit before it goes, and can be reopened meanwhile', async () => {
    const page = await mount(basic());
    const dialog = get<Dialog>(page, 'shadcn-dialog');
    await click(openButton(page));
    const panel = part(content(page), 'content');
    await vi.waitFor(() => expect(panel.getAnimations()).toHaveLength(0));

    dialog.open = false;
    await dialog.updateComplete;
    await (content(page) as Dialog).updateComplete;
    expect(isShown(content(page))).toBe(true);
    expect(panel.getAnimations().length).toBeGreaterThan(0);
    dialog.open = true;
    await new Promise((resolve) => setTimeout(resolve, 250));

    expect(isShown(content(page))).toBe(true);
    expect(isHittable(get(page, 'shadcn-dialog-title'))).toBe(true);
    expect(overflow()).toBe('hidden');
    expect(hasFocusWithin(content(page))).toBe(true);
    await press('{Escape}');
    await vi.waitFor(() => expect(hasFocusWithin(openButton(page))).toBe(true));
    expect(overflow()).not.toBe('hidden');
  });

  test.each([
    ['overflow: hidden', 'overflow: hidden; width: 40px; height: 40px; position: relative'],
    ['transformed', 'transform: translate(300px, 200px) scale(0.5); width: 100px'],
  ])('covers the viewport from inside an %s ancestor', async (_, style) => {
    const page = await mount(`<div style="${style}">${basic('open')}</div>`);
    const panel = part(content(page), 'content');
    await vi.waitFor(() => expect(panel.getAnimations()).toHaveLength(0));

    const box = panel.getBoundingClientRect();

    expect(box.x + box.width / 2).toBeCloseTo(document.documentElement.clientWidth / 2, 0);
    expect(box.y + box.height / 2).toBeCloseTo(window.innerHeight / 2, 0);
    expect(isHittable(get(page, 'shadcn-dialog-title'))).toBe(true);
  });

  test('a panel taller than the viewport can be scrolled to its end', async () => {
    const page = await mount(basic('open', `${tall}<button id="last">Last</button>`));

    get(page, '#last').focus();
    await settle();

    expect(isHittable(get(page, '#last'))).toBe(true);
  });

  test('old portal and overlay markup still works, with one overlay and no extra box', async () => {
    const page = await mount(`
      <shadcn-dialog>
        <shadcn-dialog-trigger><shadcn-button>Open</shadcn-button></shadcn-dialog-trigger>
        <shadcn-dialog-portal>
          <shadcn-dialog-overlay></shadcn-dialog-overlay>
          <shadcn-dialog-content><shadcn-dialog-title>Old</shadcn-dialog-title></shadcn-dialog-content>
        </shadcn-dialog-portal>
      </shadcn-dialog>
    `);

    await click(openButton(page));

    for (const tag of ['shadcn-dialog-portal', 'shadcn-dialog-overlay']) {
      expect(get(page, tag).getClientRects()).toHaveLength(0);
    }
    expect(isHittable(get(page, 'shadcn-dialog-title'))).toBe(true);
    await pressOverlay(content(page));
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(false);
  });

  test('has no axe violations, light or dark', async () => {
    const page = await mount(
      basic(
        'open',
        `<shadcn-dialog-header>
           <shadcn-dialog-description>Read <a href="#more">more</a>.</shadcn-dialog-description>
         </shadcn-dialog-header>
         <shadcn-input aria-label="Name"></shadcn-input>
         <shadcn-dialog-footer show-close-button><shadcn-button>Save</shadcn-button></shadcn-dialog-footer>`,
      ),
    );

    expect(await axeViolations(page)).toEqual([]);
  });
});
