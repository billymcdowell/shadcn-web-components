/**
 * The stylesheets a page loads are written from the same source as the styles a
 * component adopts. After a change there, `npx vitest run src/styles -u`.
 */
import type { CSSResult } from 'lit';
import { describe, expect, test } from 'vitest';
import { noScrollbar } from './no-scrollbar.js';
import { scrollFade } from './scroll-fade.js';
import { shimmer } from './shimmer.js';
import { typeset } from './typeset.js';

const files: [string, CSSResult][] = [
  ['no-scrollbar', noScrollbar],
  ['scroll-fade', scrollFade],
  ['shimmer', shimmer],
  ['typeset', typeset],
];

describe('the stylesheet files', () => {
  test.each(files)('%s.css says what its source says', async (name, source) => {
    const file = [
      `/* Written from ${name}.ts. Do not edit: change that file. */`,
      '/*! Adapted from shadcn/ui, MIT License, Copyright (c) 2023 shadcn. See THIRD-PARTY-NOTICES.md. */',
      `${source.cssText}\n`,
    ].join('\n');
    await expect(file).toMatchFileSnapshot(`./${name}.css`);
  });
});
