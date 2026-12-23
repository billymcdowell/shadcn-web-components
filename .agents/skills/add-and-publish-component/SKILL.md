---
name: add-and-publish-component
description: Add, change, test, document, version and publish components in the shadcn-web-components repository. Use whenever creating a component, porting a shadcn/ui component to Lit, fixing or finishing a component, preparing a component pull request, or releasing to npm.
---

# Add and Publish a Component

## Folder

A component is one folder. Elements in `src/components/` are tagged `shadcn-<name>` and imported from `.../<name>`. AI elements in `src/ai/` are tagged `shadcn-ai-<name>` and imported from `.../ai/<name>`.

| File | Holds |
| --- | --- |
| `<name>.ts` | The elements, built with Lit |
| `index.ts` | Every public class and type |
| `<name>.test.ts` | Browser tests |
| `<name>.stories.ts` | Storybook stories, `title: 'Components/<Title>'`, `tags: ['autodocs']` |
| `demo.html` | The gallery section |
| `meta.mjs` | Text for the generated docs and lists |

Adding a folder needs no edit to `package.json` or to any list.

## Tests first

Write the failing test, watch it fail for the right reason, then write the code.

- Import helpers from `../../../test/helpers.js`: mount markup, real keys and clicks, names, roles and descriptions from the accessibility tree, and `axeViolations` in light and dark.
- Test what a user meets: clicks, keys, focus, form data, accessible names. Not private fields or class names.
- Cover light, dark, right-to-left, reduced motion, disabled and an `overflow: hidden` parent where they apply.
- A `test.fails` test records a known bug. When your change fixes it, change it to `test`. Never delete or weaken a test.
- While working, run `npx vitest run <name> --project chromium`. Run `npx vitest run <name>` once at the end. A browser that cannot start locally is skipped with a warning; CI runs all three.

## Code

- Import local modules with `.js` extensions. No browser globals at module load.
- Name events `<name>-<what>`, bubbling and composed, with documented detail.
- Register each element with `@customElement` and add it to `HTMLElementTagNameMap`.
- Document elements, properties, events, slots, parts and CSS custom properties in JSDoc. The API tables are generated from it.
- Use native semantics first. Clean up listeners when the element disconnects.
- No TODOs, commented-out code or `any`.

## meta.mjs and demo.html

Copy both from a neighbouring component.

- `meta.mjs`: `title`, `summary`, `useWhen`, `avoidWhen`, `category`, `gallery`, `example`, and optionally `accessibility`, `rules`, `dependencies`, `guide`. The generator names the allowed `category` and `gallery` values if one is wrong.
- `demo.html`: a `<section class="demo">` with its opening and closing tags on their own lines, then optionally `<style>` and `<script>`. The script runs after the library loads, with `library` in scope.

## Generated files

`npm run generate` writes them. Never edit them by hand.

- Commit: `src/index.ts`, `src/components/index.ts`, and the component list in `README.md`. CI fails when they are stale.
- Ignored by git, produced by the build: `custom-elements.json`, `llms.txt`, each `llms.md` and `guide.mdx`, `src/component-status.mdx`, `examples/example.html`.

If two branches conflict in a committed generated file, run `npm run generate` again.

## Changeset

Add `.changeset/<name>.md`. Do not edit the version or changelog.

```markdown
---
"@billy_mcdowell/shadcn-web-components": minor
---

What changed for people who use the library, and what they must do.
```

`minor` for a new component, `patch` for a fix, `major` for a breaking change.

## Checks

```bash
npm run check
git diff --check
git status --short
```

`check` runs what CI runs: lint, stale generated files, type check, build, exports, package contents, size limits, tests and the Storybook build. Raise a size limit in `package.json` only for a real increase, and say why.

Then look at the component in Storybook (`npm run storybook`) and the gallery (`npm run dev`, then `/shadcn-web-components/examples/example.html`), in light and dark.

## Publishing

Publish only when the user asks. Merging a changeset to `main` makes the release workflow open a version pull request; merging that one publishes. After publishing, check the version on npm, the root and `/<name>` imports, and the deployed Storybook before reporting success.
