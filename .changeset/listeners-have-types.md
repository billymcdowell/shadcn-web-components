---
"@billy_mcdowell/shadcn-web-components": minor
---

In TypeScript, `addEventListener` knows the components' events: `dialog.addEventListener('dialog-open-change', (event) => event.detail.open)` needs no cast. The package root brings the types; with imports of single components, add `import type {} from '@billy_mcdowell/shadcn-web-components/dom'` once.
