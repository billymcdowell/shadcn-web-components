import { describe, expect, test, vi } from 'vitest';
import { server } from 'vitest/browser';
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
  tap,
} from '../../../test/helpers.js';
import './index.js';
import type { AiInlineCitation, AiInlineCitationOpenChangeDetail } from './index.js';

const url = 'https://www.example.org/docs/streaming';
const sentence = (attributes = `url="${url}" heading="Streaming" description="How it streams."`, extra = '') =>
  `<p style="width: 400px; margin: 100px">A route streams. <shadcn-ai-inline-citation ${attributes}>${extra}</shadcn-ai-inline-citation> Then more.</p>`;

const element = (page: ParentNode) => get<AiInlineCitation>(page, 'shadcn-ai-inline-citation');
const triggerHost = (page: ParentNode) => element(page).shadowRoot!.querySelector('shadcn-button')!;
const trigger = (page: ParentNode) => part(triggerHost(page), 'button');
const content = (page: ParentNode) => element(page).shadowRoot!.querySelector('shadcn-hover-card-content')!;
const surface = (page: ParentNode) => part(content(page), 'content');
const link = (page: ParentNode) => element(page).shadowRoot!.querySelector('a');
const isOpen = (page: ParentNode) => surface(page).matches(':popover-open');
const open = (page: ParentNode) => vi.waitFor(() => expect(isOpen(page)).toBe(true));
const closed = (page: ParentNode) => vi.waitFor(() => expect(isOpen(page)).toBe(false));
const changes = (page: Element) => {
  const heard: AiInlineCitationOpenChangeDetail[] = [];
  page.addEventListener('ai-inline-citation-open-change', (event) =>
    heard.push((event as CustomEvent<AiInlineCitationOpenChangeDetail>).detail),
  );
  return heard;
};

describe('shadcn-ai-inline-citation', () => {
  test('is a small button in the sentence, named by the site', async () => {
    const page = await mount(sentence());

    expect(await accessibleNames(page, 'button')).toEqual(['example.org']);
    expect(trigger(page).getBoundingClientRect().height).toBe(24);
    expect(element(page).getClientRects().length).toBe(1);
    expect(isOpen(page)).toBe(false);
  });

  test('opens on hover, with the title, the description and a link', async () => {
    const page = await mount(sentence(undefined, '<q>Chunked.</q>'));
    const box = trigger(page).getBoundingClientRect();

    await movePointer(box.x + box.width / 2, box.y + box.height / 2);
    await open(page);

    // The layout width: the card may still be scaling in.
    expect(surface(page).offsetWidth).toBe(256);
    expect(element(page).shadowRoot!.querySelector('.heading')!.textContent).toBe('Streaming');
    expect(element(page).shadowRoot!.querySelector('.description')!.textContent).toBe('How it streams.');
    expect(get(element(page), 'q').getBoundingClientRect().height).toBeGreaterThan(0);
    expect(link(page)!.getAttribute('href')).toBe(url);
    expect(link(page)!.target).toBe('_blank');
    expect(link(page)!.rel).toBe('noreferrer noopener');
    expect((await accessibleNames(page, 'link'))[0]).toContain('(opens in a new tab)');

    await movePointer(5, 500);
    await closed(page);
  });

  test('opens on keyboard focus, reaches the link with Tab, and Escape closes it', async () => {
    const page = await mount(sentence());

    await press('{Tab}');
    await open(page);
    expect((await accessibleNodes(page)).find((node) => node.role === 'button')!.expanded).toBe(true);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(link(page));

    await press('{Escape}');
    await closed(page);
    expect(deepActiveElement()).toBe(trigger(page));
    expect(element(page).open).toBe(false);

    await press('{Enter}');
    await open(page);
  });

  test.skipIf(server.browser !== 'chromium')('opens and closes on a tap', async () => {
    const page = await mount(sentence());

    await tap(trigger(page));
    await open(page);
    await tap(trigger(page));
    await closed(page);
    expect(element(page).open).toBe(false);
  });

  test('opens on a tap that the trigger reports as touch', async () => {
    const page = await mount(sentence());
    const button = trigger(page);
    const touch = () => {
      button.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, composed: true }));
      button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true, composed: true }));
    };

    touch();
    await open(page);
    touch();
    await closed(page);
  });

  test('says what the user does, can be refused, and says nothing for a script', async () => {
    const page = await mount(sentence());
    const heard = changes(page);
    const hoverCard = vi.fn();
    page.addEventListener('hover-card-open-change', hoverCard);

    await click(triggerHost(page));
    await open(page);
    await press('{Escape}');
    await closed(page);
    expect(heard.map((change) => change.open)).toEqual([true, false]);
    expect(hoverCard).not.toHaveBeenCalled();

    element(page).open = true;
    await open(page);
    element(page).open = false;
    await closed(page);
    expect(heard).toHaveLength(2);

    page.addEventListener('ai-inline-citation-open-change', (event) => event.preventDefault());
    await click(triggerHost(page));
    await settle();
    expect(element(page).open).toBe(false);
    expect(isOpen(page)).toBe(false);
  });

  test.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
  ])('shows %j as text, never as a link', async (unsafe) => {
    const page = await mount(sentence('heading="Bad"'));
    element(page).url = unsafe;
    element(page).open = true;
    await open(page);

    expect(link(page)).toBeNull();
    expect(element(page).shadowRoot!.querySelectorAll('[href]')).toHaveLength(0);
    expect(element(page).shadowRoot!.querySelector('bdi.link')!.textContent).toBe(unsafe);
    expect(await accessibleNames(page, 'button')).toEqual(['Bad']);
  });

  test('keeps untrusted words as text', async () => {
    const page = await mount(sentence(`url="${url}"`));
    element(page).heading = '<img src=x onerror=alert(1)>';
    element(page).open = true;
    await open(page);

    expect(element(page).shadowRoot!.querySelector('img')).toBeNull();
  });

  test('takes a label of its own, and shows nothing without a source', async () => {
    const page = await mount(sentence(`url="${url}" label="1" new-tab-label="(neuer Tab)"`));
    expect(await accessibleNames(page, 'button')).toEqual(['1']);

    const empty = await mount(sentence(''));
    expect(element(empty).shadowRoot!.querySelector('shadcn-button')).toBeNull();
  });

  test('keeps the site left to right on a right-to-left page', async () => {
    const page = await mount(`<div dir="rtl">${sentence()}</div>`);

    expect(getComputedStyle(element(page).shadowRoot!.querySelector('shadcn-button span')!).direction).toBe('ltr');
  });

  test('is not clipped by a parent', async () => {
    const page = await mount(`<div style="overflow: hidden; height: 140px">${sentence()}</div>`);
    element(page).open = true;
    await open(page);
    const box = surface(page).getBoundingClientRect();

    expect(box.height).toBeGreaterThan(50);
  });

  test('has nothing for axe to report, open and closed', async () => {
    const page = await mount(sentence());
    expect(await axeViolations(page)).toEqual([]);

    element(page).open = true;
    await open(page);
    expect(await axeViolations(page)).toEqual([]);
  });
});
