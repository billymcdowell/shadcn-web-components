import { afterEach, describe, expect, test, vi } from 'vitest';
import { page as browser } from 'vitest/browser';
import {
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  elementAt,
  get,
  holdPointer,
  isHittable,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../drawer/index.js';
import '../dropdown-menu/index.js';
import '../popover/index.js';
import '../sheet/index.js';
import './index.js';
import { createToastManager, toast, type Toaster, type ToastOpenChangeDetail } from './index.js';

const sleep = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

afterEach(async () => {
  toast.dismiss();
  await settle();
});

async function host(attributes = '', around = (markup: string) => markup) {
  const page = await mount(around(`<shadcn-toaster ${attributes}></shadcn-toaster>`));
  return { page, toaster: get<Toaster>(page, 'shadcn-toaster') };
}

/** Where a toaster draws: its own shadow tree. */
const drawn = (toaster: Element) => [...toaster.shadowRoot!.querySelectorAll<HTMLElement>('shadcn-toast')];
const allToasters = () => [...document.querySelectorAll('shadcn-toaster, shadcn-sonner')];
const cards = () => allToasters().flatMap(drawn);
const titleOf = (card: Element) => card.querySelector('shadcn-toast-title')?.textContent ?? '';
const titles = () => cards().map(titleOf);
const card = (title: string) => {
  const found = cards().find((each) => titleOf(each) === title);
  if (!found) throw new Error(`No toast titled ${title}; there are ${titles().join(', ')}`);
  return found;
};
const content = (element: Element) => get<HTMLElement>(element, 'shadcn-toast-content');
/** The native button of a part that draws a `shadcn-button`. */
const nativeButton = (host: Element) => part(get(host.shadowRoot!, 'shadcn-button'), 'button');
const actionButton = (element: Element) => nativeButton(get(element, 'shadcn-toast-action'));
const closeButton = (element: Element) => nativeButton(get(element, 'shadcn-toast-close'));

/** What screen readers have been told, by how urgent. */
const told = (urgency: 'status' | 'alert') =>
  allToasters().flatMap((toaster) =>
    [...toaster.shadowRoot!.querySelectorAll(`[role="${urgency}"] > *`)].map((each) => each.textContent),
  );

/** Waits until the toasts have stopped moving. */
async function still(): Promise<void> {
  await settle();
  await expect.poll(() => cards().every((each) => !each.hasAttribute('data-starting'))).toBe(true);
  await Promise.all(
    cards().flatMap((each) =>
      each
        .getAnimations({ subtree: true })
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => {})),
    ),
  );
  await settle();
}

const middle = (element: Element) => {
  const box = element.getBoundingClientRect();
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

async function drag(element: Element, x: number, y: number, back?: { x: number; y: number }): Promise<void> {
  // Over the text, not over a button.
  const box = element.getBoundingClientRect();
  const from = [box.x + 30, box.y + box.height / 2];
  await movePointer(from[0], from[1]);
  await holdPointer(true);
  await movePointer(from[0] + x / 2, from[1] + y / 2);
  await movePointer(from[0] + x, from[1] + y);
  if (back) await movePointer(from[0] + back.x, from[1] + back.y);
  await holdPointer(false);
  await settle();
}

describe('toast()', () => {
  test('waits for a toaster', async () => {
    toast('Early', { description: 'Before the toaster' });

    await host();

    await expect.poll(titles).toEqual(['Early']);
    await expect.poll(() => told('status')).toEqual(['Early Before the toaster']);
  });

  test('takes the one object of current shadcn, with only a description', async () => {
    await host();

    const id = toast.add({ type: 'success', description: 'Event has been created.' });
    await settle();

    expect(cards()).toHaveLength(1);
    expect(cards()[0].querySelector('shadcn-toast-title')).toBeNull();
    expect(cards()[0].querySelector('shadcn-toast-description')?.textContent).toBe('Event has been created.');

    toast.update(id, { title: 'Done' });
    await expect.poll(titles).toEqual(['Done']);
    expect(cards()[0].querySelector('shadcn-toast-description')?.textContent).toBe('Event has been created.');

    toast.close(id);
    await expect.poll(cards).toHaveLength(0);
  });

  test('keeps a closed toast closed', async () => {
    await host();
    const id = toast('Gone');
    await settle();
    toast.close(id);
    await expect.poll(cards).toHaveLength(0);

    toast.update(id, { title: 'Back' });
    await settle();

    expect(cards()).toHaveLength(0);
  });

  test('does not bring back a toast closed while its promise was pending', async () => {
    await host();
    let resolve!: () => void;
    const id = toast.promise(new Promise<void>((each) => (resolve = each)), {
      loading: 'Saving',
      success: 'Saved',
      error: 'Failed',
    });
    await settle();
    toast.dismiss(id);
    await expect.poll(cards).toHaveLength(0);

    resolve();
    await sleep(50);
    await settle();

    expect(cards()).toHaveLength(0);
  });

  test('gives a loading toast a time once it is updated to something else', async () => {
    await host('timeout="100"');
    const id = toast.loading('Uploading');
    await still();

    toast.update(id, { type: 'success', title: 'Uploaded' });

    await expect.poll(cards, { timeout: 3000 }).toHaveLength(0);
  });

  test('takes objects for the states of a promise', async () => {
    await host();

    toast.promise(Promise.resolve('Event'), {
      loading: { title: 'Creating', description: 'One moment' },
      success: (name) => ({ description: `${name} created.` }),
      error: 'Could not create event.',
    });

    await expect.poll(() => cards()[0]?.querySelector('shadcn-toast-description')?.textContent).toBe('Event created.');
    expect(cards()[0].getAttribute('type')).toBe('success');
  });

  test('leaves a toast open after the button of actionProps', async () => {
    await host('expand');
    const onClick = vi.fn();
    const id = toast.add({ title: 'Created', actionProps: { children: 'Undo', onClick } });
    await still();

    await click(actionButton(card('Created')));
    expect(onClick).toHaveBeenCalledOnce();
    expect(titles()).toEqual(['Created']);

    toast.close(id);
    await expect.poll(cards).toHaveLength(0);
  });

  test('tells when it closes and when it has gone', async () => {
    await host();
    const calls: string[] = [];
    const id = toast('One', { onClose: () => calls.push('close'), onRemove: () => calls.push('remove') });
    await still();

    toast.close(id);
    expect(calls).toEqual(['close']);

    await expect.poll(() => calls).toEqual(['close', 'remove']);
  });

  test('shows an element of the page, which page styles reach', async () => {
    const style = document.createElement('style');
    style.textContent = '.invite { color: rgb(1, 2, 3); }';
    document.head.append(style);
    await host();
    const invite = document.createElement('div');
    invite.className = 'invite';
    invite.textContent = 'You are invited';

    toast(invite, { duration: Infinity });
    await still();

    await expect.poll(() => invite.getBoundingClientRect().height).toBeGreaterThan(0);
    expect(getComputedStyle(invite).color).toBe('rgb(1, 2, 3)');
    expect(isHittable(invite)).toBe(true);
    await expect.poll(() => told('status')).toEqual(['You are invited']);
    expect(cards()[0].getAttribute('aria-label')).toBe('You are invited');

    toast.dismiss();
    await expect.poll(() => invite.isConnected).toBe(false);
    style.remove();
  });

  test('closes a toast from a close button in its content', async () => {
    await host('close-button="false"');
    const own = document.createElement('div');
    own.innerHTML = '<p>Custom</p><shadcn-toast-close></shadcn-toast-close>';

    toast(own, { duration: Infinity });
    await still();
    await click(closeButton(own));

    await expect.poll(cards).toHaveLength(0);
  });

  test('has one of its own for a second toaster', async () => {
    const other = createToastManager();
    const { page } = await host();
    const second = document.createElement('shadcn-toaster');
    second.manager = other;
    second.position = 'top-left';
    page.append(second);
    await settle();
    const first = get<Toaster>(page, 'shadcn-toaster:not([position="top-left"])');

    toast('Main');
    other('Other');
    await settle();

    expect(drawn(first).map(titleOf)).toEqual(['Main']);
    expect(drawn(second).map(titleOf)).toEqual(['Other']);
    other.dismiss();
  });
});

describe('shadcn-toaster', () => {
  test('is named, and each toast is a dialog named by its text', async () => {
    const { toaster } = await host();

    toast('Event created', { description: 'Sunday at 9:00' });
    toast.add({ description: 'Only a description' });
    await still();

    // Not the host: Playwright's own computation skips a `display: contents` host in Firefox and WebKit.
    const nodes = await accessibleNodes(part(toaster, 'viewport'));
    expect(nodes.find((node) => node.role === 'region')?.name).toBe('Notifications');
    expect(nodes.filter((node) => node.role === 'dialog').map((node) => [node.name, node.description ?? ''])).toEqual([
      ['Only a description', ''],
      ['Event created', 'Sunday at 9:00'],
    ]);
    expect(nodes.filter((node) => node.role === 'button').map((node) => node.name)).toEqual([
      'Close toast',
      'Close toast',
    ]);
  });

  test('takes other names', async () => {
    const { toaster } = await host('aria-label="Messages" close-label="Hide"');

    toast('One');
    await still();

    const nodes = await accessibleNodes(part(toaster, 'viewport'));
    expect(nodes.find((node) => node.role === 'region')?.name).toBe('Messages');
    expect(nodes.find((node) => node.role === 'button')?.name).toBe('Hide');
  });

  test('has no axe violations, with every type, with and without rich colors', async () => {
    for (const attributes of ['expand limit="10"', 'expand limit="10" rich-colors']) {
      const { page } = await host(attributes);
      toast('Plain', { description: 'With a description', action: { label: 'Undo', onClick: () => {} } });
      toast.success('Success', { description: 'Saved' });
      toast.info('Info');
      toast.warning('Warning', { cancel: { label: 'Not now', onClick: () => {} } });
      toast.error('Error', { description: 'It failed' });
      toast.loading('Loading');
      await still();

      expect(await axeViolations(page)).toEqual([]);

      toast.dismiss();
      await expect.poll(cards).toHaveLength(0);
      page.remove();
    }
  });

  test('draws an icon for each status, and none for a plain one', async () => {
    await host('expand limit="10"');
    toast('plain');
    toast.success('success');
    toast.info('info');
    toast.warning('warning');
    toast.error('error');
    toast.loading('loading');
    await still();

    const icon = (title: string) => content(card(title)).shadowRoot!.querySelector('[part="icon"] svg');
    expect(icon('plain')).toBeNull();
    const shapes = ['success', 'info', 'warning', 'error', 'loading'].map((title) => icon(title)?.innerHTML);
    expect(shapes.every(Boolean)).toBe(true);
    expect(new Set(shapes).size).toBe(5);
  });

  test('turns the close buttons off, except where a toast asks', async () => {
    await host('close-button="false" expand');

    toast('Without');
    toast('With', { closeButton: true });
    await still();

    expect(card('Without').querySelector('shadcn-toast-close')).toBeNull();
    expect(card('With').querySelector('shadcn-toast-close')).not.toBeNull();
  });

  test('lets a listener keep a toast the user closes', async () => {
    const { page } = await host('expand');
    const heard: ToastOpenChangeDetail[] = [];
    let refuse = true;
    page.addEventListener('toast-open-change', (event) => {
      heard.push((event as CustomEvent<ToastOpenChangeDetail>).detail);
      if (refuse) event.preventDefault();
    });
    const onDismiss = vi.fn();
    const id = toast('Keep me', { onDismiss });
    await still();

    await click(closeButton(card('Keep me')));

    expect(heard).toEqual([{ open: false, reason: 'close-press', id }]);
    expect(titles()).toEqual(['Keep me']);
    expect(onDismiss).not.toHaveBeenCalled();

    refuse = false;
    await click(closeButton(card('Keep me')));
    await expect.poll(cards).toHaveLength(0);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  test('fires nothing when a script closes a toast', async () => {
    const { page } = await host();
    const heard = vi.fn();
    page.addEventListener('toast-open-change', heard);
    const id = toast('One');
    await still();

    toast.dismiss(id);
    await expect.poll(cards).toHaveLength(0);

    expect(heard).not.toHaveBeenCalled();
  });

  test('shows one toaster’s worth with two on the page', async () => {
    const page = await mount('<shadcn-toaster></shadcn-toaster><shadcn-toaster></shadcn-toaster>');

    toast('Once');
    await still();

    expect(titles()).toEqual(['Once']);
    await expect.poll(() => told('status')).toEqual(['Once']);

    page.querySelector('shadcn-toaster')!.remove();
    await still();
    expect(titles()).toEqual(['Once']);
  });

  test.each([0, Infinity, 2 ** 31, Number.MAX_SAFE_INTEGER])('stays open with a duration of %d', async (duration) => {
    await host();
    toast('Stays', { duration });
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(titles()).toEqual(['Stays']);
  });

  test('stops listening once it has left the page', async () => {
    const { page, toaster } = await host('', (markup) => `<button>Before</button>${markup}`);
    toast('Stays', { duration: Infinity });
    await still();
    toaster.remove();
    await settle();
    get<HTMLButtonElement>(page, 'button').focus();
    const key = new KeyboardEvent('keydown', { key: 'F6', bubbles: true, cancelable: true });

    document.body.dispatchEvent(key);

    expect(key.defaultPrevented).toBe(false);
    expect(deepActiveElement()).toBe(get(page, 'button'));
  });

  test('times the open toasts again when its timeout changes', async () => {
    const { toaster } = await host('timeout="60000"');
    toast('Default');
    toast('Own', { duration: 60_000 });
    await still();

    toaster.timeout = 100;

    await expect.poll(titles, { timeout: 3000 }).toEqual(['Own']);
  });

  test('keeps the toasts while it is off the page', async () => {
    const { page, toaster } = await host();
    toast('Stays', { duration: Infinity });
    await still();

    toaster.remove();
    await settle();
    page.append(toaster);
    await still();

    expect(titles()).toEqual(['Stays']);
  });
});

describe('the parts on their own', () => {
  const card = `
    <shadcn-toast type="success">
      <shadcn-toast-content>
        <shadcn-toast-title>Saved</shadcn-toast-title>
        <shadcn-toast-description>All changes are stored.</shadcn-toast-description>
        <shadcn-toast-action>Undo</shadcn-toast-action>
        <shadcn-toast-close></shadcn-toast-close>
      </shadcn-toast-content>
    </shadcn-toast>`;

  test('make a named card, in the page', async () => {
    const page = await mount(card);
    const element = get(page, 'shadcn-toast');

    const nodes = await accessibleNodes(page);
    expect(nodes.find((node) => node.role === 'dialog')).toMatchObject({
      name: 'Saved',
      description: 'All changes are stored.',
    });
    expect(nodes.filter((node) => node.role === 'button').map((node) => node.name)).toEqual(['Undo', 'Close toast']);
    expect(getComputedStyle(element).position).toBe('relative');
    const [title, action, close] = [get(element, 'shadcn-toast-title'), actionButton(element), closeButton(element)].map(
      (each) => each.getBoundingClientRect(),
    );
    expect(action.left).toBeGreaterThan(title.right - 1);
    expect(close.left).toBeGreaterThan(action.right - 1);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('are hidden by their close button, which a listener can refuse', async () => {
    const page = await mount(card);
    const element = get(page, 'shadcn-toast');
    let refuse = true;
    page.addEventListener('toast-open-change', (event) => refuse && event.preventDefault());

    await click(closeButton(element));
    expect(element.checkVisibility()).toBe(true);

    refuse = false;
    await click(closeButton(element));
    expect(element.checkVisibility()).toBe(false);
  });

  test('keep a name the page gives', async () => {
    const page = await mount('<shadcn-toast aria-label="Mine"><shadcn-toast-content>Text</shadcn-toast-content></shadcn-toast>');

    expect((await accessibleNodes(page)).find((node) => node.role === 'dialog')?.name).toBe('Mine');
  });
});

describe('announcements', () => {
  test('are polite, at once for errors, and made once', async () => {
    await host();

    const id = toast.loading('Uploading');
    await expect.poll(() => told('status')).toEqual(['Uploading']);
    expect(told('alert')).toEqual([]);

    toast.update(id, { duration: 60_000 });
    toast.success('Uploaded', { id });
    toast.error('Could not share', { description: 'Try again' });

    await expect.poll(() => told('status')).toEqual(['Uploading', 'Uploaded']);
    await expect.poll(() => told('alert')).toEqual(['Could not share Try again']);
    await sleep(300);
    expect([...told('status'), ...told('alert')]).toHaveLength(3);
  });

  test('take the priority the toast says', async () => {
    await host();

    toast.add({ title: 'Now', priority: 'high' });
    toast.error('Later', { priority: 'low' });

    await expect.poll(() => told('alert')).toEqual(['Now']);
    await expect.poll(() => told('status')).toEqual(['Later']);
    await still();
    expect(card('Now').getAttribute('role')).toBe('alertdialog');
  });
});

describe('the stack', () => {
  test('lies closed with the newest in front and whole', async () => {
    await host();
    toast('One', { description: 'With more lines to be taller' });
    await still();
    toast('Two');
    toast('Three');
    await still();

    const [three, two, one] = [card('Three'), card('Two'), card('One')].map((each) => each.getBoundingClientRect());

    // Smaller by a tenth each step back, and showing 12px above the one in front.
    expect(two.width / three.width).toBeCloseTo(0.9, 2);
    expect(one.width / three.width).toBeCloseTo(0.8, 2);
    expect(three.top - two.top).toBeCloseTo(12, 0);
    expect(two.top - one.top).toBeCloseTo(12, 0);
    expect(two.height / 0.9).toBeCloseTo(three.height, 0);
    expect(getComputedStyle(content(card('Two'))).opacity).toBe('0');
    expect(getComputedStyle(content(card('Three'))).opacity).toBe('1');
  });

  test('opens while the pointer is on it, with 12px between', async () => {
    await host();
    toast('One', { duration: Infinity });
    toast('Two', { duration: Infinity });
    await still();

    await movePointer(...middle(card('Two')));
    await still();

    const two = card('Two').getBoundingClientRect();
    const one = card('One').getBoundingClientRect();
    expect(one.width).toBeCloseTo(two.width, 0);
    expect(two.top - one.bottom).toBeCloseTo(12, 0);
    expect(getComputedStyle(content(card('One'))).opacity).toBe('1');

    // Across the gap between them, it stays open.
    await movePointer(two.x + two.width / 2, two.top - 6);
    await still();
    expect(card('One').getBoundingClientRect().width).toBeCloseTo(two.width, 0);

    await movePointer(1, 1);
    await still();
    expect(card('One').getBoundingClientRect().width).toBeLessThan(two.width);
  });

  test('goes downwards from the top edge', async () => {
    await host('position="top-right"');
    toast('One');
    toast('Two');
    await still();

    const front = card('Two').getBoundingClientRect();
    expect(front.top).toBeCloseTo(16, 0);
    expect(card('One').getBoundingClientRect().bottom - front.bottom).toBeCloseTo(12, 0);
  });

  test('sits 16px from the corner and is 24rem wide, or the window less 16px each side', async () => {
    await host();
    // Resized with a toaster there: WebKit keeps a stale media query in a sheet nothing uses.
    await browser.viewport(800, 600);
    toast('One');
    await still();

    let box = card('One').getBoundingClientRect();
    expect([box.width, 800 - box.right, 600 - box.bottom].map(Math.round)).toEqual([384, 16, 16]);

    await browser.viewport(360, 600);
    await still();
    box = card('One').getBoundingClientRect();
    expect([box.width, box.left].map(Math.round)).toEqual([328, 16]);
    await browser.viewport(414, 896);
  });

  test('shows no more than the limit, and brings the next up', async () => {
    await host('limit="2" expand');
    toast('One');
    toast('Two');
    const id = toast('Three');
    await still();

    expect(getComputedStyle(card('One')).opacity).toBe('0');
    expect(card('One').inert).toBe(true);

    toast.dismiss(id);
    await expect.poll(titles).toEqual(['Two', 'One']);
    await still();
    expect(getComputedStyle(card('One')).opacity).toBe('1');
    expect(card('One').inert).toBe(false);
  });

  test('mirrors its contents right to left', async () => {
    await mount('<div dir="rtl"><shadcn-toaster></shadcn-toaster></div>');
    toast.success('عنوان');
    await still();

    const element = card('عنوان');
    const box = element.getBoundingClientRect();
    const icon = content(element).shadowRoot!.querySelector('[part="icon"]')!.getBoundingClientRect();
    expect(icon.left).toBeGreaterThan(box.left + box.width / 2);
    expect(closeButton(element).getBoundingClientRect().right).toBeLessThan(box.left + box.width / 2);
  });

  test('is not clipped by a parent', async () => {
    await host('', (markup) => `<div style="overflow: hidden; width: 10px; height: 10px; transform: scale(1)">${markup}</div>`);
    toast('Free');
    await still();

    expect(isHittable(card('Free').querySelector('shadcn-toast-title')!)).toBe(true);
  });

  test('takes the theme of the page', async () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    await host();
    toast('Dark');
    await still();

    const probe = document.createElement('div');
    probe.style.background = 'var(--popover)';
    document.body.append(probe);
    expect(getComputedStyle(card('Dark')).backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
    probe.remove();
  });
});

describe('timers', () => {
  async function held() {
    toast('Held', { duration: Infinity });
    await still();
  }

  test('stop while the keyboard is on the toasts', async () => {
    await host();
    await held();
    await press('{F6}');

    toast('Short', { duration: 100 });
    await sleep(500);
    expect(titles().sort()).toEqual(['Held', 'Short']);

    await press('{F6}');
    await expect.poll(titles, { timeout: 3000 }).toEqual(['Held']);
  });

  test('stop while the page is hidden', async () => {
    await host();
    await held();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));

    toast('Short', { duration: 100 });
    await sleep(500);
    expect(titles().sort()).toEqual(['Held', 'Short']);

    visibility.mockRestore();
    document.dispatchEvent(new Event('visibilitychange'));
    await expect.poll(titles, { timeout: 3000 }).toEqual(['Held']);
  });

  test('stop while the window is not in use', async () => {
    await host();
    await held();
    window.dispatchEvent(new FocusEvent('blur'));

    toast('Short', { duration: 100 });
    await sleep(500);
    expect(titles().sort()).toEqual(['Held', 'Short']);

    window.dispatchEvent(new FocusEvent('focus'));
    await expect.poll(titles, { timeout: 3000 }).toEqual(['Held']);
  });

  test('go on from where they stopped', async () => {
    await host();
    const started = Date.now();
    toast('Short', { duration: 1500 });
    await still();
    await sleep(Math.max(0, 900 - (Date.now() - started)));

    window.dispatchEvent(new FocusEvent('blur'));
    await sleep(1000);
    expect(titles()).toEqual(['Short']);
    const resumed = Date.now();
    window.dispatchEvent(new FocusEvent('focus'));

    await expect.poll(titles, { timeout: 3000, interval: 20 }).toEqual([]);
    // What was left, not the whole time again.
    expect(Date.now() - resumed).toBeLessThan(1400);
  });
});

describe('the keyboard', () => {
  async function three() {
    const { page, toaster } = await host('', (markup) => `<button id="before">Before</button>${markup}<button>After</button>`);
    toast('One', { duration: Infinity });
    toast('Two', { duration: Infinity });
    toast('Three', { duration: Infinity });
    await still();
    const before = get<HTMLButtonElement>(page, '#before');
    before.focus();
    return { page, toaster, before };
  }
  const focusedTitle = () => {
    const active = deepActiveElement();
    return active?.localName === 'shadcn-toast' ? titleOf(active) : undefined;
  };

  test('goes to the toasts with F6, through them with Tab, and back', async () => {
    const { toaster, before } = await three();

    await press('{F6}');
    expect(toaster.shadowRoot!.activeElement).toBe(part(toaster, 'viewport'));

    await press('{Tab}');
    expect(focusedTitle()).toBe('Three');

    await press('{Shift>}{Tab}{/Shift}');
    expect(deepActiveElement()).toBe(before);

    await press('{F6}');
    await press('{F6}');
    expect(deepActiveElement()).toBe(before);
  });

  test('goes back into a shadow root', async () => {
    const page = await mount('<shadcn-toaster></shadcn-toaster><div class="app"></div>');
    const root = get(page, '.app').attachShadow({ mode: 'open' });
    root.innerHTML = '<button id="save">Save</button><button>Next</button>';
    const save = get(root, '#save');
    toast('Saved', { duration: Infinity });
    await still();

    save.focus();
    await press('{F6}');
    await press('{F6}');
    expect(deepActiveElement()).toBe(save);

    await press('{F6}');
    await press('{Tab}');
    await press('{Escape}');
    expect(deepActiveElement()).toBe(save);
  });

  test('goes back to the control that Tab left, in a shadow root', async () => {
    const page = await mount('<div class="app"></div><shadcn-toaster></shadcn-toaster>');
    const root = get(page, '.app').attachShadow({ mode: 'open' });
    root.innerHTML = '<button>Save</button><button tabindex="-1">Skipped</button>';
    toast('Saved', { duration: Infinity });
    await still();

    const save = get(root, 'button');
    save.focus();
    await press('{Tab}');
    expect(focusedTitle()).toBe('Saved');
    await press('{Escape}');
    await vi.waitFor(() => expect(deepActiveElement()).toBe(save));
  });

  test('goes back after the last toast', async () => {
    const { before } = await three();

    await press('{F6}');
    for (let count = 0; count < 6; count += 1) await press('{Tab}');
    await press('{Tab}');

    expect(deepActiveElement()).toBe(before);
  });

  test('closes a focused toast with Escape, and focuses the next', async () => {
    const { before } = await three();
    await press('{F6}');
    await press('{Tab}');

    await press('{Escape}');
    expect(focusedTitle()).toBe('Two');
    await expect.poll(titles).toEqual(['Two', 'One']);

    await press('{Escape}');
    expect(focusedTitle()).toBe('One');

    await press('{Escape}');
    expect(deepActiveElement()).toBe(before);
    await expect.poll(cards).toHaveLength(0);
  });

  test('closes with the close button, and focuses the next', async () => {
    await three();
    await press('{F6}');
    await press('{Tab}');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(closeButton(card('Three')));

    await press('{Enter}');

    expect(focusedTitle()).toBe('Two');
    await expect.poll(titles).toEqual(['Two', 'One']);
  });

  test('focuses the one before when the last is closed', async () => {
    await three();
    await press('{F6}');
    for (let count = 0; count < 5; count += 1) await press('{Tab}');
    expect(focusedTitle()).toBe('One');

    await press('{Escape}');

    expect(focusedTitle()).toBe('Two');
  });

  test('goes back when a script closes the toasts it is on', async () => {
    const { before } = await three();
    await press('{F6}');
    await press('{Tab}');

    toast.dismiss();
    await settle();

    await expect.poll(deepActiveElement).toBe(before);
  });

  test('leaves focus where it was when the pointer closes a toast', async () => {
    const { before } = await three();

    await click(closeButton(card('Three')));

    await expect.poll(deepActiveElement).toSatisfy((active) => active === before || active === document.body);
    await expect.poll(titles).toEqual(['Two', 'One']);
    expect(deepActiveElement()).toBe(before);
  });
});

describe('swiping', () => {
  async function one(attributes = '') {
    // Away from the edges of the window: Firefox loses a mouse that leaves it.
    const rendered = await host(`${attributes} style="--toast-offset: 10rem"`);
    const onDismiss = vi.fn();
    toast('Swipe me', { duration: Infinity, onDismiss });
    await still();
    return { ...rendered, onDismiss };
  }

  test.each([
    ['right', 100, 0],
    ['down', 0, 100],
  ])('closes it %s, towards the edge it is at', async (_, x, y) => {
    const { onDismiss, page } = await one();
    const heard: string[] = [];
    page.addEventListener('toast-open-change', (event) => heard.push((event as CustomEvent).detail.reason));

    await drag(card('Swipe me'), x, y);

    await expect.poll(cards).toHaveLength(0);
    expect(heard).toEqual(['swipe']);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  test.each([
    ['not far enough', 30, 0],
    ['the wrong way', -150, 0],
  ])('comes back when swiped %s', async (_, x, y) => {
    const { onDismiss } = await one();
    const from = card('Swipe me').getBoundingClientRect();

    await drag(card('Swipe me'), x, y);
    await still();

    expect(onDismiss).not.toHaveBeenCalled();
    await expect.poll(() => card('Swipe me').getBoundingClientRect().left).toBeCloseTo(from.left, 0);
  });

  test('comes back when swiped out and back again', async () => {
    const { onDismiss } = await one();

    await drag(card('Swipe me'), 120, 0, { x: 60, y: 0 });
    await still();

    expect(onDismiss).not.toHaveBeenCalled();
    expect(titles()).toEqual(['Swipe me']);
  });

  test('goes upwards and left at the top left', async () => {
    await one('position="top-left"');

    await drag(card('Swipe me'), 0, -60);

    await expect.poll(cards).toHaveLength(0);
  });

  test('comes back when a listener refuses', async () => {
    const { page, onDismiss } = await one();
    page.addEventListener('toast-open-change', (event) => event.preventDefault());
    const from = card('Swipe me').getBoundingClientRect();

    await drag(card('Swipe me'), 100, 0);
    await still();

    expect(onDismiss).not.toHaveBeenCalled();
    await expect.poll(() => card('Swipe me').getBoundingClientRect().left).toBeCloseTo(from.left, 0);
  });

  test.runIf(navigator.userAgent.includes('Chrome'))('closes it with a finger', async () => {
    const { onDismiss } = await one();
    const { cdp } = await import('vitest/browser');
    const box = card('Swipe me').getBoundingClientRect();
    const frame = window.frameElement!.getBoundingClientRect();
    const scale = frame.width / window.innerWidth;
    const at = (x: number) => ({ x: frame.x + (box.x + x) * scale, y: frame.y + (box.y + box.height / 2) * scale });
    const session = cdp() as unknown as { send(method: string, params: unknown): Promise<void> };

    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(30)] });
    for (const x of [60, 90, 130, 170]) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(x)] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await settle();

    await expect.poll(() => onDismiss.mock.calls.length).toBe(1);
    await expect.poll(cards).toHaveLength(0);
  });
});

describe('with a modal open', () => {
  const dialog = `
    <shadcn-toaster></shadcn-toaster>
    <shadcn-dialog>
      <shadcn-dialog-trigger><shadcn-button>Open</shadcn-button></shadcn-dialog-trigger>
      <shadcn-dialog-content>
        <shadcn-dialog-title>Settings</shadcn-dialog-title>
        <shadcn-button id="inside">Inside</shadcn-button>
      </shadcn-dialog-content>
    </shadcn-dialog>`;

  async function opened() {
    const page = await mount(dialog);
    const root = get<HTMLElement & { open: boolean }>(page, 'shadcn-dialog');
    root.open = true;
    await settle();
    return { page, root };
  }
  /** The card with that title, wherever it is drawn. */
  const everywhere = () => [...document.querySelectorAll('shadcn-toaster')].flatMap(drawn);
  const visibleCard = async (title: string) => {
    await still();
    const found = everywhere().find((each) => titleOf(each) === title)!;
    await expect.poll(() => isHittable(get(found, 'shadcn-toast-title'))).toBe(true);
    return found;
  };

  test('shows the toast where it can be seen and pressed, and keeps the dialog', async () => {
    const { root } = await opened();
    const onClick = vi.fn();

    toast('In the dialog', { action: { label: 'Undo', onClick } });
    const element = await visibleCard('In the dialog');

    expect(everywhere()).toHaveLength(1);
    await click(get(element, 'shadcn-toast-title'));
    expect(root.open).toBe(true);
    await click(actionButton(element));
    expect(onClick).toHaveBeenCalledOnce();
    expect(root.open).toBe(true);
    await expect.poll(everywhere).toHaveLength(0);
    expect(root.open).toBe(true);
  });

  test('is in the accessibility tree and is announced there, once', async () => {
    const { page } = await opened();

    toast('Heard');
    await visibleCard('Heard');

    const inside = get(page, 'shadcn-dialog-content');
    const nodes = await accessibleNodes(part(get(inside, 'shadcn-toaster'), 'viewport'));
    expect(nodes.filter((node) => node.role === 'dialog').map((node) => node.name)).toContain('Heard');
    const heard = () =>
      [...document.querySelectorAll('shadcn-toaster')].flatMap((toaster) =>
        [...toaster.shadowRoot!.querySelectorAll('[role="status"] > *')].map((each) => [
          each.textContent,
          toaster.closest('shadcn-dialog-content') !== null,
        ]),
      );
    await expect.poll(heard).toEqual([['Heard', true]]);
  });

  test('moves a toast that is there into the dialog and out again', async () => {
    const page = await mount(dialog);
    const root = get<HTMLElement & { open: boolean }>(page, 'shadcn-dialog');
    toast('Before', { duration: Infinity });
    await visibleCard('Before');
    await expect.poll(() => told('status')).toEqual(['Before']);

    root.open = true;
    await visibleCard('Before');
    expect(everywhere()).toHaveLength(1);

    root.open = false;
    await expect.poll(() => document.querySelectorAll('shadcn-toaster').length).toBe(1);
    await visibleCard('Before');
    // Said when it was new, and not again for moving.
    await sleep(300);
    expect(told('status')).toEqual(['Before']);
  });

  test('keeps page styles for its parts', async () => {
    const style = document.createElement('style');
    style.textContent = 'shadcn-toaster.mine::part(title) { letter-spacing: 3px; }';
    document.head.append(style);
    const { page } = await opened();
    get(page, 'shadcn-toaster').classList.add('mine');

    toast('Styled');
    const element = await visibleCard('Styled');

    expect(getComputedStyle(get(element, 'shadcn-toast-title')).letterSpacing).toBe('3px');
    style.remove();
  });

  test('listens once to a native dialog, however many toasts it shows', async () => {
    const page = await mount('<shadcn-toaster></shadcn-toaster><dialog>Native</dialog>');
    const dialog = get<HTMLDialogElement>(page, 'dialog');
    const listeners = new Set<unknown>();
    const listen = dialog.addEventListener.bind(dialog);
    dialog.addEventListener = (type: string, listener: EventListener, options?: AddEventListenerOptions) => {
      if (type === 'close') listeners.add(listener);
      listen(type, listener, options);
    };
    dialog.showModal();
    for (const title of ['One', 'Two', 'Three']) {
      toast(title, { duration: Infinity });
      await settle();
    }
    expect(drawn(get(dialog, 'shadcn-toaster'))).toHaveLength(3);
    expect(listeners.size).toBe(1);
    dialog.close();
  });

  test.for(['focus in it', 'focus nowhere'])('goes into a native dialog in a shadow root, with %s', async (where) => {
    const page = await mount('<shadcn-toaster></shadcn-toaster><div id="app"></div>');
    const root = get(page, '#app').attachShadow({ mode: 'open' });
    root.innerHTML = '<div></div>';
    const inner = root.querySelector('div')!.attachShadow({ mode: 'open' });
    inner.innerHTML = '<dialog><button>Save</button></dialog>';
    const dialog = inner.querySelector('dialog')!;
    dialog.showModal();
    if (where === 'focus nowhere') (deepActiveElement() as HTMLElement).blur();
    const onClick = vi.fn();
    toast('Not saved', { action: { label: 'Retry', onClick }, duration: Infinity });
    await vi.waitFor(() => expect(dialog.querySelector('shadcn-toaster')).not.toBeNull());
    await settle();

    await click(actionButton(drawn(get(dialog, 'shadcn-toaster'))[0]));
    expect(onClick).toHaveBeenCalledOnce();
    dialog.close();
    await vi.waitFor(() => expect(dialog.querySelector('shadcn-toaster')).toBeNull());
  });

  test('gives focus back to the dialog after a press on its text and then on the action', async () => {
    const { page } = await opened();
    toast('Saved', { action: { label: 'Undo', onClick() {} }, duration: Infinity });
    const element = await visibleCard('Saved');
    const content = get(page, 'shadcn-dialog-content');
    await click(get(page, 'shadcn-dialog-title'));
    expect(deepActiveElement()).toBe(part(content, 'content'));

    await click(actionButton(element));
    await vi.waitFor(() => expect(cards()).toHaveLength(0));
    expect(deepActiveElement()).toBe(part(content, 'content'));
  });

  test('is reached with F6, and Escape closes the toast before the dialog', async () => {
    const { page, root } = await opened();
    toast('First', { duration: Infinity });
    await visibleCard('First');
    const inside = get(page, '#inside');
    inside.focus();

    await press('{F6}');
    await press('{Tab}');
    expect(deepActiveElement()?.localName).toBe('shadcn-toast');

    await press('{Escape}');

    expect(root.open).toBe(true);
    await expect.poll(everywhere).toHaveLength(0);
    expect(document.activeElement).toBe(inside);
  });

  test('keeps a swipe inside the dialog from closing it', async () => {
    const { root } = await opened();
    toast('Swipe', { duration: Infinity });
    const element = await visibleCard('Swipe');

    await drag(element, 100, 0);

    await expect.poll(everywhere).toHaveLength(0);
    expect(root.open).toBe(true);
  });

  test('follows the topmost of two dialogs', async () => {
    const page = await mount(`
      <shadcn-toaster></shadcn-toaster>
      <shadcn-dialog open><shadcn-dialog-content>
        <shadcn-dialog-title>Outer</shadcn-dialog-title>
        <shadcn-dialog><shadcn-dialog-content id="second">
          <shadcn-dialog-title>Inner</shadcn-dialog-title>
        </shadcn-dialog-content></shadcn-dialog>
      </shadcn-dialog-content></shadcn-dialog>`);
    const inner = page.querySelectorAll<HTMLElement & { open: boolean }>('shadcn-dialog')[1];
    toast('Nested', { duration: Infinity });
    await visibleCard('Nested');

    inner.open = true;
    await visibleCard('Nested');
    expect(document.querySelector('#second > shadcn-toaster')).not.toBeNull();

    inner.open = false;
    await expect.poll(() => document.querySelector('#second > shadcn-toaster')).toBeNull();
    await visibleCard('Nested');
  });

  test('is shown inside a sheet and a drawer too', async () => {
    for (const tag of ['sheet', 'drawer']) {
      const page = await mount(`
        <shadcn-toaster></shadcn-toaster>
        <shadcn-${tag} open><shadcn-${tag}-content>
          <shadcn-${tag}-title>Panel</shadcn-${tag}-title>
        </shadcn-${tag}-content></shadcn-${tag}>`);

      toast(tag, { duration: Infinity });
      const element = await visibleCard(tag);
      await click(closeButton(element));

      await expect.poll(everywhere).toHaveLength(0);
      expect(get<HTMLElement & { open: boolean }>(page, `shadcn-${tag}`).open).toBe(true);
      page.remove();
      await settle();
    }
  });

  test('works with a native dialog of the page', async () => {
    const page = await mount('<shadcn-toaster></shadcn-toaster><dialog><button>Close</button></dialog>');
    const native = get<HTMLDialogElement>(page, 'dialog');
    native.showModal();

    toast('Native', { duration: Infinity });
    await visibleCard('Native');

    native.close();
    await expect.poll(() => native.querySelector('shadcn-toaster')).toBeNull();
    await visibleCard('Native');
  });
});

describe('with something floating open', () => {
  test.each([
    [
      'popover',
      `<shadcn-popover><shadcn-popover-trigger><shadcn-button>Open</shadcn-button></shadcn-popover-trigger>
       <shadcn-popover-content><shadcn-button>Inside</shadcn-button></shadcn-popover-content></shadcn-popover>`,
    ],
    [
      'dropdown menu',
      `<shadcn-dropdown-menu><shadcn-dropdown-menu-trigger><shadcn-button>Open</shadcn-button></shadcn-dropdown-menu-trigger>
       <shadcn-dropdown-menu-content><shadcn-dropdown-menu-item>Item</shadcn-dropdown-menu-item></shadcn-dropdown-menu-content></shadcn-dropdown-menu>`,
    ],
  ])('pressing a toast does not close a %s', async (name, markup) => {
    const page = await mount(`<shadcn-toaster></shadcn-toaster>${markup}`);
    const root = page.lastElementChild as HTMLElement & { open: boolean };
    toast('Press me', { duration: Infinity });
    await still();
    await click(get(root, 'shadcn-button'));
    expect(root.open, name).toBe(true);

    await click(get(card('Press me'), 'shadcn-toast-title'));
    expect(root.open).toBe(true);

    await click(closeButton(card('Press me')));
    await expect.poll(cards).toHaveLength(0);
    expect(root.open).toBe(true);
  });

  test('a new toast is on top of what opened before it', async () => {
    const page = await mount(`
      <shadcn-toaster></shadcn-toaster>
      <div popover="manual" style="position: fixed; inset: 0; width: 100vw; height: 100vh; margin: 0"></div>
      <shadcn-popover><shadcn-popover-trigger><shadcn-button>Open</shadcn-button></shadcn-popover-trigger>
      <shadcn-popover-content>Content</shadcn-popover-content></shadcn-popover>`);
    toast('First', { duration: Infinity });
    await still();
    get<HTMLElement & { open: boolean }>(page, 'shadcn-popover').open = true;
    get<HTMLElement>(page, '[popover]').showPopover();
    await settle();
    expect(elementAt(...middle(card('First')))?.getAttribute('popover')).toBe('manual');

    toast('Second', { duration: Infinity });
    await still();

    expect(isHittable(get(card('Second'), 'shadcn-toast-title'))).toBe(true);
  });
});
