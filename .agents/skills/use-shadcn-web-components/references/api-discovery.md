# API Discovery

Resolve the public contract before writing markup. Both files are in the installed package, `node_modules/@billy_mcdowell/shadcn-web-components/`, and on a CDN under `https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@<version>/`:

- `llms.txt`: which component to use, its import subpath, and the rules that hold for all of them.
- `custom-elements.json`: every tag with its attributes, properties, events, slots, CSS parts and CSS custom properties.

In a checkout of the library, `npm run generate` also writes a guide with examples for each component, at `src/components/<name>/llms.md` or `src/ai/<name>/llms.md`.

Use `package.json#exports` to confirm import subpaths. Inspect source only to close a gap the manifest leaves.

This package follows the design of `ui.shadcn.com`, not its React API: it has custom elements, DOM events and slots, so do not translate shadcn/ui's React examples literally.
