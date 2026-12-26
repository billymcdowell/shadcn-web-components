---
name: use-shadcn-web-components
description: Install, load, integrate, and correctly use the published @billy_mcdowell/shadcn-web-components package in consumer applications. Use when building UI with this library from npm or a CDN in plain HTML/JavaScript, Angular, React, Vue, Lit, Svelte, or another web framework; when choosing components; or when troubleshooting registration, styles, attributes, properties, events, slots, forms, TypeScript, SSR, or framework interoperability.
---

# Use shadcn Web Components

Integrate the published library as standards-based custom elements: `shadcn-*`, and `shadcn-ai-*` for the elements of a chat or agent screen. Work in the consumer application unless the user explicitly asks to modify the library itself.

## Workflow

1. Inspect the consumer project's framework, version, package manager, entry point, global stylesheet or document shell, TypeScript setup, rendering mode, and existing library integration.
2. Determine whether the user wants npm or CDN delivery. Prefer npm with a bundler; use CDN for no-build pages or when explicitly requested. Never load the same element family from both sources.
3. Read [API discovery](references/api-discovery.md). Resolve exact tags, family imports, attributes, properties, events, slots, parts, CSS custom properties, and composition before writing markup. Do not infer an API from shadcn/ui's React components.
4. Read only the matching framework reference. For CDN delivery in any framework, also read [HTML and CDN](references/html-cdn.md):
   - Plain HTML or CDN delivery: [HTML and CDN](references/html-cdn.md)
   - Angular: [Angular](references/angular.md)
   - React or JSX: [React](references/react.md)
   - Vue: [Vue](references/vue.md)
   - Svelte: [Svelte](references/svelte.md)
   - Lit or another environment: bind with `.property=${value}` and `@event=${handler}`, or that framework's equivalent, and apply the platform rules below.
5. Load the design-token stylesheet once. Add the reset only when the application's existing reset does not conflict. Register each component family once, preferably through tree-shakeable package subpaths.
6. Implement the documented element hierarchy. Use attributes for static primitive values, DOM properties for live or non-string values, exact DOM event names for changes, slots for composition, and supported CSS custom properties for theming.
7. Preserve accessibility semantics and documented keyboard behavior. Supply visible or accessible names, labels, descriptions, and meaningful focus order. Do not reach into shadow roots.
8. Run `npx @billy_mcdowell/shadcn-web-components check` and fix what it finds. Then verify styling, interaction, keyboard use, events and `event.detail`, controlled updates, disabled/error/open states, form submission when relevant, TypeScript, and the production build.

## Installation Rules

For npm consumers:

```sh
npm install @billy_mcdowell/shadcn-web-components
```

Register only the families used:

```ts
import '@billy_mcdowell/shadcn-web-components/button';
import '@billy_mcdowell/shadcn-web-components/card';
import '@billy_mcdowell/shadcn-web-components/ai/chat';
```

Use the root import only when the application deliberately needs most or all components:

```ts
import '@billy_mcdowell/shadcn-web-components';
```

Load the default tokens once, at application level; components have no colors or spacing without them:

```ts
import '@billy_mcdowell/shadcn-web-components/styles/tokens.css';
```

With Tailwind CSS 4, import `styles/tailwind.css` after `tailwindcss` in its place. It loads the tokens and adds classes for them, such as `bg-primary`. A class on an element sets its margin, width and place. What the component draws takes a part: `class="[&::part(button)]:rounded-full"`, `class="[&::part(content)]:max-w-lg"` on a dialog's content. The Tailwind guide, `dist/guides/tailwind.md` in the package, has the rest.

Without a build step, one script from a CDN brings the components and the tokens. See [HTML and CDN](references/html-cdn.md).

Treat `reset.css` as optional. The `/styles` export is JavaScript containing Lit `CSSResult` helpers; never use it as a browser stylesheet.

## Platform Rules

- A boolean attribute is on when present: omit it for off, and never write `disabled="false"`. A few booleans are on by default, such as `show-close-button`, `close-on-click` and `auto-scroll`; turn those off with `="false"` or by setting the property to `false`. The manifest shows their default as `true`.
- Set objects, arrays and live values as element properties.
- Listen to the exact event name and read `event.detail`. Events named `…-open-change`, `…-value-change`, `…-checked-change` and `…-pressed-change` fire before a user's change, and `preventDefault()` refuses it. Setting a property from a script fires nothing.
- Form controls are submitted with their form under `name`, and fire native `input` and `change`.
- There is no icon element. Put an inline `<svg>` with `stroke="currentColor"` in the component, which sizes it. An icon package of the framework, such as `lucide-react`, works too.
- Preserve the documented parent-child hierarchy of compound families such as cards, dialogs, menus, selects, tabs, and accordions.
- Do not query, mutate, or style private shadow-root nodes. Use public properties, events, slots, parts, and CSS custom properties.
- Components read every token from the page, so override tokens on `:root` or a container, with complete values such as `oklch(...)`.
- The theme is light by default. `.dark` or `data-theme="dark"` makes any element and its subtree dark, and `.light` or `data-theme="light"` switches back. The operating system setting is not followed unless the application toggles the class itself.
- A theme copied from ui.shadcn.com works when it loads after `tokens.css`; if the application switches with `data-theme`, widen its `.dark` selector to `.dark, [data-theme='dark']`.
- Importing the package on a server is safe, and nothing is rendered there: shadow roots cannot be server-rendered.
- Wait for registration with `customElements.whenDefined('shadcn-...')` before imperative calls that depend on an upgraded element.
- Text from a model or a tool goes into `textContent` or a property, never `innerHTML`.

## Completion Gate

Do not call the integration complete until:

- `npx @billy_mcdowell/shadcn-web-components check` finds no mistakes. It reads every template syntax of the project and names each element, attribute, value and event that does not exist, and each import that is missing. A browser reports none of these.
- The delivery method, version, token stylesheet, and imports agree.
- Every tag, property, event, slot, and hierarchy is supported by the manifest or component guide.
- The consumer framework recognizes custom elements and uses its correct property/event syntax.
- No duplicate registration source or React-component-only shadcn API remains.
- Type checking and the production build pass, and the changed interaction is exercised in a browser when feasible.

Report the components and import paths used, delivery method, framework-specific configuration, verification performed, and any browser or accessibility checks that remain manual.
