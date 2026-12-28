---
"@billy_mcdowell/shadcn-web-components": minor
---

One script is enough on a page without a build step. `dist/cdn.js` has every element, what they depend on and the tokens, so the page needs no stylesheet and no import map:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@latest/dist/cdn.js"></script>
```

It also names, in the browser's console, any `<shadcn-…>` tag that does not exist. Loading single components with an import map still works.
