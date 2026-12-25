import { describe, expect, test, vi } from 'vitest';
import { axeViolations, click, get, mount, part, settle } from '../../../test/helpers.js';
import { isRtl } from '../_internal/direction.js';
import '../button/index.js';
import '../dialog/index.js';
import '../popover/index.js';
import { getDirection, onDirectionChange } from './index.js';
import type { DirectionProvider } from './index.js';

const provider = (attributes: string, body: string) =>
  `<shadcn-direction-provider ${attributes}>${body}</shadcn-direction-provider>`;
const root = (page: ParentNode) => get<DirectionProvider>(page, 'shadcn-direction-provider');
const box = (element: Element) => element.getBoundingClientRect();
const changed = () => new Promise((resolve) => setTimeout(resolve));

describe('shadcn-direction-provider', () => {
  test.each(['direction="rtl"', 'dir="rtl"'])('%s turns what is in it right to left', async (attributes) => {
    const page = await mount(provider(attributes, '<p><button>One</button><button>Two</button></p>'));
    const [one, two] = page.querySelectorAll('button');

    expect(box(two).right).toBeLessThanOrEqual(box(one).left);
    expect(one.matches(':dir(rtl)')).toBe(true);
    expect(isRtl(one)).toBe(true);
    expect(getDirection(one)).toBe('rtl');
    expect(root(page).dir).toBe('rtl');
  });

  test('has no box and leaves the page’s direction without a value', async () => {
    const page = await mount(`<div dir="rtl">${provider('', '<p>Text</p>')}</div>`);

    expect(getComputedStyle(root(page)).display).toBe('contents');
    expect(root(page).hasAttribute('dir')).toBe(false);
    expect(getDirection(get(page, 'p'))).toBe('rtl');
  });

  test('a script can change the direction and read it at once', async () => {
    const page = await mount(provider('direction="rtl"', '<p>Text</p>'));
    const element = root(page);
    const text = get(page, 'p');

    element.direction = 'ltr';
    expect(getDirection(text)).toBe('ltr');
    element.direction = 'rtl';
    expect(getDirection(text)).toBe('rtl');
    element.direction = null;
    expect(element.hasAttribute('dir')).toBe(false);
    expect(getDirection(text)).toBe('ltr');

    element.setAttribute('direction', 'rtl');
    expect(getDirection(text)).toBe('rtl');
  });

  test('a direction set before the element is on the page holds', async () => {
    const page = await mount('');
    const element = document.createElement('shadcn-direction-provider');
    element.direction = 'rtl';
    element.textContent = 'Text';
    page.append(element);

    expect(getDirection(element)).toBe('rtl');
  });

  test('the nearest one wins', async () => {
    const page = await mount(provider('direction="rtl"', provider('direction="ltr"', '<p>Text</p>')));
    expect(getDirection(get(page, 'p'))).toBe('ltr');
  });

  test('reaches into shadow roots', async () => {
    const page = await mount(provider('direction="rtl"', '<shadcn-button>Save</shadcn-button><div id="host"></div>'));
    const inner = get(page, '#host').attachShadow({ mode: 'open' });
    inner.innerHTML = '<span>Inside</span>';

    expect(inner.querySelector('span')!.matches(':dir(rtl)')).toBe(true);
    expect(isRtl(inner.querySelector('span')!)).toBe(true);
    expect(isRtl(part(get(page, 'shadcn-button'), 'button'))).toBe(true);
  });

  test('reaches popups, which stay where they are in the page', async () => {
    const page = await mount(
      provider(
        'direction="rtl"',
        `<shadcn-popover>
           <shadcn-popover-trigger><shadcn-button>Open popover</shadcn-button></shadcn-popover-trigger>
           <shadcn-popover-content><p id="floating">Floating</p></shadcn-popover-content>
         </shadcn-popover>
         <shadcn-dialog>
           <shadcn-dialog-trigger><shadcn-button>Open dialog</shadcn-button></shadcn-dialog-trigger>
           <shadcn-dialog-content><p id="modal">Modal</p></shadcn-dialog-content>
         </shadcn-dialog>`,
      ),
    );
    await click(get(page, 'shadcn-popover-trigger shadcn-button'));
    expect(isRtl(get(page, '#floating'))).toBe(true);

    get(page, 'shadcn-popover').removeAttribute('open');
    await settle();
    await click(get(page, 'shadcn-dialog-trigger shadcn-button'));
    expect(isRtl(get(page, '#modal'))).toBe(true);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(provider('direction="rtl"', '<main><h1>عنوان</h1><p>نص</p></main>'));
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('onDirectionChange', () => {
  test('tells of a change above the element, and only of a change', async () => {
    const page = await mount(provider('direction="ltr"', '<p>Text</p>'));
    const listener = vi.fn();
    const stop = onDirectionChange(get(page, 'p'), listener);

    root(page).direction = 'rtl';
    await changed();
    expect(listener.mock.calls).toEqual([['rtl']]);

    root(page).setAttribute('dir', 'rtl');
    document.documentElement.dir = 'ltr';
    await changed();
    expect(listener).toHaveBeenCalledTimes(1);

    root(page).direction = null;
    await changed();
    document.documentElement.dir = 'rtl';
    await changed();
    expect(listener.mock.calls).toEqual([['rtl'], ['ltr'], ['rtl']]);

    stop();
    document.documentElement.dir = 'ltr';
    await changed();
    expect(listener).toHaveBeenCalledTimes(3);
  });

  test('follows a change outside the element’s shadow root', async () => {
    const page = await mount('<div><div id="host"></div></div>');
    const inner = get(page, '#host').attachShadow({ mode: 'open' });
    inner.innerHTML = '<span>Inside</span>';
    const listener = vi.fn();
    const stop = onDirectionChange(inner.querySelector('span')!, listener);

    page.firstElementChild!.setAttribute('dir', 'rtl');
    await changed();
    expect(listener.mock.calls).toEqual([['rtl']]);
    stop();
  });

  test('getDirection reads the page without an element', () => {
    expect(getDirection()).toBe('ltr');
    document.documentElement.dir = 'rtl';
    expect(getDirection()).toBe('rtl');
  });
});
