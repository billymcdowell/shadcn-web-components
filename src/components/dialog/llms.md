# Dialog

> A modal window for focused content or a short task.

- **Package:** `@billy_mcdowell/shadcn-web-components/dialog`
- **Elements:** `<shadcn-dialog>`, `<shadcn-dialog-portal>`, `<shadcn-dialog-overlay>`, `<shadcn-dialog-content>`, `<shadcn-dialog-trigger>`, `<shadcn-dialog-close>`, `<shadcn-dialog-title>`, `<shadcn-dialog-description>`, `<shadcn-dialog-header>`, `<shadcn-dialog-footer>`
- **Source:** [dialog.ts](./dialog.ts)
- **Stories:** [dialog.stories.ts](./dialog.stories.ts)

## When to use

Use Dialog for forms, details, or workflows that temporarily interrupt the page.

Do not use it when confirming a destructive action; use Alert Dialog.

## Import

Importing the component subpath registers every custom element in this component family:

```js
import '@billy_mcdowell/shadcn-web-components/dialog';
```

**Dependencies:** Dialog uses `focus-trap` and `@lit/context`. npm installs them automatically. On a CDN, add both to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).

The package root also registers all components, but the subpath is preferable when the application only needs this family. Load the library design tokens once at application level; see [the root agent index](../../../llms.txt).

## Example

```html
<shadcn-dialog>
  <shadcn-dialog-trigger>Edit profile</shadcn-dialog-trigger>
  <shadcn-dialog-content>
    <shadcn-dialog-header><shadcn-dialog-title>Edit profile</shadcn-dialog-title><shadcn-dialog-description>Update your public details.</shadcn-dialog-description></shadcn-dialog-header>
    <shadcn-dialog-footer><shadcn-dialog-close>Done</shadcn-dialog-close></shadcn-dialog-footer>
  </shadcn-dialog-content>
</shadcn-dialog>
```

For Lit templates, use the same markup inside a Lit `html` tagged template. Set non-string or frequently changing values with property bindings such as `.value=${value}`; use `?disabled=${disabled}` for boolean attributes and `@event-name=${handler}` for events.

## Accessibility

Always include `shadcn-dialog-title`; add a description when it improves context. Focus is trapped while open and returned to the trigger on close.

## Do

- Prefer the component’s public attributes, properties, events, and slots over reaching into its shadow root.
- Keep the element hierarchy shown in the example when this is a compound component.
- Listen to the documented public custom events at the component boundary.

## Don't

- Do not recreate built-in component state with parallel classes or hidden DOM.
- Do not query or style private nodes inside the shadow root.
- Do not invent React-style props such as `onValueChange`; web components use attributes/properties and DOM events.

## Public API

### `<shadcn-dialog>`

Part of this component family.

**Attributes**

| Attribute | Type | Default | Purpose |
| --- | --- | --- | --- |
| `open` | `boolean` | `false` | No description provided. |

**Events**

| Event | Type | When |
| --- | --- | --- |
| `open` | `CustomEvent` | Emitted by this element. |
| `close` | `CustomEvent` | Emitted by this element. |

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-portal>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-overlay>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-content>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-trigger>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-close>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-title>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-description>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-header>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

### `<shadcn-dialog-footer>`

Part of this component family.

**Attributes**

_None._

**Events**

_None._

**Slots**

_None._

**CSS custom properties**

_None._

## Agent checklist

1. Import the `/dialog` subpath exactly once in the application bundle.
2. Use the documented element hierarchy and give interactive controls visible or accessible names.
3. Use attributes for declarative initial values; use DOM properties for live values and non-string data.
4. Subscribe with `addEventListener` or Lit's `@event` syntax using the exact event names above.
5. Test keyboard operation, focus visibility, disabled state, and the relevant empty/error/open state.
