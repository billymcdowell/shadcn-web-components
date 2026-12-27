---
"@billy_mcdowell/shadcn-web-components": minor
---

Add the Theme Designer to the docs site. Set a gray, a brand color of your own, fonts, radius, shadow and spacing, and see the components change as you do.

Add `theme <code>` to the package's command. It writes the design into your project: one `shadcn-theme.css`, one import line after `tokens.css`, and the font packages it needs. Run it again to change the design. If you edited the file, it asks first, or needs `--overwrite`. It works in Vite, Next.js, SvelteKit, Nuxt, Astro, Angular, React Router, Laravel and plain HTML pages, and takes preset codes from ui.shadcn.com/create.

```bash
npx @billy_mcdowell/shadcn-web-components@latest theme <code>
```

`--dry-run` shows what would change, and `--css` prints the CSS only.
