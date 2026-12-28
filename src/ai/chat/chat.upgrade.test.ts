// Markup that is in the page before the chat is defined, as a parsed document
// is: the scroller's own module runs first and upgrades the rows without it.
import { expect, test, vi } from 'vitest';
import { get, mount, part, settle } from '../../../test/helpers.js';
import '../../components/message-scroller/message-scroller.js';
import type { AiChat } from './index.js';

test('finds rows that were upgraded before it', async () => {
  const rows = Array.from(
    { length: 12 },
    (_, index) =>
      `<shadcn-message-scroller-item message-id="${index}"><p style="height: 80px">Turn ${index}</p></shadcn-message-scroller-item>`,
  ).join('');
  const page = await mount(
    `<div style="height: 420px"><shadcn-ai-chat><shadcn-message-scroller-content>${rows}</shadcn-message-scroller-content></shadcn-ai-chat></div>`,
  );
  expect(customElements.get('shadcn-ai-chat')).toBeUndefined();
  expect(get(page, 'shadcn-message-scroller-item').matches(':defined')).toBe(true);

  await import('./index.js');
  await settle();

  const chat = get<AiChat>(page, 'shadcn-ai-chat');
  const viewport = part(chat.shadowRoot!.querySelector('shadcn-message-scroller-viewport')!, 'viewport');
  const fromEnd = () => viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
  expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
  await vi.waitFor(() => expect(fromEnd()).toBeLessThan(2));
  expect(chat.scrollToStart({ behavior: 'instant' })).toBe(true);
  await vi.waitFor(() => expect(chat.scrollable).toEqual({ start: false, end: true }));
  expect(chat.scrollToMessage('11', { behavior: 'instant' })).toBe(true);
  await vi.waitFor(() => expect(chat.visibility.visibleMessageIds).toContain('11'));
});
