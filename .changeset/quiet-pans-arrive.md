---
"@billy_mcdowell/shadcn-web-components": minor
---

Packaging fixes. Every import path from 0.2.1 still works.

- The type declarations for `./popover` now resolve under `node16` and `nodenext` module resolution.
- Type declarations keep their documentation comments.
- `sideEffects` is declared, so bundlers can drop unused code without dropping element registrations.
- The package includes its MIT `LICENSE` file and declares `node >=20`.
- Dependencies are now `lit ^3.3.3`, `@floating-ui/dom ^1.8.1` and `focus-trap ^8.2.6`. If you use an import map, update those versions in it.
- The guides now point to the stylesheets that are in the package, under `dist/styles/`. The `src/styles/` paths they showed before do not exist there.
