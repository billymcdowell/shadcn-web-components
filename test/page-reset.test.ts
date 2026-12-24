import { describe, expect, test } from 'vitest';
import { mount } from './helpers.ts';

// Globs, so that a new component is covered without editing this file.
import.meta.glob(['../src/components/*/index.ts', '../src/ai/*/index.ts'], { eager: true });
const demos = import.meta.glob<string>(['../src/components/*/demo.html', '../src/ai/*/demo.html'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

/** What Tailwind's reset takes from every element. A page's rule beats a plain `:host` rule. */
const reset = '* { margin: 0; padding: 0; border: 0 solid; }';

const boxes = (page: Element) =>
  [...page.querySelectorAll('*')]
    .filter((element) => element.localName.startsWith('shadcn-'))
    .map((element) => {
      const { margin, padding, borderWidth } = getComputedStyle(element);
      return `<${element.localName}> margin ${margin}, padding ${padding}, border ${borderWidth}`;
    });

describe('a page that resets every element', () => {
  test.each(Object.entries(demos).map(([path, demo]) => [path.split('/').slice(-2)[0], demo]))(
    'leaves the boxes of %s alone',
    async (_name, demo) => {
      const page = await mount(demo);
      const before = boxes(page);

      const style = document.createElement('style');
      style.textContent = reset;
      page.append(style);

      expect(boxes(page)).toEqual(before);
    },
  );

  test.each([
    ['shadcn-field-description', '<shadcn-field><shadcn-field-description>@</shadcn-field-description></shadcn-field>'],
    ['shadcn-dialog-description', '<shadcn-dialog-description>@</shadcn-dialog-description>'],
    ['shadcn-accordion-content', '<shadcn-accordion-content>@</shadcn-accordion-content>'],
    ['shadcn-alert-description', '<shadcn-alert><shadcn-alert-description>@</shadcn-alert-description></shadcn-alert>'],
    ['shadcn-item-description', '<shadcn-item><shadcn-item-description>@</shadcn-item-description></shadcn-item>'],
    ['shadcn-empty-description', '<shadcn-empty-description>@</shadcn-empty-description>'],
    ['shadcn-typography', '<shadcn-typography>@</shadcn-typography>'],
  ])('leaves a link in the text of %s underlined', async (_name, markup) => {
    const page = await mount(
      `<style>a { color: inherit; text-decoration: none }</style>${markup.replace('@', 'See <a href="#x">the terms</a>.')}`,
    );

    expect(getComputedStyle(page.querySelector('a')!).textDecorationLine).toBe('underline');
  });
});
