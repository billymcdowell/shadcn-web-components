---
name: add-and-publish-component
description: Add, change, test, document, version and publish components in the shadcn-web-components repository. Use whenever creating a component, porting a shadcn/ui component to Lit, fixing or finishing a component, preparing a component pull request, or releasing to npm.
metadata:
  internal: true
---

# Add and Publish a Component

## Folder

A component is one folder. Elements in `src/components/` are tagged `shadcn-<name>` and imported from `.../<name>`. AI elements in `src/ai/` are tagged `shadcn-ai-<name>` and imported from `.../ai/<name>`.

| File | Holds |
| --- | --- |
| `<name>.ts` | The elements, built with Lit |
| `index.ts` | Every public class and type |
| `<name>.test.ts` | Browser tests |
| `<name>.stories.ts` | Storybook stories, `title: 'Components/<Title>'`, or `'AI/<Title>'` for an AI element, `tags: ['autodocs']` |
| `demo.html` | The gallery section |
| `meta.mjs` | Text for the generated docs and lists |

Adding a folder needs no edit to `package.json` or to any list.

## Tests first

Write the failing test, watch it fail for the right reason, then write the code.

- Import helpers from `../../../test/helpers.js`: mount markup, real keys and clicks, names, roles and descriptions from the accessibility tree, and `axeViolations` in light and dark.
- Test what a user meets: clicks, keys, focus, form data, accessible names. Not private fields or class names.
- Cover light, dark, right-to-left, reduced motion, disabled and an `overflow: hidden` parent where they apply.
- The contrast themes of Windows drop every background and shadow. A state, an edge or a line drawn with one needs something else: `chosenStyle` from `_internal/state-styles.ts`, or a transparent outline. Add it to `test/forced-colors.test.ts`.
- A `test.fails` test records a known bug. When your change fixes it, change it to `test`. Never delete or weaken a test.
- While working, run `npx vitest run <name> --project chromium`. Run `npx vitest run <name>` once at the end. A browser that cannot start locally is skipped with a warning; CI runs all three.

## Code

- Import local modules with `.js` extensions. No browser globals at module load.
- Name events `<name>-<what>`, bubbling and composed, with documented detail. An event named `…-open-change`, `…-value-change`, `…-checked-change` or `…-pressed-change` fires before a user's change, is cancelable, and is silent when a script sets the property.
- Give an event whose name the code builds an `@fires` line, or the manifest lacks it.
- Mark each element with `@customElement` from `_internal/define.js`, not from Lit, and add it to `HTMLElementTagNameMap`. Call `defineElements()` once, after the last class of the file. `_internal/define.ts` says why.
- Document elements, properties, events, slots, parts and CSS custom properties in JSDoc. The API tables are generated from it.
- Use native semantics first. Clean up listeners when the element disconnects.
- No TODOs, commented-out code or `any`.

## Form controls

Extend a base from `src/components/_internal/`, so the control behaves like a native one:

| Base | For | Copy from |
| --- | --- | --- |
| `FormElement` | No value: buttons | `button/button.ts` |
| `FormControl` | A value or a checked state | `input/input.ts` |

The base gives `form`, `labels`, `name`, `disabled` (also from a fieldset), focus, label clicks, `autofocus` and the host's ARIA. `FormControl` adds `required`, form data, validity, reset, restore, `input` and `change` events and the invalid state. The subclass does this:

1. Render one native element and return it from the `control` getter. Prefer a native `input`, `textarea` or `select`, because validity, messages and events then come from the browser. A checkbox is `<input type="checkbox">`, a switch adds `role="switch"`.
2. Bind `?disabled=${this.isDisabled}` and `?required=${this.required}` on it.
3. Implement `formValue()`, `writeControl()`, `readControl()`, `resetValue()` and `restoreValue()`.
4. Give `value` (or `checked`) a setter that ends with `this.syncForm()`. Leave it unreflected: a reset reads the attribute.
5. Add extra ARIA or native attributes to the list: `static override forwardedAttributes = [...FormControl.forwardedAttributes, 'enterkeyhint']`.
6. Style the error on `[aria-invalid='true']`. It appears after the user acts; `:invalid` matches on page load.

Call `super` in every lifecycle and form callback you override.

With no native form element inside, also override `validate()`, make `readControl()` empty and call `commitUserChange()` when the user changes the state. The `TestCheckbox` and `TestSwitch` elements in `_internal/form-control.test.ts` are the smallest examples of both kinds.

## Names and descriptions

`aria-labelledby="title"` cannot cross a shadow root. `NamingController` (`_internal/naming.ts`) carries the host's `aria-label`, `aria-labelledby`, `aria-describedby`, `title`, `aria-controls` and labels to one element inside. Form controls already have it. Anything else adds it:

```ts
new NamingController(this, {
  target: () => this.renderRoot.querySelector('[role="dialog"]'),
  labelledBy: () => [this.querySelector('shadcn-dialog-title')],
  describedBy: () => [this.querySelector('shadcn-dialog-description')],
});
```

Put the role and the name on that real element, not on `ElementInternals`: the test helper cannot read internals in Firefox and WebKit. Call the controller's `update()` when the elements it returns change without the DOM changing.

## Overlays

Anything that opens uses the bases in `src/components/_internal/`, so Escape, outside presses and focus behave the same everywhere:

| Base | For | Copy from |
| --- | --- | --- |
| `OverlayRoot` | The element that holds `open` | `popover/popover.ts` |
| `OverlayTrigger` | The element that wraps the user's control | `popover/popover.ts` |
| `ModalContent` | Content that makes the page inert: dialogs, sheets, drawers | `dialog/dialog-content.ts` |
| `FloatingContent` | Content beside its trigger: popovers, menus, tooltips, pickers | `popover/popover.ts` |

**Root.** Extend `OverlayRoot`, set `openChangeEvent = '<name>-open-change'` and pass the element down with a context. Call `requestOpenChange(open, reason)` for everything a user does. It fires the cancelable event and returns `false` if refused. Set `open` only for a script's change, which fires nothing. The reasons are `trigger-press`, `close-press`, `escape-key`, `outside-press` and `focus-out`, and for menus `item-press` (an item was chosen) and `trigger-hover`; add no others without need.

**Trigger.** Extend `OverlayTrigger` and return the root from `get root()`. Set `popupRole` if it does not open a dialog, and override `press()` if it does not toggle. The ARIA goes on the user's control, or on the wrapper when it holds only text. An element that wraps a control but opens nothing, such as a close element, uses `TriggerController` and `triggerStyles` itself.

**Modal.** Extend `ModalContent`. Set `titleElement` and `descriptionElement` to tag names, and for an alert set `dialogRole = 'alertdialog'`. Override `dismissOnOutsidePress` or `dismissOnEscape` to refuse, `renderPanel()` to add to the panel, and style `.overlay` and `.panel`. Provide `dialogContext`, or extend `Dialog` as `sheet/sheet.ts` does. A panel that slides in from an edge sets `overflow: clip` on `dialog, dialog:modal` and scrolls inside itself, or taking focus scrolls it into view mid-animation. Do not give an open dialog's overlay or panel an animation that holds its end state: a drag has to be able to move them.

**Floating.** Extend `FloatingContent`, list `floatingStyles` first in `styles`, style `.surface`, and return the root from `get root()`. It has `side`, `align`, `sideOffset`, `alignOffset` and `collisionPadding`; set other defaults in the class. Override what differs:

- `surfaceRole`: the surface's ARIA role.
- `takesFocus`: a popover or menu `true`, a tooltip `false` (the default).
- `dismissOnFocusOut`: `true` if focus leaving closes it.
- `anchor`: an element, or a point `{ x, y }` for a context menu.
- `renderSurface()`: add an element with class `arrow` for an arrow.

The surface has `data-side`, `data-align` and `--available-height`, `--available-width`, `--anchor-width`, `--anchor-height` and `--transform-origin`. The host mirrors `data-state`, `data-side` and `data-align`. A closed `popover` element is hidden by the browser; set `display` only under `.surface:popover-open`.

Something that floats without being a `FloatingContent` uses `FloatingController` and the layer stack itself: `openLayer(layer, opener)`, show it, `raiseAbove(layer)`; `closeLayer(layer, reason)` when it closes; `removeLayer(layer)` when it leaves the page. The stack only asks a layer to close, through `dismiss`.

**Keys inside an overlay.** The stack closes the top layer on Escape unless something called `preventDefault()` first. Call it only when the key did something else.

**Text and switches.** Text the library shows or announces can be overridden, such as `close-label`. A boolean that is on by default uses the `onByDefault` converter and is turned off with `="false"`.

### Menus

Menus are built on one engine: `_internal/menu.ts` (root, trigger, content, submenu) and `_internal/menu-items.ts` (items, checkbox and radio items, sub trigger, groups, label, separator, shortcut). Dropdown Menu, Context Menu and Menubar use it. To add another, copy `dropdown-menu/dropdown-menu.ts`: it subclasses each class under its own tag and documents it. Fix behaviour and look in the engine, not in a component.

- The root sets `menuName`. Events are `<menuName>-open-change`, `-sub-open-change`, `-select`, `-checked-change` and `-value-change`.
- Parts find each other by class, walking up the flat tree. No context and no tag names.
- `root.openMenu(focus, { trigger, reason })` opens from anywhere; `focus` is `first`, `last`, `menu` or `none`. `root.closeAll(reason)` closes every level and returns focus.
- A context menu has no `MenuTrigger`. Its content returns a point from `anchor`, calls `requestUpdate()` after moving it, and needs a name, because it has no trigger to take one from.
- A menubar overrides `arrowPast(step)` on the root, which gets the inline arrows no item used. It overrides `focusTargets()` too, or a menu opened by hover returns focus to where it was. Switch on `pointermove`, not `pointerover`, which also fires when something moves under a resting pointer.
- Keys reach the menu only from an item or the panel. Other controls inside keep their own, apart from Tab, Escape, and Up and Down in a single-line text field.

Test with real presses and keys: Escape and outside press with a second overlay open, keyboard only from trigger to close, focus return, `overflow: hidden`, and reduced motion in its own file, because WebKit does not apply a preference changed halfway through a file.

## meta.mjs and demo.html

Copy both from a neighbouring component.

- `meta.mjs`: `title`, `summary`, `useWhen`, `avoidWhen`, `category`, `gallery`, `example`, and optionally `accessibility`, `rules`, `dependencies`, `guide`. The generator names the allowed `category` and `gallery` values if one is wrong.
- `demo.html`: a `<section class="demo">` with its opening and closing tags on their own lines, then optionally `<style>` and `<script>`. The script runs after the library loads, with `library` in scope.

## Generated files

`npm run generate` writes them. Never edit them by hand.

- Commit: `src/index.ts`, `src/components/index.ts`, and the component list in `README.md`. CI fails when they are stale.
- Ignored by git, produced by the build: `custom-elements.json`, `llms.txt`, each `llms.md` and `guide.mdx`, `src/component-status.mdx`, `src/frameworks/elements.ts`, `examples/example.html`.

If two branches conflict in a committed generated file, run `npm run generate` again.

## Guides

The guides are `src/*.mdx`, plus `README.md` and `.agents/skills`. Each fact has one home; link to it. Update the guide your change makes wrong. `npm run check:docs` checks the tags, attributes, events and imports they name, so run `npm run generate` first.

## Changeset

Add `.changeset/<name>.md`. Do not edit the version or changelog.

```markdown
---
"@billy_mcdowell/shadcn-web-components": minor
---

What changed for people who use the library, and what they must do.
```

`minor` for a new component or a breaking change, `patch` for a fix. Start the text of a breaking change with `**Breaking.**`. Do not use `major` below 1.0: it releases 1.0.0. That is the owner's decision.

## Checks

```bash
npm run check
git diff --check
git status --short
```

`check` runs what CI runs: lint, stale generated files, type check, docs, build, exports, package contents, size limits, tests and the Storybook build. Raise a size limit in `package.json` only for a real increase, and say why.

Then look at the component in Storybook (`npm run storybook`) and the gallery (`npm run dev`, then `/shadcn-web-components/examples/example.html`), in light and dark.

## Publishing

Publish only when the user asks. Merging a changeset to `main` makes the release workflow open a version pull request; merging that one publishes. After publishing, check the version on npm, the root and `/<name>` imports, and the deployed Storybook before reporting success.
