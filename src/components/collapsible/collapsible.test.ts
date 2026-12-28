import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';
import type { Collapsible, CollapsibleContent, CollapsibleTrigger } from './index.js';

const collapsible = (attributes = '', body = '<a href="#more">Read more</a>', trigger = 'Details') => `
  <shadcn-collapsible ${attributes}>
    <shadcn-collapsible-trigger>${trigger}</shadcn-collapsible-trigger>
    <shadcn-collapsible-content>${body}</shadcn-collapsible-content>
  </shadcn-collapsible>`;

const root = (page: ParentNode) => get<Collapsible>(page, 'shadcn-collapsible');
const trigger = (page: ParentNode) => get<CollapsibleTrigger>(page, 'shadcn-collapsible-trigger');
const content = (page: ParentNode) => get<CollapsibleContent>(page, 'shadcn-collapsible-content');
const panel = (page: ParentNode) => part(content(page), 'panel');
const height = (page: ParentNode) => panel(page).getBoundingClientRect().height;
const button = (page: ParentNode) => part<HTMLButtonElement>(trigger(page), 'trigger');

const untilFound = () => 'onbeforematch' in HTMLElement.prototype;

/** Waits for the panel to stop moving. */
async function still(page: ParentNode): Promise<void> {
  await settle();
  await vi.waitFor(() => {
    expect(panel(page).getAnimations()).toHaveLength(0);
    expect(panel(page).hasAttribute('data-animating')).toBe(false);
  });
}

function heard(page: Element) {
  const events: [string, unknown][] = [];
  for (const name of ['collapsible-open-change', 'collapsible-change', 'collapsible-toggle']) {
    page.addEventListener(name, (event) => events.push([name, (event as CustomEvent).detail ?? undefined]));
  }
  return events;
}

describe('shadcn-collapsible', () => {
  test('a press opens and closes it', async () => {
    const page = await mount(collapsible());
    expect(height(page)).toBe(0);

    await click(button(page));
    await still(page);
    expect(root(page).open).toBe(true);
    expect(height(page)).toBeGreaterThan(10);

    await click(button(page));
    await still(page);
    expect(root(page).open).toBe(false);
    expect(height(page)).toBe(0);
  });

  test('Enter and Space toggle it', async () => {
    const page = await mount(collapsible());

    await press('{Tab}');
    await press('{Enter}');
    expect(root(page).open).toBe(true);
    await press(' ');
    expect(root(page).open).toBe(false);
  });

  test('closed content is out of the Tab order and the accessibility tree', async () => {
    const page = await mount(`${collapsible()}<button>After</button>`);

    expect(await accessibleNames(page, 'link')).toEqual([]);
    await press('{Tab}');
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');

    root(page).open = true;
    await still(page);
    expect(await accessibleNames(page, 'link')).toEqual(['Read more']);
    await press('{Shift>}{Tab}{/Shift}');
    expect(deepActiveElement()?.textContent).toBe('Read more');
  });

  test('closed content waits for find in page where the browser can', async () => {
    const page = await mount(collapsible());

    expect(panel(page).getAttribute('hidden')).toBe(untilFound() ? 'until-found' : '');
  });

  test('find in page opens it, after the same event as a press', async () => {
    const page = await mount(collapsible());
    const events = heard(page);

    // What the browser does before it scrolls to a match.
    panel(page).dispatchEvent(new Event('beforematch', { bubbles: true }));
    panel(page).removeAttribute('hidden');
    await settle();

    expect(root(page).open).toBe(true);
    expect(events[0]).toEqual(['collapsible-open-change', { open: true, reason: 'find-in-page' }]);
    expect(panel(page).getAnimations()).toHaveLength(0);
    expect(height(page)).toBeGreaterThan(10);
  });

  test('a refused find in page leaves it closed', async () => {
    const page = await mount(collapsible());
    page.addEventListener('collapsible-open-change', (event) => event.preventDefault());

    panel(page).dispatchEvent(new Event('beforematch', { bubbles: true }));
    panel(page).removeAttribute('hidden');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle();

    expect(root(page).open).toBe(false);
    expect(panel(page).hasAttribute('hidden')).toBe(true);
  });

  test('a user press fires collapsible-open-change first, then the deprecated events', async () => {
    const page = await mount(collapsible());
    const during: boolean[] = [];
    page.addEventListener('collapsible-open-change', () => during.push(root(page).open));
    const events = heard(page);

    await click(button(page));

    expect(during).toEqual([false]);
    expect(events).toEqual([
      ['collapsible-toggle', undefined],
      ['collapsible-open-change', { open: true, reason: 'trigger-press' }],
      ['collapsible-change', { open: true }],
    ]);
  });

  test('preventDefault keeps it as it is', async () => {
    const page = await mount(collapsible());
    page.addEventListener('collapsible-open-change', (event) => event.preventDefault());
    const changed = vi.fn();
    page.addEventListener('collapsible-change', changed);

    await click(button(page));

    expect(root(page).open).toBe(false);
    expect(height(page)).toBe(0);
    expect(changed).not.toHaveBeenCalled();
  });

  test('a script setting open fires nothing', async () => {
    const page = await mount(collapsible());
    const events = heard(page);

    root(page).open = true;
    await still(page);
    content(page).open = false;
    await still(page);
    trigger(page).open = true;
    await still(page);

    expect(root(page).open).toBe(true);
    expect(content(page).open).toBe(true);
    expect(trigger(page).open).toBe(true);
    expect(events).toEqual([]);
  });

  test('an initially open one is shown without moving', async () => {
    const page = await mount(collapsible('open'));

    expect(panel(page).getAnimations()).toHaveLength(0);
    expect(panel(page).hasAttribute('hidden')).toBe(false);
    expect(height(page)).toBeGreaterThan(10);
  });

  test('the height moves on the way open and shut', async () => {
    const page = await mount(collapsible('', '<div style="height: 200px"></div>'));

    root(page).open = true;
    await settle();
    const opening = panel(page).getAnimations();
    expect(opening).toHaveLength(1);
    opening[0].pause();
    opening[0].currentTime = 100;
    expect(height(page)).toBeGreaterThan(0);
    expect(height(page)).toBeLessThan(200);
    opening[0].finish();
    await still(page);
    expect(height(page)).toBe(200);

    root(page).open = false;
    await settle();
    const closing = panel(page).getAnimations();
    expect(closing).toHaveLength(1);
    closing[0].pause();
    closing[0].currentTime = 100;
    expect(height(page)).toBeGreaterThan(0);
    expect(height(page)).toBeLessThan(200);
    closing[0].finish();
    await still(page);
    expect(height(page)).toBe(0);
  });

  test('turned round halfway, it ends where it was last sent', async () => {
    const page = await mount(collapsible('', '<div style="height: 200px"></div>'));

    root(page).open = true;
    await settle();
    root(page).open = false;
    await settle();
    root(page).open = true;
    await still(page);
    expect(height(page)).toBe(200);
    expect(panel(page).hasAttribute('hidden')).toBe(false);

    root(page).open = false;
    await settle();
    root(page).open = true;
    await settle();
    root(page).open = false;
    await still(page);
    expect(height(page)).toBe(0);
    expect(panel(page).hasAttribute('hidden')).toBe(true);
  });

  test('content that grows while open is not cut off', async () => {
    const page = await mount(collapsible('', '<div style="height: 40px"></div>'));
    root(page).open = true;
    await still(page);

    content(page).append(Object.assign(document.createElement('div'), { style: 'height: 300px' }));
    await settle();

    expect(height(page)).toBe(340);
  });

  test('padding on the content part and margins inside it are part of the height', async () => {
    const page = await mount(`
      <style>shadcn-collapsible-content::part(content) { padding-block: 10px }</style>
      ${collapsible('open', '<div style="height: 20px; margin-block: 8px"></div>')}`);

    expect(height(page)).toBe(56);
  });

  test('a closed one takes no gap in a flex column', async () => {
    const page = await mount(`
      <shadcn-collapsible style="display: flex; flex-direction: column; gap: 40px">
        <shadcn-collapsible-trigger>Details</shadcn-collapsible-trigger>
        <shadcn-collapsible-content>More</shadcn-collapsible-content>
      </shadcn-collapsible>`);

    expect(root(page).getBoundingClientRect().height).toBe(button(page).getBoundingClientRect().height);
  });

  test('closing it around the focus returns focus to the trigger', async () => {
    const page = await mount(collapsible('open'));
    get(page, 'a').focus();

    root(page).open = false;
    await still(page);

    expect(hasFocusWithin(trigger(page))).toBe(true);
  });

  test('a disabled one does not respond, and is not opened by find in page', async () => {
    const page = await mount(collapsible('disabled'));
    const events = heard(page);

    expect(button(page).disabled).toBe(true);
    expect(panel(page).getAttribute('hidden')).toBe('');
    button(page).click();
    await settle();
    expect(root(page).open).toBe(false);
    expect(events).toEqual([]);

    root(page).disabled = false;
    await settle();
    expect(button(page).disabled).toBe(false);
    await click(button(page));
    expect(root(page).open).toBe(true);
  });

  test('a disabled trigger does not respond', async () => {
    const page = await mount(`
      <shadcn-collapsible>
        <shadcn-collapsible-trigger disabled>Details</shadcn-collapsible-trigger>
        <shadcn-collapsible-content>More</shadcn-collapsible-content>
      </shadcn-collapsible>`);

    button(page).click();
    await settle();

    expect(root(page).open).toBe(false);
    expect(button(page).disabled).toBe(true);
  });

  test('the trigger says whether it is open and what it controls', async () => {
    const page = await mount(collapsible());
    const node = async () => (await accessibleNodes(page)).find((each) => each.role === 'button')!;

    // Only Chromium says that something is not expanded; the others leave it out.
    expect(await node()).toMatchObject({ name: 'Details' });
    expect((await node())?.expanded ?? false).toBe(false);
    expect(button(page).ariaControlsElements ?? []).toEqual([]);

    await click(button(page));

    expect(await node()).toMatchObject({ name: 'Details', expanded: true });
    if ('ariaControlsElements' in Element.prototype) {
      expect(button(page).ariaControlsElements).toEqual([content(page)]);
    }
  });

  test('aria-label on the trigger names the button inside', async () => {
    const page = await mount(`
      <shadcn-collapsible>
        <shadcn-collapsible-trigger aria-label="Show the details">+</shadcn-collapsible-trigger>
        <shadcn-collapsible-content>More</shadcn-collapsible-content>
      </shadcn-collapsible>`);

    expect(await accessibleNames(page, 'button')).toEqual(['Show the details']);
  });

  test('around a button of its own, that button is the only Tab stop and carries the state', async () => {
    const page = await mount(`
      <button>Before</button>
      ${collapsible('', 'More', '<shadcn-button variant="outline">Details</shadcn-button>')}
      <button>After</button>`);
    const own = get(page, 'shadcn-button');
    const inner = part<HTMLButtonElement>(own, 'button');

    expect(trigger(page).shadowRoot!.querySelector('button')).toBeNull();
    expect((await accessibleNodes(trigger(page))).filter((node) => node.role === 'button')).toHaveLength(1);
    expect(inner.getAttribute('aria-expanded')).toBe('false');

    await click(own);
    expect(root(page).open).toBe(true);
    expect(inner.getAttribute('aria-expanded')).toBe('true');
    if ('ariaControlsElements' in Element.prototype) expect(inner.ariaControlsElements).toEqual([content(page)]);

    get(page, 'button').focus();
    await press('{Tab}');
    expect(hasFocusWithin(own)).toBe(true);
    await press('{Enter}');
    expect(root(page).open).toBe(false);
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('After');
  });

  test('a disabled collapsible says so on a button of its own', async () => {
    const page = await mount(collapsible('disabled', 'More', '<shadcn-button>Details</shadcn-button>'));
    const inner = part(get(page, 'shadcn-button'), 'button');

    expect(inner.getAttribute('aria-disabled')).toBe('true');
    root(page).disabled = false;
    await settle();
    expect(inner.hasAttribute('aria-disabled')).toBe(false);
  });

  test('a press a listener cancels does nothing', async () => {
    const page = await mount(collapsible());
    trigger(page).addEventListener('click', (event) => event.preventDefault());

    await click(button(page));

    expect(root(page).open).toBe(false);
  });

  test('nested ones keep to themselves', async () => {
    const page = await mount(
      collapsible('id="outer"', collapsible('id="inner"', 'Deep', 'Inner'), 'Outer'),
    );
    const outer = get<Collapsible>(page, '#outer');
    const inner = get<Collapsible>(page, '#inner');
    const heardBy: (string | undefined)[] = [];
    outer.addEventListener('collapsible-open-change', (event) => heardBy.push((event.target as Element).id));

    outer.open = true;
    await still(page);
    await click(part(get(inner, 'shadcn-collapsible-trigger'), 'trigger'));

    expect([outer.open, inner.open]).toEqual([true, true]);
    expect(heardBy).toEqual(['inner']);
    await click(part(get(outer, ':scope > shadcn-collapsible-trigger'), 'trigger'));
    expect([outer.open, inner.open]).toEqual([false, true]);
  });

  test('parts added or replaced later take up the state', async () => {
    const page = await mount('<shadcn-collapsible open></shadcn-collapsible>');
    root(page).insertAdjacentHTML(
      'beforeend',
      '<shadcn-collapsible-trigger>Later</shadcn-collapsible-trigger><shadcn-collapsible-content>Body</shadcn-collapsible-content>',
    );
    await settle();

    expect(button(page).getAttribute('aria-expanded')).toBe('true');
    expect(height(page)).toBeGreaterThan(10);

    content(page).remove();
    root(page).insertAdjacentHTML('beforeend', '<shadcn-collapsible-content>Again</shadcn-collapsible-content>');
    await settle();
    expect(height(page)).toBeGreaterThan(10);
    if ('ariaControlsElements' in Element.prototype) {
      expect(button(page).ariaControlsElements).toEqual([content(page)]);
    }
  });

  test('data attributes follow the state', async () => {
    const page = await mount(collapsible());
    const states = () => [root(page), trigger(page), content(page)].map((element) => element.dataset.state);

    expect(states()).toEqual(['closed', 'closed', 'closed']);
    expect(trigger(page).hasAttribute('data-panel-open')).toBe(false);

    await click(button(page));

    expect(states()).toEqual(['open', 'open', 'open']);
    expect(trigger(page).hasAttribute('data-panel-open')).toBe(true);
  });

  test('does not have the page laid out to start open', async () => {
    const measured = vi.spyOn(Element.prototype, 'getBoundingClientRect');

    await mount(collapsible('open'));

    expect(measured).not.toHaveBeenCalled();
    measured.mockRestore();
  });

  test('has no axe violations in light or dark, open or closed', async () => {
    const page = await mount(`${collapsible()}${collapsible('open')}`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
