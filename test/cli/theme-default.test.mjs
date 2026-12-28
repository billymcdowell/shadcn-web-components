import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colorTokens, defaultDesign, resolveTheme } from '../../cli/lib/theme/index.mjs';
import { darkTokens, lightTokens, rootTokens } from './tokens-css.mjs';

test('the default design gives the colors of tokens.css, token for token', () => {
  const { light, dark } = resolveTheme(defaultDesign);
  for (const { name } of colorTokens) {
    assert.equal(light[name], lightTokens[name], `light ${name}`);
    assert.equal(dark[name], darkTokens[name], `dark ${name}`);
  }
  assert.equal(Object.keys(light).length, colorTokens.length);
});

test('the default design shares only the radius, which is the one in tokens.css', () => {
  assert.deepEqual(resolveTheme(defaultDesign).shared, { radius: rootTokens.radius });
});
