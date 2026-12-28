import { describe, expect, test } from 'vitest';
import * as library from '../index.js';
import { FloatingContent } from '../components/_internal/floating-content.js';
import { ModalContent } from '../components/_internal/modal.js';
import tokens from './tokens.css?raw';

/** The tags of what opens over the page. */
const overlays = Object.values(library as Record<string, unknown>)
  .filter((value): value is CustomElementConstructor => typeof value === 'function')
  .filter(({ prototype }) => prototype instanceof FloatingContent || prototype instanceof ModalContent)
  .flatMap((element) => customElements.getName(element) ?? []);

/** What shows of a tag on a page that has the stylesheet but not the components yet. */
function shownBeforeStart(tag: string): boolean {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const page = frame.contentDocument!;
  page.body.innerHTML = `<style>${tokens}</style><${tag}>Text</${tag}>`;
  const shown = page.querySelector(tag)!.getClientRects().length > 0;
  frame.remove();
  return shown;
}

describe('before the components start', () => {
  test.each(overlays)('the text of a closed %s does not show', (tag) => {
    expect(shownBeforeStart(tag)).toBe(false);
  });

  test('the text of other components does', () => {
    expect(['shadcn-button', 'shadcn-card', 'shadcn-dialog-trigger'].map(shownBeforeStart)).toEqual([true, true, true]);
  });
});
