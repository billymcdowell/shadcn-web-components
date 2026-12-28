/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first scroller renders.
 */
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { cleanup, get, mount, part, settle } from '../../../test/helpers.js';
import './message-scroller.js';
import type { MessageScrollerProvider } from './message-scroller.js';

describe('under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));
  afterEach(cleanup);

  test('a smooth scroll is instant and the buttons do not move', async () => {
    const rows = Array.from(
      { length: 20 },
      (_, index) =>
        `<shadcn-message-scroller-item message-id="m${index}"><div style="height: 100px">${index}</div></shadcn-message-scroller-item>`,
    ).join('');
    const page = await mount(`
      <shadcn-message-scroller-provider>
        <div style="height: 400px; width: 320px">
          <shadcn-message-scroller>
            <shadcn-message-scroller-viewport>
              <shadcn-message-scroller-content>${rows}</shadcn-message-scroller-content>
            </shadcn-message-scroller-viewport>
            <shadcn-message-scroller-button></shadcn-message-scroller-button>
          </shadcn-message-scroller>
        </div>
      </shadcn-message-scroller-provider>
    `);
    await settle();
    const provider = get<MessageScrollerProvider>(page, 'shadcn-message-scroller-provider');
    const scroller = part(get(page, 'shadcn-message-scroller-viewport'), 'viewport');

    provider.scrollToMessage('m2', { behavior: 'smooth' });
    const item = get(page, '[message-id="m2"]');
    // In the same task: there is nothing to animate.
    expect(Math.round(item.getBoundingClientRect().top - scroller.getBoundingClientRect().top)).toBe(0);
    await settle();
    expect(get(page, 'shadcn-message-scroller-button').getAnimations()).toHaveLength(0);
  });
});
