/**
 * What 0.2.1 offered: `shadcn-sonner`, `toast()` and everything they accept.
 * These tests use only what a page could use then, so they ran against 0.2.1
 * and run against the toast engine that replaced it.
 */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { click, mount, movePointer, press, settle } from '../../../test/helpers.js';
import './index.js';
import { toast, type ToastAction, type ToastData, type ToastOptions } from './index.js';

/** Every element under `root`, through shadow roots. */
function deep(root: ParentNode): Element[] {
  return [...root.querySelectorAll('*')].flatMap((element) => [
    element,
    ...(element.shadowRoot ? deep(element.shadowRoot) : []),
  ]);
}

/** The text an element shows, through shadow roots and slots. */
function shownText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (node instanceof Element && node.matches('style, svg')) return '';
  let children: Node[] = [...((node as Element).shadowRoot ?? node).childNodes];
  if (node instanceof HTMLSlotElement && node.assignedNodes().length) children = node.assignedNodes();
  return children.map(shownText).join('');
}

const elements = () => deep(document.body);
const parts = (name: string) => elements().filter((element) => element.matches(`[part~="${name}"]`));
const titles = () => parts('title').map((title) => shownText(title).trim());
const descriptions = () => parts('description').map((each) => shownText(each).trim());
const buttons = () => elements().filter((element): element is HTMLButtonElement => element instanceof HTMLButtonElement);
const buttonName = (button: HTMLButtonElement) => (button.getAttribute('aria-label') ?? shownText(button)).trim();
const button = (name: string) => {
  const found = buttons().find((each) => buttonName(each) === name);
  if (!found) throw new Error(`No button named ${name}; there are: ${buttons().map(buttonName).join(', ')}`);
  return found;
};
const sleep = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

afterEach(async () => {
  toast.dismiss();
  await settle();
});

async function host(attributes = ''): Promise<HTMLElement> {
  const page = await mount(`<shadcn-sonner ${attributes}></shadcn-sonner>`);
  return page.querySelector('shadcn-sonner')!;
}

describe('toast() as in 0.2.1', () => {
  test('returns an id and shows the title and description', async () => {
    await host();

    const first = toast('Event created', { description: 'Sunday at 9:00' });
    const second = toast('Another');
    await settle();

    expect(second).not.toBe(first);
    await expect.poll(titles).toEqual(expect.arrayContaining(['Event created', 'Another']));
    expect(descriptions()).toContain('Sunday at 9:00');
  });

  test('takes an id of the caller, and updates that toast', async () => {
    await host();

    expect(toast('Uploading', { id: 'upload' })).toBe('upload');
    toast.success('Uploaded', { id: 'upload' });
    await settle();

    await expect.poll(titles).toEqual(['Uploaded']);
  });

  test('has success, info, warning, error and loading', async () => {
    await host('visible-toasts="10"');

    toast.success('one');
    toast.info('two');
    toast.warning('three');
    toast.error('four');
    toast.loading('five');
    await settle();

    await expect.poll(() => titles().sort()).toEqual(['five', 'four', 'one', 'three', 'two']);
  });

  test('keeps toasts made before there is a host', async () => {
    toast('Early');

    await host();

    await expect.poll(titles).toEqual(['Early']);
  });

  test('shows a string as text, not HTML', async () => {
    await host();

    toast('<img src=x onerror=alert(1)>', { description: '<b>bold</b>' });
    await settle();

    await expect.poll(titles).toEqual(['<img src=x onerror=alert(1)>']);
    expect(descriptions()).toEqual(['<b>bold</b>']);
    expect(elements().some((element) => element.matches('img, b'))).toBe(false);
  });

  test('runs the action and then closes, calling onDismiss', async () => {
    await host('expand');
    const action: ToastAction = { label: 'Undo', onClick: vi.fn() };
    const onDismiss = vi.fn<(data: ToastData) => void>();

    toast('Archived', { action, onDismiss });
    await settle();
    await click(button('Undo'));

    expect(action.onClick).toHaveBeenCalledOnce();
    expect(vi.mocked(action.onClick).mock.calls[0][0]).toBeInstanceOf(MouseEvent);
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onDismiss.mock.calls[0][0].title).toBe('Archived');
    await expect.poll(titles).toEqual([]);
  });

  test('has a second, cancel action', async () => {
    await host('expand');
    const onClick = vi.fn();

    toast('Archived', { action: { label: 'Undo', onClick: () => {} }, cancel: { label: 'Not now', onClick } });
    await settle();
    await click(button('Not now'));

    expect(onClick).toHaveBeenCalledOnce();
    await expect.poll(titles).toEqual([]);
  });

  test('has a close button for one toast, or for all from the host', async () => {
    await host('expand');
    const close = () => buttons().filter((each) => buttonName(each) === 'Dismiss notification');

    toast('Plain');
    await settle();
    expect(close()).toHaveLength(0);

    const onDismiss = vi.fn();
    toast('Closable', { closeButton: true, onDismiss });
    await settle();
    expect(close()).toHaveLength(1);
    await click(close()[0]);

    expect(onDismiss).toHaveBeenCalledOnce();
    await expect.poll(titles).toEqual(['Plain']);
  });

  test('shows a close button on every toast with close-button', async () => {
    await host('close-button expand');

    toast('One');
    toast('Two');
    await settle();

    await expect.poll(() => buttons().filter((each) => buttonName(each) === 'Dismiss notification').length).toBe(2);
  });

  test('closes after its duration and calls onAutoClose', async () => {
    await host();
    const onAutoClose = vi.fn();
    const onDismiss = vi.fn();

    toast('Short', { duration: 100, onAutoClose, onDismiss });
    await settle();

    await expect.poll(titles, { timeout: 3000 }).toEqual([]);
    expect(onAutoClose).toHaveBeenCalledOnce();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test('takes the duration from the host', async () => {
    await host('duration="100"');

    toast('Short');
    toast('Long', { duration: 60_000 });

    await expect.poll(titles, { timeout: 3000 }).toEqual(['Long']);
  });

  test('keeps a loading toast and one with an infinite duration', async () => {
    await host('duration="100"');

    toast.loading('Loading');
    toast('Forever', { duration: Infinity });
    toast('Short');

    await expect.poll(() => titles().sort(), { timeout: 3000 }).toEqual(['Forever', 'Loading']);
  });

  test('follows a promise to success', async () => {
    await host();
    const done = vi.fn();
    let resolve!: (name: string) => void;

    const id = toast.promise(new Promise<string>((each) => (resolve = each)), {
      loading: 'Saving',
      success: (name) => `${name} saved`,
      error: 'Could not save',
      description: 'Your profile',
      finally: done,
    });
    await settle();
    await expect.poll(titles).toEqual(['Saving']);
    expect(typeof id).toBe('number');

    resolve('Profile');

    await expect.poll(titles).toEqual(['Profile saved']);
    expect(descriptions()).toEqual(['Your profile']);
    await expect.poll(() => done.mock.calls.length).toBe(1);
  });

  test('follows a promise to failure', async () => {
    await host();

    toast.promise(Promise.reject(new Error('offline')), {
      loading: 'Saving',
      success: 'Saved',
      error: (error) => `Could not save: ${(error as Error).message}`,
    });

    await expect.poll(titles).toEqual(['Could not save: offline']);
  });

  test('dismisses one toast or all of them, calling onDismiss', async () => {
    await host();
    const onDismiss = vi.fn();
    const options: ToastOptions = { onDismiss };

    const first = toast('One', options);
    toast('Two', options);
    toast('Three', options);
    await settle();

    toast.dismiss(first);
    await expect.poll(() => titles().sort()).toEqual(['Three', 'Two']);
    expect(onDismiss).toHaveBeenCalledTimes(1);

    toast.dismiss();
    await expect.poll(titles).toEqual([]);
    expect(onDismiss).toHaveBeenCalledTimes(3);
  });
});

describe('shadcn-sonner as in 0.2.1', () => {
  test('has properties for its attributes', async () => {
    const element = await host('position="top-left" duration="10" visible-toasts="2" expand rich-colors close-button');
    const properties = element as unknown as Record<string, unknown>;

    expect(properties.position).toBe('top-left');
    expect(properties.duration).toBe(10);
    expect(properties.visibleToasts).toBe(2);
    expect(properties.expand).toBe(true);
    expect(properties.richColors).toBe(true);
    expect(properties.closeButton).toBe(true);
  });

  test('defaults to bottom right, 4000ms and three toasts', async () => {
    const properties = (await host()) as unknown as Record<string, unknown>;

    expect(properties.position).toBe('bottom-right');
    expect(properties.duration).toBe(4000);
    expect(properties.visibleToasts).toBe(3);
    expect(properties.expand).toBe(false);
    expect(properties.richColors).toBe(false);
    expect(properties.closeButton).toBe(false);
  });

  test.each(['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'])(
    'is at the %s of the window',
    async (position) => {
      await host(`position="${position}"`);
      // Wide enough for a left and a right. Resized with a toaster there: WebKit
      // keeps a stale media query in a sheet nothing uses.
      await page.viewport(800, 600);

      toast('Here');
      await settle();

      const card = () => parts('toast')[0]?.getBoundingClientRect();
      const [vertical, horizontal] = position.split('-');
      await expect
        .poll(() => {
          const box = card();
          if (!box) return undefined;
          const y = box.top < innerHeight / 2 ? 'top' : 'bottom';
          const centre = box.left + box.width / 2;
          const x = Math.abs(centre - innerWidth / 2) < 2 ? 'center' : centre < innerWidth / 2 ? 'left' : 'right';
          return `${y} ${x}`;
        })
        .toBe(`${vertical} ${horizontal}`);
      await page.viewport(414, 896);
    },
  );

  test('shows no more than visible-toasts at once', async () => {
    await host('visible-toasts="2" expand');

    toast('One');
    toast('Two');
    toast('Three');
    await settle();

    const visible = () =>
      parts('toast')
        .filter((card) => card.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        .map((card) => shownText(card).trim())
        .sort();
    await expect.poll(visible).toEqual(['Three', 'Two']);
  });

  test('keeps its part names for page styles', async () => {
    const style = document.createElement('style');
    const names = ['viewport', 'toast', 'title', 'description', 'action', 'cancel', 'close-button'];
    style.textContent = names.map((name) => `shadcn-sonner::part(${name}) { letter-spacing: 3px; }`).join('\n');
    document.head.append(style);
    await host('close-button expand');

    toast('Title', {
      description: 'Description',
      action: { label: 'Undo', onClick: () => {} },
      cancel: { label: 'Not now', onClick: () => {} },
    });
    await settle();

    const spaced = () => elements().filter((element) => getComputedStyle(element).letterSpacing === '3px');
    await expect.poll(spaced).toEqual(expect.arrayContaining([button('Undo'), button('Not now')]));
    expect(spaced()).toContain(button('Dismiss notification'));
    for (const name of ['viewport', 'toast', 'title', 'description']) {
      expect(parts(name).some((element) => getComputedStyle(element).letterSpacing === '3px'), name).toBe(true);
    }
    style.remove();
  });

  test('stops the timers while the pointer is over it', async () => {
    await host();
    toast('Held', { duration: 60_000 });
    await settle();
    await expect.poll(titles).toEqual(['Held']);
    // Once it has stopped moving, near its bottom: the next toast takes its place there.
    await sleep(600);
    const box = parts('toast')[0].getBoundingClientRect();
    await movePointer(box.x + box.width / 2, box.bottom - 6);

    toast('Short', { duration: 100 });
    await sleep(500);
    expect(titles().sort()).toEqual(['Held', 'Short']);

    await movePointer(1, 1);
    await expect.poll(titles, { timeout: 3000 }).toEqual(['Held']);
  });

  test('takes focus with Alt+T', async () => {
    await host();
    toast('Reach me', { duration: 60_000 });
    await settle();

    await press('{Alt>}t{/Alt}');

    const list = parts('viewport')[0];
    expect((list.getRootNode() as ShadowRoot).activeElement).toBe(list);
  });
});
