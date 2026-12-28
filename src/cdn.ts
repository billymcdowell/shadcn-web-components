/**
 * The whole library as one file, for a page without a build step: every element,
 * what they depend on, and the tokens. `scripts/build-cdn.mjs` makes `dist/cdn.js` of it.
 */
import tokens from './styles/tokens.css?raw';

export * from './index.js';

// In a layer, so that a theme in any stylesheet of the page wins, wherever it stands.
const sheet = new CSSStyleSheet();
sheet.replaceSync(`@layer shadcn-tokens {${tokens}}`);
document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets];

// Every element is registered here, so one that is not does not exist. The browser says nothing about it.
addEventListener('load', () => {
  const unknown = [...document.querySelectorAll(':not(:defined)')].map((element) => element.localName);
  for (const tag of new Set(unknown.filter((name) => name.startsWith('shadcn-')))) {
    console.warn(`<${tag}> is not an element of shadcn Web Components. Its llms.txt lists them.`);
  }
});
