# Plain HTML and CDN

With a bundler, import the npm subpaths. Without a build step, load one script. It has every element, what they depend on, and the tokens: no stylesheet, no import map.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@<version>/dist/cdn.js"></script>
<style>
  body { background: var(--background); color: var(--foreground); font-family: var(--font-sans); }
</style>

<shadcn-checkbox id="updates" name="updates" value="yes"></shadcn-checkbox>
<shadcn-toaster></shadcn-toaster>
<script type="module">
  import { toast } from 'https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@<version>/dist/cdn.js';

  document.querySelector('#updates').addEventListener('change', (event) => toast(event.target.checked ? 'On' : 'Off'));
</script>
```

- Put the exact version in, and write the same address every time. Two addresses load the library twice, and the second one throws, because a tag can be registered only once.
- It works where a page may load scripts only from jsDelivr, such as a Claude Artifact.
- The page's own `:root { --primary: … }` wins over the tokens in the file.
- A `<shadcn-…>` tag that does not exist is named in the browser's console.
- To load single components instead, see [Only the components you use](https://github.com/billymcdowell/shadcn-web-components/blob/main/src/getting-started.mdx#only-the-components-you-use): it needs a stylesheet and an import map.
- Under a Content Security Policy, name `https://cdn.jsdelivr.net` in `script-src`.
- HTML has no self-closing tags for elements: write `<shadcn-input></shadcn-input>`, not `<shadcn-input />`.
