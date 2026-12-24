/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet is
 * in use, so it has to be set before the first panel renders.
 */
import { beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { click, mount, part, settle } from '../../../test/helpers.js';
import './index.js';

const item = (value: string) => `
  <shadcn-accordion-item value="${value}">
    <shadcn-accordion-trigger>Title ${value}</shadcn-accordion-trigger>
    <shadcn-accordion-content><p>Body of ${value}</p></shadcn-accordion-content>
  </shadcn-accordion-item>`;

describe('shadcn-accordion under reduced motion', () => {
  beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

  test('one section gives way to another at once', async () => {
    const page = await mount(`<shadcn-accordion>${item('a')}${item('b')}</shadcn-accordion>`);
    const [first, second] = page.querySelectorAll('shadcn-accordion-trigger');
    const panels = [...page.querySelectorAll('shadcn-accordion-content')].map((each) => part(each, 'panel'));

    for (const [shown, hidden, trigger] of [
      [0, 1, first],
      [1, 0, second],
    ] as const) {
      await click(part(trigger, 'trigger'));
      await settle();
      expect(panels.flatMap((panel) => panel.getAnimations())).toHaveLength(0);
      expect(panels[shown].getBoundingClientRect().height).toBeGreaterThan(10);
      expect(panels[hidden].getBoundingClientRect().height).toBe(0);
    }
  });
});
