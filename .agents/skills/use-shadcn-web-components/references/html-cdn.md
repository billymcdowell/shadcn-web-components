# Plain HTML and CDN

With a bundler, import the npm subpaths. Without a build step, load the stylesheet, an import map for the dependencies, then one module for each component:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@<version>/dist/styles/tokens.css">

<script type="importmap">
  {
    "imports": {
      "lit": "https://esm.sh/lit@3",
      "lit/": "https://esm.sh/lit@3/",
      "@lit/context": "https://esm.sh/@lit/context@1",
      "@floating-ui/dom": "https://esm.sh/@floating-ui/dom@1",
      "chart.js": "https://esm.sh/chart.js@4",
      "shiki/": "https://esm.sh/shiki@4/"
    }
  }
</script>
<script type="module" src="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@<version>/dist/components/button/index.js"></script>
```

- The path is `dist/components/<name>/index.js`, or `dist/ai/<name>/index.js` for an AI element. `dist/index.js` loads them all.
- `chart.js` matters only to Chart, and `shiki/` only to Code Block.
- Keep the import map before the first module script. Pin the version of this package in production.
- Load the distributed modules as they are, not a CDN's `+esm` build of this package.
- Under a Content Security Policy, name the CDN hosts in `script-src` and `style-src`, and give the import map a nonce or a hash.

```html
<shadcn-checkbox id="updates" name="updates" value="yes"></shadcn-checkbox>
<script>
  const checkbox = document.querySelector('#updates');
  checkbox.addEventListener('change', () => console.log(checkbox.checked));
</script>
```
