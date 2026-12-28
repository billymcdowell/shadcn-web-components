# API Discovery

Resolve the public contract before writing markup. These are in the installed package, `node_modules/@billy_mcdowell/shadcn-web-components/`, and on a CDN under `https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@<version>/`:

- `llms.txt`: which component to use, its import subpath, and the rules that hold for all of them.
- `custom-elements.json`: every tag with its attributes, properties, events, slots, CSS parts and CSS custom properties.
- `dist/components/<name>/llms.md` and `dist/ai/<name>/llms.md`: a guide with examples for each component.
- `dist/guides/<name>.md`: the guides of the site, such as `getting-started`, `react`, `theming`, `ai-elements` and `accessibility`. `llms.txt` lists them.

With the package installed, `npx @billy_mcdowell/shadcn-web-components docs dialog` prints the guide of a component, `docs react` that of a subject, and `docs` the list. The name of a part, such as `DialogTitle`, works too.

Use `package.json#exports` to confirm import subpaths. Inspect source only to close a gap the manifest leaves.

This package follows the design of `ui.shadcn.com`, not its React API: it has custom elements, DOM events and slots, so do not translate shadcn/ui's React examples literally. `dist/guides/coming-from-react.md` says what each part, prop and icon is here.
