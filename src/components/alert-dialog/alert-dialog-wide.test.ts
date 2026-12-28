/**
 * Its own file: WebKit does not apply a media query that changes after a
 * stylesheet is in use, so the screen is widened before the first dialog renders.
 */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page as screen } from 'vitest/browser';
import { get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';

const narrow = { width: window.innerWidth, height: window.innerHeight };

async function opened(contentAttributes = '') {
  const page = await mount(`
    <shadcn-alert-dialog open>
      <shadcn-alert-dialog-content ${contentAttributes}>
        <shadcn-alert-dialog-header>
          <shadcn-alert-dialog-media><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /></svg></shadcn-alert-dialog-media>
          <shadcn-alert-dialog-title>Delete chat?</shadcn-alert-dialog-title>
          <shadcn-alert-dialog-description>This cannot be undone.</shadcn-alert-dialog-description>
        </shadcn-alert-dialog-header>
        <shadcn-alert-dialog-footer>
          <shadcn-alert-dialog-cancel>Keep it</shadcn-alert-dialog-cancel>
          <shadcn-alert-dialog-action>Delete it</shadcn-alert-dialog-action>
        </shadcn-alert-dialog-footer>
      </shadcn-alert-dialog-content>
    </shadcn-alert-dialog>
  `);
  const panel = part(get(page, 'shadcn-alert-dialog-content'), 'content');
  await Promise.all(panel.getAnimations().map((animation) => animation.finished));
  await settle();
  const box = (selector: string) => get(page, selector).getBoundingClientRect();
  return {
    panel: panel.getBoundingClientRect(),
    media: part(get(page, 'shadcn-alert-dialog-media'), 'media').getBoundingClientRect(),
    title: box('shadcn-alert-dialog-title'),
    cancel: box('shadcn-alert-dialog-cancel'),
    action: box('shadcn-alert-dialog-action'),
  };
}

describe('shadcn-alert-dialog on a wide screen', () => {
  beforeAll(() => screen.viewport(800, narrow.height));
  afterAll(() => screen.viewport(narrow.width, narrow.height));

  test.each([
    ['ltr', 'left'],
    ['rtl', 'right'],
  ])('in %s the media is at the %s of the title, and the answers are at the end', async (dir, side) => {
    document.documentElement.dir = dir;

    const { panel, media, title, cancel, action } = await opened();

    expect(panel.width).toBe(384);
    expect(media.top).toBeLessThan(title.bottom);
    if (side === 'left') {
      expect(media.right).toBeLessThanOrEqual(title.left);
      expect(cancel.right).toBeLessThan(action.left);
      expect(panel.right - action.right).toBeCloseTo(16, 1);
    } else {
      expect(media.left).toBeGreaterThanOrEqual(title.right);
      expect(action.right).toBeLessThan(cancel.left);
      expect(action.left - panel.left).toBeCloseTo(16, 1);
    }
  });

  test('size="sm" stays narrow, with the media on top', async () => {
    const { panel, media, title, cancel, action } = await opened('size="sm"');

    expect(panel.width).toBe(320);
    expect(media.bottom).toBeLessThanOrEqual(title.top);
    expect(cancel.top).toBe(action.top);
  });
});
