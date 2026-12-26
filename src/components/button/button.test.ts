import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import './index.js';
import type { Button, ButtonSize, ButtonVariant } from './button.js';

const host = (page: Element, selector = 'shadcn-button') => get<Button>(page, selector);
const inner = (page: Element, selector = 'shadcn-button') => part<HTMLButtonElement>(host(page, selector), 'button');

function watch(page: Element, type: 'click' | 'submit' | 'reset' | 'button-click', selector?: string) {
  const listener = vi.fn((event: Event) => {
    if (type === 'submit') event.preventDefault();
  });
  (selector ? get(page, selector) : page).addEventListener(type, listener);
  return listener;
}

const form = (button: string, fields = '') => mount(`<form>${fields}${button}</form>`);

describe('shadcn-button in a form', () => {
  test('type="submit" submits its form', async () => {
    const page = await form('<shadcn-button type="submit">Save</shadcn-button>');
    const submit = watch(page, 'submit');

    await click(inner(page));

    expect(submit).toHaveBeenCalledOnce();
  });

  test.each(['{Enter}', ' '])('submits once from the keyboard with "%s"', async (key) => {
    const page = await form('<shadcn-button type="submit">Save</shadcn-button>');
    const submit = watch(page, 'submit');
    const clicks = watch(page, 'click', 'shadcn-button');

    host(page).focus();
    await press(key);

    expect(submit).toHaveBeenCalledOnce();
    expect(clicks).toHaveBeenCalledOnce();
  });

  test('sends its name and value, as the submitter', async () => {
    const page = await form(
      '<shadcn-button type="submit" name="intent" value="publish" formnovalidate>Publish</shadcn-button>',
      '<input name="title" required>',
    );
    let sent: [string, FormDataEntryValue][] = [];
    let submitter: HTMLButtonElement | undefined;
    get(page, 'form').addEventListener('submit', (event) => {
      event.preventDefault();
      submitter = (event as SubmitEvent).submitter as HTMLButtonElement;
      sent = [...new FormData(event.target as HTMLFormElement, submitter)];
    });

    await click(inner(page));

    expect(sent).toEqual([
      ['title', ''],
      ['intent', 'publish'],
    ]);
    expect([submitter?.name, submitter?.value]).toEqual(['intent', 'publish']);
    // The stand-in does not stay in the page.
    expect(page.querySelector('button')).toBeNull();
    expect([...new FormData(get<HTMLFormElement>(page, 'form'))]).toEqual([['title', '']]);
  });

  test('does not submit an invalid form', async () => {
    const page = await form('<shadcn-button type="submit">Save</shadcn-button>', '<input name="t" required>');
    const submit = watch(page, 'submit');

    await click(inner(page));

    expect(submit).not.toHaveBeenCalled();
    expect(deepActiveElement()).toBe(get(page, 'input'));
  });

  test('submits a form it names with the form attribute', async () => {
    const page = await mount('<form id="f"></form><shadcn-button form="f" type="submit">Save</shadcn-button>');
    const submit = watch(page, 'submit', 'form');

    await click(inner(page));

    expect(host(page).form).toBe(get(page, 'form'));
    expect(submit).toHaveBeenCalledOnce();
  });

  test.each(['', ' type="button"'])('does not submit with%s', async (type) => {
    const page = await form(`<shadcn-button${type}>Save</shadcn-button>`);
    const submit = watch(page, 'submit');

    await click(inner(page));

    expect(submit).not.toHaveBeenCalled();
  });

  test.for(['reset', 'submit'])('type="%s" works when a control has the name of the method', async (type) => {
    // Then `form.reset` is that control.
    const name = type === 'reset' ? 'reset' : 'requestSubmit';
    const page = await form(`<shadcn-button type="${type}" id="${name}">Go</shadcn-button>`, '<input value="start">');
    const heard = watch(page, type as 'reset' | 'submit');
    await click(inner(page));
    expect(heard).toHaveBeenCalledOnce();
  });

  test('type="reset" resets the form', async () => {
    const page = await form('<shadcn-button type="reset">Reset</shadcn-button>', '<input value="start">');
    const reset = watch(page, 'reset');
    get<HTMLInputElement>(page, 'input').value = 'changed';

    await click(inner(page));

    expect(get<HTMLInputElement>(page, 'input').value).toBe('start');
    expect(reset).toHaveBeenCalledOnce();
  });

  test.each(['shadcn-button', 'document'])('preventDefault on a click listener on %s stops the submit', async (where) => {
    const page = await form('<shadcn-button type="submit">Save</shadcn-button>');
    const submit = watch(page, 'submit');
    const cancel = (event: Event) => event.preventDefault();
    const target = where === 'document' ? document : host(page);
    target.addEventListener('click', cancel);

    await click(inner(page));
    host(page).click();
    target.removeEventListener('click', cancel);

    expect(submit).not.toHaveBeenCalled();
  });

  test('stopPropagation does not stop the submit, as with a native button', async () => {
    const page = await form('<shadcn-button type="submit">Save</shadcn-button>');
    const submit = watch(page, 'submit');
    host(page).addEventListener('click', (event) => event.stopPropagation());

    await click(inner(page));

    expect(submit).toHaveBeenCalledOnce();
  });
});

describe('shadcn-button clicks', () => {
  test.each([
    ['the pointer', (page: Element) => click(host(page))],
    ['click()', async (page: Element) => host(page).click()],
    ['a label', (page: Element) => click(get(page, 'label'))],
    ['its icon', (page: Element) => userEvent.click(get(page, 'svg'), { force: true })],
  ])('listeners hear one click from %s, and the form is submitted', async (_, act) => {
    const page = await form(
      '<shadcn-button id="b" type="submit"><svg viewBox="0 0 8 8"><rect width="8" height="8"></rect></svg>Go</shadcn-button>',
      '<label for="b">Label</label>',
    );
    const clicks = watch(page, 'click', 'shadcn-button');
    const onForm = watch(page, 'click', 'form');
    const aliases = watch(page, 'button-click');
    const submit = watch(page, 'submit');

    await act(page);
    await settle();

    expect(clicks).toHaveBeenCalledOnce();
    // A click on a label is a click too.
    expect(onForm.mock.calls.filter(([event]) => event.target === host(page))).toHaveLength(1);
    expect(aliases).toHaveBeenCalledOnce();
    expect((aliases.mock.calls[0][0] as CustomEvent).detail.originalEvent).toBeInstanceOf(MouseEvent);
    expect(submit).toHaveBeenCalledOnce();
  });

  test.each([
    ['disabled', '<shadcn-button type="submit" disabled><span>Save</span></shadcn-button>'],
    ['in a disabled fieldset', '<fieldset disabled><shadcn-button type="submit"><span>Save</span></shadcn-button></fieldset>'],
  ])('a button that is %s swallows clicks', async (_, markup) => {
    const page = await form(markup);
    const clicks = watch(page, 'click', 'shadcn-button');
    const around = watch(page, 'click', 'form');
    const submit = watch(page, 'submit');

    await userEvent.click(get(page, 'span'), { force: true });
    host(page).click();
    host(page).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    get(page, 'span').click();
    await settle();

    expect(inner(page).disabled).toBe(true);
    expect(clicks).not.toHaveBeenCalled();
    expect(around).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  test('works again when enabled', async () => {
    const page = await form('<shadcn-button type="submit" disabled>Save</shadcn-button>');
    const submit = watch(page, 'submit');

    host(page).disabled = false;
    await settle();
    host(page).click();

    expect(submit).toHaveBeenCalledOnce();
  });
});

describe('shadcn-button accessibility', () => {
  test('gives its text to the name of a heading or a table header around it', async () => {
    const page = await mount(`
      <h2><shadcn-button>Orders</shadcn-button></h2>
      <div role="table" aria-label="Orders">
        <div role="row"><div role="columnheader"><shadcn-button variant="ghost">Email</shadcn-button></div></div>
      </div>
    `);
    const nodes = await accessibleNodes(page);

    expect(nodes.find((node) => node.role === 'heading')?.name).toBe('Orders');
    expect(nodes.find((node) => node.role === 'columnheader')?.name).toBe('Email');
    expect(nodes.filter((node) => node.role === 'form')).toEqual([]);
    expect(await axeViolations(page)).toEqual([]);
  });

  test('an aria-label on an icon button names the button', async () => {
    const page = await mount('<shadcn-button size="icon" aria-label="Add item">+</shadcn-button>');

    expect(await accessibleNames(page, 'button')).toEqual(['Add item']);
  });

  test('takes its name and description from outside', async () => {
    const page = await mount(
      `<span id="n">Remove row</span><p id="d">Cannot be undone</p>
       <shadcn-button aria-labelledby="n" aria-describedby="d">x</shadcn-button>
       <label for="b">Labelled</label><shadcn-button id="b">content</shadcn-button>
       <shadcn-button>From content</shadcn-button>`,
    );
    const buttons = (await accessibleNodes(page)).filter((node) => node.role === 'button');

    expect(buttons.map((button) => [button.name, button.description])).toEqual([
      ['Remove row', 'Cannot be undone'],
      ['Labelled', ''],
      ['From content', ''],
    ]);
  });

  test('passes expanded and pressed state on, and takes it away again', async () => {
    const page = await mount('<shadcn-button aria-expanded="false" aria-haspopup="menu">Menu</shadcn-button>');
    const state = async () => (await accessibleNodes(page)).find((node) => node.role === 'button');

    // Firefox and WebKit leave a false state out.
    expect((await state())?.expanded ?? false).toBe(false);
    expect(inner(page).getAttribute('aria-expanded')).toBe('false');
    host(page).setAttribute('aria-expanded', 'true');
    await settle();
    expect((await state())?.expanded).toBe(true);
    expect(inner(page).getAttribute('aria-haspopup')).toBe('menu');

    host(page).removeAttribute('aria-expanded');
    host(page).ariaPressed = 'true';
    await settle();
    expect(inner(page).hasAttribute('aria-expanded')).toBe(false);
    expect(String((await state())?.pressed)).toBe('true');
  });

  test('aria-controls reaches the element it names', async () => {
    const page = await mount('<shadcn-button aria-controls="panel">Show</shadcn-button><div id="panel">Panel</div>');
    const control = inner(page) as HTMLButtonElement & { ariaControlsElements?: Element[] | null };

    // Chromium 135, Firefox and Safari take element references; older ones get the attribute only.
    if ('ariaControlsElements' in Element.prototype) {
      expect(control.ariaControlsElements).toEqual([get(page, '#panel')]);
    }
    expect(control.hasAttribute('aria-controls')).toBe(true);

    host(page).removeAttribute('aria-controls');
    await settle();
    expect(control.hasAttribute('aria-controls')).toBe(false);
  });

  test('aria-controls finds an element added later', async () => {
    const page = await mount('<shadcn-button aria-controls="later">Show</shadcn-button>');
    const control = inner(page) as HTMLButtonElement & { ariaControlsElements?: Element[] | null };

    page.insertAdjacentHTML('beforeend', '<div id="later">Panel</div>');
    await settle();

    if ('ariaControlsElements' in Element.prototype) {
      expect(control.ariaControlsElements).toEqual([get(page, '#later')]);
    }
  });

  test('is one tab stop, focusable from the element', async () => {
    const page = await mount(
      `<input id="first"><shadcn-button>One</shadcn-button><shadcn-button disabled>Two</shadcn-button>
       <shadcn-button tabindex="-1">Three</shadcn-button><input id="last">`,
    );

    host(page).focus();
    expect(deepActiveElement()).toBe(inner(page));
    host(page).blur();

    get(page, '#first').focus();
    await press('{Tab}');
    expect(deepActiveElement()).toBe(inner(page));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#last'));
  });
});

describe('shadcn-button as a link', () => {
  const link = (page: Element, selector = 'shadcn-button') => part<HTMLAnchorElement>(host(page, selector), 'button');

  test('is a link with the given attributes', async () => {
    const page = await mount(
      '<shadcn-button href="#there" target="_blank" rel="noreferrer" download="a.txt" variant="outline">Docs</shadcn-button>',
    );

    expect(link(page).localName).toBe('a');
    expect(['href', 'target', 'rel', 'download'].map((name) => link(page).getAttribute(name))).toEqual([
      '#there',
      '_blank',
      'noreferrer',
      'a.txt',
    ]);
    expect(await accessibleNames(page, 'link')).toEqual(['Docs']);
    expect(await accessibleNames(page, 'button')).toEqual([]);
  });

  test('is followed once by the pointer, Enter and click()', async () => {
    const page = await mount('<shadcn-button href="#followed">Go</shadcn-button>');
    const clicks = watch(page, 'click', 'shadcn-button');
    const start = location.hash;

    for (const act of [
      () => click(link(page)),
      () => {
        host(page).focus();
        return press('{Enter}');
      },
      async () => host(page).click(),
    ]) {
      history.replaceState(null, '', start || location.pathname + location.search);
      await act();
      await settle();
      expect(location.hash).toBe('#followed');
    }
    history.replaceState(null, '', location.pathname + location.search);

    expect(clicks).toHaveBeenCalledTimes(3);
  });

  test('cannot be followed or focused when disabled', async () => {
    const page = await mount('<input id="first"><shadcn-button href="#no" disabled><span>Go</span></shadcn-button><input id="last">');
    const clicks = watch(page, 'click', 'shadcn-button');

    await userEvent.click(get(page, 'span'), { force: true });
    host(page).click();
    await settle();

    expect(location.hash).not.toBe('#no');
    expect(clicks).not.toHaveBeenCalled();
    expect(link(page).hasAttribute('href')).toBe(false);
    expect((await accessibleNodes(page)).find((node) => node.role === 'link')?.disabled).toBe(true);
    get(page, '#first').focus();
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#last'));
  });

  test('type="submit" does not make a link a submit button', async () => {
    const page = await form('<shadcn-button type="submit" href="#x">Link</shadcn-button>', '<input id="a"><input>');
    const submit = watch(page, 'submit');

    await click(get(page, '#a'));
    await press('{Enter}');

    expect(submit).not.toHaveBeenCalled();
    expect(host(page).isSubmitButton).toBe(false);
  });
});

describe('shadcn-button looks', () => {
  const sizes: [ButtonSize, number, number | null][] = [
    ['default', 32, null],
    ['xs', 24, null],
    ['sm', 28, null],
    ['lg', 36, null],
    ['icon', 32, 32],
    ['icon-xs', 24, 24],
    ['icon-sm', 28, 28],
    ['icon-lg', 36, 36],
  ];

  test.each(sizes)('size %s is %ipx high', async (size, height, width) => {
    const page = await mount(`<shadcn-button size="${size}">A</shadcn-button>`);
    const box = inner(page).getBoundingClientRect();

    expect(box.height).toBe(height);
    if (width) expect(box.width).toBe(width);
    expect(host(page).getBoundingClientRect().height).toBe(height);
  });

  test('fills an element that is given a width', async () => {
    const page = await mount('<shadcn-button style="width: 300px">Wide</shadcn-button>');

    expect(inner(page).getBoundingClientRect().width).toBe(300);
  });

  test.each(['ltr', 'rtl'])('pulls a marked icon towards its edge, %s', async (direction) => {
    const page = await mount(
      `<div dir="${direction}"><shadcn-button><svg data-icon="inline-start" viewBox="0 0 8 8"></svg>Go</shadcn-button></div>`,
    );
    const button = inner(page).getBoundingClientRect();
    const icon = get(page, 'svg').getBoundingClientRect();
    const gap = direction === 'rtl' ? button.right - icon.right : icon.left - button.left;

    expect([icon.width, icon.height]).toEqual([16, 16]);
    // 1px border and 8px in place of 10px.
    expect(gap).toBeCloseTo(9, 0);
  });

  test('has no accessibility violations', async () => {
    const variants: ButtonVariant[] = ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'];
    const page = await mount(
      `${variants.map((variant) => `<shadcn-button variant="${variant}">${variant}</shadcn-button>`).join('')}
       <shadcn-button size="icon" aria-label="Add">+</shadcn-button>
       <shadcn-button href="#a">Link button</shadcn-button>
       <shadcn-button disabled>Off</shadcn-button>`,
    );

    expect(await axeViolations(page)).toEqual([]);
  });

  test.each(['destructive', 'ghost', 'outline'])('%s can be read while it is hovered', async (variant) => {
    const page = await mount(`<shadcn-button variant="${variant}">${variant}</shadcn-button>`);
    const box = host(page).getBoundingClientRect();
    await movePointer(box.x + box.width / 2, box.y + box.height / 2);
    await settle();

    expect(await axeViolations(page)).toEqual([]);
  });
});
