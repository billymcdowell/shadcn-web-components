import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  settle,
} from '../../../test/helpers.js';
import '../../components/button/button.js';
import './index.js';
import type { AiChat } from './index.js';
import type { AiMessage } from '../message/index.js';
import type { AiPromptInput } from '../prompt-input/index.js';

const turn = (id: number, from: 'user' | 'assistant', text: string) =>
  `<shadcn-message-scroller-item message-id="${id}" ${from === 'user' ? 'scroll-anchor' : ''}><shadcn-ai-message from="${from}">${text}</shadcn-ai-message></shadcn-message-scroller-item>`;

const thread = Array.from({ length: 12 }, (_, index) =>
  turn(index + 1, index % 2 ? 'assistant' : 'user', `Turn ${index + 1}. ${'Words fill the line. '.repeat(6)}`),
).join('');

async function render(turns = thread, attributes = '', extra = '') {
  const page = await mount(
    `<div style="width: 600px; height: 420px"><shadcn-ai-chat ${attributes}><shadcn-message-scroller-content>${turns}</shadcn-message-scroller-content>${extra}</shadcn-ai-chat></div>`,
  );
  const element = get<AiChat>(page, 'shadcn-ai-chat');
  return { page, element };
}

const content = (element: AiChat) => get(element, 'shadcn-message-scroller-content');
const viewport = (element: AiChat) =>
  part(element.shadowRoot!.querySelector('shadcn-message-scroller-viewport')!, 'viewport');
const fromEnd = (element: AiChat) => {
  const box = viewport(element);
  return box.scrollHeight - box.scrollTop - box.clientHeight;
};
const prompt = (element: AiChat) => element.shadowRoot!.querySelector('shadcn-ai-prompt-input')!;
const textarea = (input: AiPromptInput) =>
  part<HTMLTextAreaElement>(input.shadowRoot!.querySelector('shadcn-input-group-textarea')!, 'textarea');
const announced = (element: AiChat) => element.shadowRoot!.querySelector('.sr-only[role="status"]')!.textContent;
const append = (element: AiChat, id: number, from: 'user' | 'assistant', text = '') => {
  content(element).insertAdjacentHTML('beforeend', turn(id, from, text));
  return content(element).lastElementChild!.querySelector<AiMessage>('shadcn-ai-message')!;
};

describe('shadcn-ai-chat', () => {
  test('puts the thread above the field, at its end, in the height it has', async () => {
    const { page, element } = await render();

    expect(element.getBoundingClientRect().height).toBe(420);
    expect(await accessibleNames(page, 'region')).toEqual(['Messages']);
    expect(await accessibleNames(page, 'textbox')).toEqual(['Message']);
    await vi.waitFor(() => expect(fromEnd(element)).toBeLessThanOrEqual(2));
    expect(viewport(element).scrollHeight).toBeGreaterThan(viewport(element).clientHeight);
    const box = prompt(element).getBoundingClientRect();
    expect(box.bottom).toBeLessThanOrEqual(element.getBoundingClientRect().bottom);
    expect(box.top).toBeGreaterThanOrEqual(viewport(element).getBoundingClientRect().bottom);
    // The side padding is inside what scrolls.
    expect(getComputedStyle(viewport(element)).paddingLeft).toBe('32px');
  });

  test('takes turns put in after it', async () => {
    const { element } = await render('');
    content(element).innerHTML = thread;
    await settle();

    await vi.waitFor(() => expect(fromEnd(element)).toBeLessThanOrEqual(2));
    viewport(element).scrollTop = 0;
    await vi.waitFor(() => expect(element.scrollable.end).toBe(true));
    element.scrollToEnd({ behavior: 'instant' });
    await vi.waitFor(() => expect(fromEnd(element)).toBeLessThanOrEqual(2));
  });

  test('shows what it is given while there is no turn', async () => {
    const { element } = await render('', '', '<p slot="empty">Ask something.</p>');
    const empty = get(element, '[slot="empty"]');
    expect(empty.checkVisibility()).toBe(true);

    append(element, 1, 'user', 'Hi');
    await settle();
    expect(empty.checkVisibility()).toBe(false);

    content(element).replaceChildren();
    await settle();
    expect(empty.checkVisibility()).toBe(true);
  });

  test('passes on what is sent, and passes its status to the field', async () => {
    const { page, element } = await render(turn(1, 'user', 'Hi'), 'placeholder="Ask..."');
    const heard: unknown[] = [];
    page.addEventListener('ai-prompt-input-submit', (event) => heard.push((event as CustomEvent).detail));
    const stopped = vi.fn();
    page.addEventListener('ai-prompt-input-stop', stopped);
    expect(textarea(prompt(element)).placeholder).toBe('Ask...');

    textarea(prompt(element)).focus();
    await userEvent.keyboard('next{Enter}');
    expect(heard).toEqual([{ text: 'next', files: [] }]);

    element.status = 'running';
    await settle();
    expect(prompt(element).status).toBe('running');
    await click(prompt(element).shadowRoot!.querySelector<HTMLElement>('.send')!);
    expect(stopped).toHaveBeenCalledTimes(1);
    element.status = '';
    await settle();
    expect(prompt(element).status).toBe('');
  });

  test('takes a field of the page instead of its own', async () => {
    const { element } = await render('', '', '<form slot="input"><shadcn-ai-prompt-input></shadcn-ai-prompt-input></form>');
    const theirs = get<AiPromptInput>(element, 'shadcn-ai-prompt-input');

    expect(prompt(element).checkVisibility()).toBe(false);
    element.status = 'pending';
    await settle();
    expect(theirs.status).toBe('pending');
  });

  test('streams quietly, then announces the reply once, without moving focus', async () => {
    const { page, element } = await render(thread, '', '<shadcn-button slot="header">Reset</shadcn-button>');
    await vi.waitFor(() => expect(fromEnd(element)).toBeLessThanOrEqual(2));
    textarea(prompt(element)).focus();
    const said: string[] = [];
    const status = element.shadowRoot!.querySelector('.sr-only[role="status"]')!;
    new MutationObserver(() => status.textContent && said.push(status.textContent)).observe(status, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    append(element, 13, 'user', 'Stream it.');
    const reply = append(element, 14, 'assistant');
    reply.status = 'running';
    element.status = 'running';
    await settle();
    expect(content(element).getAttribute('aria-busy')).toBe('true');
    expect(content(element).getAttribute('aria-live')).toBe('off');
    const earlier = get(element, 'shadcn-ai-message');

    for (let index = 0; index < 300; index += 1) {
      reply.textContent += `word${index} `;
      if (index % 20 === 0) await element.updateComplete;
    }
    await settle();
    expect(said).toEqual([]);
    expect(get(element, 'shadcn-ai-message')).toBe(earlier);
    expect(deepActiveElement()).toBe(textarea(prompt(element)));

    reply.status = null;
    element.status = '';
    await settle();
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('word299');
    expect(content(element).hasAttribute('aria-busy')).toBe(false);
    expect(content(element).hasAttribute('aria-live')).toBe(false);
    expect(deepActiveElement()).toBe(textarea(prompt(element)));
    expect((await accessibleNodes(page)).filter((node) => node.role === 'log')).toHaveLength(1);
  });

  test('follows a reply while the reader is at the end, and leaves them where they went', async () => {
    const { element } = await render();
    await vi.waitFor(() => expect(fromEnd(element)).toBeLessThanOrEqual(2));
    const reply = append(element, 13, 'assistant', 'Start.');
    element.status = 'running';

    for (let index = 0; index < 100; index += 1) reply.textContent += ' More words.';
    await vi.waitFor(() => expect(fromEnd(element)).toBeLessThanOrEqual(2));

    const box = viewport(element).getBoundingClientRect();
    viewport(element).dispatchEvent(new WheelEvent('wheel', { deltaY: -400, bubbles: true }));
    viewport(element).scrollTop = 0;
    await vi.waitFor(() => expect(element.scrollable.end).toBe(true));
    for (let index = 0; index < 100; index += 1) reply.textContent += ' More words.';
    await settle();

    expect(viewport(element).scrollTop).toBe(0);
    expect(box.height).toBeGreaterThan(0);
  });

  test('announces nothing when a reply never came', async () => {
    const { element } = await render(turn(1, 'user', 'Hi') + turn(2, 'assistant', 'Hello'));

    element.status = 'pending';
    await settle();
    element.status = 'error';
    await settle();

    expect(announced(element)).toBe('');
  });

  test('can have auto scroll turned off, and takes a name', async () => {
    const { page, element } = await render(thread, 'auto-scroll="false" label="Verlauf"');

    expect(element.autoScroll).toBe(false);
    expect(await accessibleNames(page, 'region')).toEqual(['Verlauf']);
  });

  test('is narrower inside when it is narrow', async () => {
    const page = await mount(
      `<div style="width: 320px; height: 400px"><shadcn-ai-chat><shadcn-message-scroller-content>${thread}</shadcn-message-scroller-content></shadcn-ai-chat></div>`,
    );
    const element = get<AiChat>(page, 'shadcn-ai-chat');

    expect(getComputedStyle(viewport(element)).paddingLeft).toBe('16px');
    expect(prompt(element).getBoundingClientRect().width).toBe(288);
  });

  test('has nothing for axe to report', async () => {
    const { page } = await render(thread, '', '<div slot="header">New thread</div>');

    expect(await axeViolations(page)).toEqual([]);
  });
});
