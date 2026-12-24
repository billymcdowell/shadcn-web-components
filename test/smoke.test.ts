import { describe, expect, test, vi } from 'vitest';
import { mount, settle } from './helpers.ts';

// Globs, so that a new component is covered without editing this file.
import.meta.glob(['../src/components/*/index.ts', '../src/ai/*/index.ts'], { eager: true });
const sources = import.meta.glob<string>(
  ['../src/components/*/*.ts', '../src/ai/*/*.ts', '!**/*.stories.ts', '!**/*.test.ts'],
  { eager: true, query: '?raw', import: 'default' },
);
const tags = Object.values(sources)
  .flatMap((source) => [...source.matchAll(/@customElement\(['"]([^'"]+)['"]\)/g)])
  .map((match) => match[1])
  .sort();

describe('every element', () => {
  test('is found in the sources', () => {
    expect(tags.length).toBeGreaterThan(100);
  });

  test.each(tags)('<%s> registers, renders and is removed without errors', async (tag) => {
    const errors: unknown[] = [];
    const record = (event: ErrorEvent) => errors.push(event.message);
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));
    window.addEventListener('error', record);
    try {
      const constructor = customElements.get(tag);
      expect(constructor).toBeDefined();

      // A constructor that sets an attribute works in markup and fails here.
      expect(document.createElement(tag)).toBeInstanceOf(constructor);

      const element = (await mount(`<${tag}></${tag}>`)).firstElementChild;
      expect(element).toBeInstanceOf(constructor);
      expect(element?.shadowRoot).not.toBeNull();

      element?.remove();
      await settle();
    } finally {
      window.removeEventListener('error', record);
      consoleError.mockRestore();
    }
    expect(errors).toEqual([]);
  });
});
