# shadcn-web-components

## 0.4.0

### Minor Changes

- 3af63ae: `npx @billy_mcdowell/shadcn-web-components check` finds the mistakes a browser says nothing about: an element, attribute, value or event that does not exist, a boolean turned on by `="false"`, a dialog or an icon button without a name, a Tailwind class that does not reach what the component draws, a component that is used but never imported, and missing tokens. It reads HTML, Lit, JSX, Vue, Svelte, Angular and Astro files, says what to write instead, and exits with 1 if it finds any.
- 51e8893: `npx @billy_mcdowell/shadcn-web-components docs dialog` prints the guide of a component, for the version that is installed. It takes the name of a part too, such as `DialogTitle`, or of a subject, such as `react` or `theming`. Without a name it lists them all.
- 2382dc3: The package has its skill for coding agents, in `skills/use-shadcn-web-components`, so it is of the version that is installed. Tools that read skills from `node_modules`, such as TanStack Intent and `npx skills experimental_sync`, find it there.
- 845838e: A chart takes rows as its `data`, such as `[{ month: 'May', desktop: 209 }]`, the shape that the charts of shadcn/ui use. The config names the columns to draw. In TypeScript, `chart.data` is now Chart.js data or an array.
- 08584ee: Add the Theme Designer to the docs site. Set a gray, a brand color of your own, fonts, radius, shadow and spacing, and see the components change as you do.
  
  Add `theme <code>` to the package's command. It writes the design into your project: one `shadcn-theme.css`, one import line after `tokens.css`, and the font packages it needs. Run it again to change the design. If you edited the file, it asks first, or needs `--overwrite`. It works in Vite, Next.js, SvelteKit, Nuxt, Astro, Angular, React Router, Laravel and plain HTML pages, and takes preset codes from ui.shadcn.com/create.
  
  ```bash
  npx @billy_mcdowell/shadcn-web-components@latest theme <code>
  ```
  
  `--dry-run` shows what would change, and `--css` prints the CSS only.
- 336a4fb: One script is enough on a page without a build step. `dist/cdn.js` has every element, what they depend on and the tokens, so the page needs no stylesheet and no import map:
  
  ```html
  <script type="module" src="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@latest/dist/cdn.js"></script>
  ```
  
  It also names, in the browser's console, any `<shadcn-…>` tag that does not exist. Loading single components with an import map still works.
- 67a4e9e: `styles/tailwind.css` is for projects with Tailwind CSS 4. Import it after `tailwindcss`, in place of `tokens.css`. It adds a class for each color token, such as `bg-primary` and `text-muted-foreground`, and a `dark:` variant that follows the theme. The new Tailwind guide says which classes reach what a component draws.

### Patch Changes

- 493f718: A Card with a table or a code block in it stays as narrow as the grid column it is in, and what is inside scrolls. It made the grid as wide as its content.
- 137358f: A chart with `--chart-height` stays as narrow as the grid column it is in. The height gave it a least width of 16/9 of that height, which pushed a page of cards wider than a phone.
- be3bb4e: The package says on npm what it is, in words that people and agents search for, and links to the site.
- ac5e34b: The guide of each component, `llms.md`, is a fifth shorter and says only what is particular to that component. What holds for all of them is in `llms.txt`, once. The imports above an example now load everything in the example.
- 1f34352: The guides of the site, such as React, Theming and AI elements, are in the package as Markdown, in `dist/guides`. `llms.txt` links to them and to the guide of each component, and the site serves it at `/llms.txt`.
- 4a20149: `import '@billy_mcdowell/shadcn-web-components/styles/tokens.css'` passes the type check of TypeScript 6 and newer in a project whose bundler has no types for stylesheets.
- 6b92a35: Table and Data Table scroll inside themselves in a CSS grid too. They made the grid as wide as their widest row, and the page with it.

## 0.3.0

### Minor Changes

- 5f94527: Add `shadcn-ai-reasoning`: the agent's thinking, on a line that opens while it thinks and closes when it is done.
  
  Add `shadcn-ai-tool`: a tool call with its input, output, error and approval.
  
  Add `shadcn-ai-chain-of-thought`: the steps of a longer piece of work under one line that counts them.
  
  Add `shadcn-ai-task`: a piece of work whose steps appear as the agent takes them.
  
  Add `shadcn-ai-plan`: the steps decided up front, with how many are done.
  
  Add `shadcn-ai-queue`: a todo list split into what is left and what is done.
  
  Add `shadcn-ai-sources`: the links used for a reply.
  
  Add `shadcn-ai-subagent`: a task handed to another agent, with its model, tools and report.
  
  Add `shadcn-ai-terminal`: a shell command and its output, with ANSI colours.
  
  Add `shadcn-ai-stack-trace`: a failed call and its stack frames, with `parseStackTrace()`.
  
  Add `shadcn-ai-test-results`: a test run with its suites and failures.
- 5cb17f0: New AI elements for a conversation, after shadcn's AI Elements. Each has its own import path, such as `@billy_mcdowell/shadcn-web-components/ai/chat`, and calls no model or server.
  
  - `shadcn-ai-chat`: the thread and the field. It keeps the reader's place while a reply streams and announces the reply once.
  - `shadcn-ai-message`: one turn, with its actions (`shadcn-ai-message-action`) and attachments.
  - `shadcn-ai-prompt-input`: a form control with attachments, limits on files, and a send button that becomes stop.
  - `shadcn-ai-suggestion`: a prompt the person sends with one press, in a `shadcn-ai-suggestion-group` row.
  - `shadcn-ai-model-selector`: a form control that picks a model from a searchable menu.
  - `shadcn-ai-checkpoint`: a point in a conversation that can be restored.
  - `shadcn-ai-confirmation`: asks before an agent runs a tool.
  - `shadcn-ai-context`: how much of the context window is used, with tokens and cost.
  - `shadcn-ai-inline-citation`: a source in a sentence, with a card that opens on hover, focus and tap.
  - `shadcn-ai-file-tree`: files as folders that open, with the keys of a tree.
- e71adfc: **Breaking.** Dropdown Menu is rebuilt with the current shadcn look and the full menu keyboard
  and pointer behaviour.
  
  **New**
  
  - Groups, shortcuts, radio groups and submenus: `shadcn-dropdown-menu-group`,
    `-shortcut`, `-radio-group`, `-radio-item`, `-sub`, `-sub-trigger` and
    `-sub-content`.
  - Links with `href`, `target`, `rel` and `download`, and
    `variant="destructive"` on items.
  - `dropdown-menu-open-change` on the menu, `dropdown-menu-select` on items,
    `dropdown-menu-checked-change` on checkbox items and
    `dropdown-menu-value-change` on radio groups. All are cancelable.
    `preventDefault()` on `dropdown-menu-select` keeps the menu open.
  - `open` on `shadcn-dropdown-menu`, `close-on-click` on items, and `side`,
    `side-offset`, `align="center"` and `align-offset` on the content.
  - Type to find, Home, End, and keys that follow the text direction.
  
  **What you must do**
  
  - **Style `::part(content)` and `::part(item)`, not the elements.** The content
    has no box of its own, and neither does `shadcn-dropdown-menu`, which was
    `inline-block`. Margin, width or `display` set on them do nothing.
  - **Check the menu's width.** It is as wide as its trigger, and at least 8rem,
    so long items wrap under a narrow trigger. It used to fit its items. Set
    `shadcn-dropdown-menu-content::part(content) { width: max-content; }` for the
    old sizing.
  - **Set `open` on the menu.** `shadcn-dropdown-menu-content[open]` no longer
    matches. Select on `[data-state="open"]`.
  
  **Behaviour**
  
  - The trigger is one Tab stop. Around a control, the control carries the ARIA.
  - The menu is in the browser's top layer, so no ancestor clips it. It follows its
    trigger, flips and scrolls when there is no room, and the page still scrolls.
  - Opened by pointer, no item is highlighted. Hovering an item focuses it.
  - The arrow keys now reach disabled items. They still cannot be chosen.
  - Escape closes one level. Tab closes the menu and moves on.
  - The check of a checkbox item is at the end of the row.
  
  **Deprecated**
  
  - The `select` event of items. Use `dropdown-menu-select`.
  - The `change` event of checkbox items. Use `dropdown-menu-checked-change`.
  - The `shortcut` slot. Use `shadcn-dropdown-menu-shortcut`.
  - `open` on `shadcn-dropdown-menu-content`. Set it on the menu.
  - `focusItem()` and `activate()` on items: use `focus()` and `click()`.
    `activateFocused()` on the content: call `click()` on the item.
- da0b073: **Breaking.** Dialog and Popover are rebuilt, and Alert Dialog, Sheet and Drawer share the
  Dialog's new base. Escape now closes only the top layer, a press outside closes
  one layer at a time, focus moves in on open and returns on close, and open
  content is in the browser's top layer, so no ancestor clips it.
  
  **What you must do**
  
  - **Listen for the new events.** `dialog-open-change`, `alert-dialog-open-change`,
    `sheet-open-change`, `drawer-open-change` and `popover-open-change` fire before
    a user action opens or closes, with `{ open, reason }`. `preventDefault()`
    keeps the current state. They no longer fire when a script sets `open`, and
    `reason` is new. The reasons are `trigger-press`, `close-press`, `escape-key`,
    `outside-press` and `focus-out` (popover only).
  - **`open` and `close` no longer bubble.** They are deprecated. Listen on the
    element itself, or use the events above.
  - **Style `::part(content)`, not the content element.** `shadcn-dialog-content`,
    `shadcn-alert-dialog-content`, `shadcn-sheet-content`,
    `shadcn-drawer-content` and `shadcn-popover-content` have no box of their own,
    so width, padding, border, shadow or `display` set on them do nothing. Remove
    popover rules such as `shadcn-popover:not([open]) > shadcn-popover-content`.
  - **Give every dialog a name.** A dialog without a title is no longer called
    "Dialog". Add the title element, or `aria-label` on the content.
  - **Check for a second close button.** `shadcn-dialog-content` now has one in the
    corner. Hide it with `show-close-button="false"`; reword it with `close-label`.
  - **Remove `focus-trap` from your import map.** It is no longer a dependency.
  - Firefox 125 or newer is needed.
  
  **Deprecated**
  
  - `shadcn-dialog-portal` and `shadcn-dialog-overlay` pass their content through
    and draw nothing. Remove them and keep the content. Style the overlay with
    `::part(overlay)`.
  - `accessibleLabel` on Alert Dialog, Sheet and Drawer content. Use `aria-label`.
  
  **Dialog**
  
  - Current shadcn look. `shadcn-dialog-footer` can show a close button with
    `show-close-button`.
  - Its title uses the `--font-heading` font if you set one.
  - `disable-pointer-dismissal` on `shadcn-dialog` keeps a press outside from
    closing it.
  
  **Popover**
  
  - It now has a surface of its own, with the shadcn look. It was unstyled.
  - It is a `dialog` named by `shadcn-popover-title` or else by its trigger. Focus
    moves in when it opens, and Tab can leave it, which closes it.
  - New: `side`, `align`, `side-offset`, `align-offset` and `collision-padding` on
    the content, and `shadcn-popover-header`, `-title` and `-description`.
  
  **Behaviour in all five**
  
  - A trigger is one Tab stop. Around a control, the control carries the ARIA;
    around plain text, the trigger is the button.
  - While a modal is open the rest of the page is inert. That includes anything you
    place outside it, such as a toast.
  - `drawer` can be kept open with `dismissible="false"`.
  - Sheet and Drawer content that is taller than its panel scrolls inside it.
  - A component that uses Escape for itself keeps it from closing the dialog around
    it by calling `preventDefault()`.
- 5e1e850: New components for chat: Message, Bubble and Attachment.
  
  - `shadcn-message` with `shadcn-message-group`, `-avatar`, `-content`, `-header`
    and `-footer`. `align="end"` puts a message on the reader's own side.
  - `shadcn-bubble` with `shadcn-bubble-group`, `-content` and `-reactions`, in the
    `default`, `secondary`, `muted`, `tinted`, `outline`, `ghost` and `destructive`
    variants. With `href`, or `type="button"`, the content is a link or a button.
  - `shadcn-attachment` with `shadcn-attachment-group`, `-media`, `-content`,
    `-title`, `-description`, `-actions`, `-action` and `-trigger`. It has the
    states `idle`, `uploading`, `processing`, `error` and `done`, three sizes and
    two orientations. The trigger covers the card and the actions stay separate
    controls. The group scrolls sideways.
- 31f402f: **Breaking.** Checkbox, Switch, Radio Group and Slider work in forms, and Toggle, Toggle Group
  and Button Group follow current shadcn.
  
  **Forms now receive them.** Check every `<form>` that holds a checkbox, switch,
  radio group or slider:
  
  - With a `name`, each is submitted: a checkbox or switch as `value` when checked,
    a radio group once under its own `name`, a slider with every thumb's value.
    Remove hidden fields or submit code that copied the value.
  - `value` of a checkbox, switch or radio is `on` by default, as on a native one.
  - `required` blocks submission, a reset goes back to the attributes, and a
    disabled `<fieldset>` disables them.
  - The `checked` attribute is the default a reset returns to. Once the user or a
    script has changed the box, changing the attribute does nothing: set the
    `checked` property.
  
  **Keys changed.**
  
  - Enter no longer toggles a checkbox or selects a radio. It presses the form's
    submit button. A switch still toggles.
  - A radio group is one Tab stop, and arrows move and select. In a toggle group,
    arrows move the focus. Both follow right to left.
  
  **Looks changed.** The switch is 32 by 18.4px, with `size="sm"`. The slider's
  thumb and track are thinner. A toggle is 32px high with 10px corners, and `sm`
  and `lg` are new, as is `variant="outline"`. Items of a toggle group are 8px
  apart; set `spacing="0"` to join them as before. A button group has 10px outer
  corners. Its `--button-group-gap` now does what it says.
  
  **Parts changed.** `::part(checkbox)`, `::part(switch)` and `::part(radio)` are
  now the native inputs. Recheck overrides.
  
  **Removed.** `inputElement` of a checkbox, and `trackElement` and `thumbElement`
  of a slider, which were there for the components themselves.
  
  New:
  
  - `indeterminate` on a checkbox.
  - A slider takes several thumbs (`value="20,80"` or an array), `orientation`,
    `thumb-labels` and `getValueText`.
  - `shadcn-toggle-group-item`, with `variant`, `size`, `spacing`, `orientation`
    and `disabled` set on the group.
  - `shadcn-button-group-text` and `shadcn-button-group-separator`. A button group
    also joins inputs, input groups, native selects and the button in a dropdown
    menu or popover trigger, and takes button groups inside it.
  - Labels, `aria-label` and `aria-describedby` on the element name and describe
    the control inside. A `<legend>` names a radio group.
  - `toggle-pressed-change`, `toggle-group-value-change` and native `input` and
    `change` events. A `preventDefault()` on the first two keeps the state.
  
  Deprecated, still working:
  
  | Deprecated | Use |
  | --- | --- |
  | `checkbox-change`, `switch-change` | `change` |
  | `radio-change`, `radio-group-change` | `change` on the group |
  | `slider-change` | `input`, or `change` once a drag ends |
  | `toggle-change` | `toggle-pressed-change` |
  | `toggle-group-change` | `toggle-group-value-change` |
  | `shadcn-toggle` in a toggle group | `shadcn-toggle-group-item` |
  | `required` on `shadcn-radio` | `required` on the group |
- 1896164: New component: Code Block, for code, terminal output, logs and diffs.
  
  - `shadcn-code-block` with a header, title, actions, copy button, content, line
    and footer.
  - Line numbers, highlighted, added and removed lines, wrapping, a capped height,
    `size="sm"` and `variant="destructive"`. Copying leaves out the line numbers.
  - `language` highlights the code with Shiki, an optional peer. Code that streams
    in is highlighted from the last whole line. `createShikiHighlighter()` chooses
    the languages and themes, and `setCodeHighlighter()` swaps the highlighter.
  
  **What you must do:** to have highlighting, install `shiki` (version 3 or 4).
  Without it the code is shown plain.
- dc0d342: **Breaking.** Carousel, Chart and Data Table now have the current shadcn look and behaviour.
  
  **New**
  
  - Carousel: `align`, `autoplay` with `autoplay-delay` and
    `shadcn-carousel-autoplay`, mouse dragging, slides of any width, reading and
    setting `index` from a script, `count`, `canScrollPrevious`, `canScrollNext`,
    `scrollToSlide()`, and a cancelable `carousel-value-change`.
  - Chart: `shadcn-chart-tooltip` and `shadcn-chart-legend`, a `config` with a
    label, color and icon for each series, the `area` and `radial` types, `grid`,
    `description`, `show-data`, keyboard access to every point, and a data table
    for screen readers.
  - Data Table: row menus (`rowActions`, `data-table-row-action`), server-side
    use with `manual` and `row-count`, `columnFilters`, `page-size-options`,
    `accessorFn`, `headerContent`, `error-message`, the `toolbar`, `empty` and
    `error` slots, `refresh()`, and labels that can be translated.
  
  **What you must do**
  
  - **Carousel: check your controls and slides.** `shadcn-carousel-previous` and
    `-next` draw a `shadcn-button`; `::part(button)` still reaches it. Slides now
    line up at the start of the carousel.
  - **Chart: check its height.** It was 20rem. It now follows its width, 16 to 9,
    and round charts are square and at most 250px. Set `--chart-height: 20rem`
    for the old height.
  - **Chart: check its legend.** The component draws it now, not Chart.js, and
    clicking an entry no longer hides a series. `shadcn-chart-legend` sets where
    it is, or turns it off with `hidden`.
  - **Chart: install `chart.js`** if you have not. It is loaded when a chart first
    has data, so await `updateComplete` before using `chart.chart`.
  - **Data Table: read `event.detail`, not the element.** The `data-table-*`
    events now fire before the change, so that `preventDefault()` can stop it.
  - **Data Table: they fire for the user only.** `nextPage()` and `previousPage()`
    no longer fire `data-table-page-change`.
  - **Data Table: style cells from inside.** The table is a `shadcn-table`, so
    `::part(table)` is no longer a native `<table>`. A header that is sorted has
    `aria-sort`; the others no longer have `aria-sort="none"`.
  - **Data Table: it has no minimum width.** It was 36rem. Set
    `--data-table-min-width` for one.
  
  **Deprecated**
  
  - The `carousel-select` event of `shadcn-carousel-content`. Use
    `carousel-change`.
  - `align: 'left'` and `'right'` of a data table column. Use `'start'` and
    `'end'`, which follow the text direction.
- bc0e1f9: **Breaking.** Calendar and Date Picker are rebuilt with the current shadcn look, ranges and
  full keyboard and form behaviour.
  
  **New**
  
  - `mode="multiple"` and `mode="range"` on Calendar, `mode="range"` on Date
    Picker, with `min-days`, `max-days` and `exclude-disabled`.
  - Several months, month and year dropdowns (`caption-layout`), week numbers,
    `fixed-weeks`, `button-variant`, and own content in a day (`dayContent`,
    `modifiers`).
  - `disabled-dates`, `disabled-days-of-week` and `isDateDisabled`.
  - `editable` on Date Picker: a text field that reads dates as the locale writes
    them. Slots `presets` and `footer`.
  - `calendar-value-change`, `calendar-month-change` and
    `date-picker-open-change` fire before a user's change and can be cancelled.
    Date Picker fires `input` and `change`, and `setCustomValidity()` works.
  
  **What you must do**
  
  - **Check the first day of the week.** It now comes from the locale; it was
    Sunday. Set `week-starts-on="0"` for the old order.
  - **Set `fixed-weeks` if the height must not change.** A month was always six
    rows; it now has as many as it needs.
  - **Set `required` if a second press must not clear a date.** Pressing the chosen
    day again now clears it.
  - **Do not expect events from scripts.** `calendar-month-change` and
    `date-picker-open-change` fire only for user actions.
  - **Read `value` from the property of Date Picker.** The `value` attribute is now
    the value a form reset goes back to, and no longer follows the choice.
  - **Check styles of the calendar.** A day is 1.75rem, not 2.25rem
    (`--calendar-cell-size`), and the background is transparent
    (`--calendar-background`).
  
  **Behaviour**
  
  - Dates are plain calendar dates in the Gregorian calendar; no time zone or
    daylight saving change can move them.
  - `min` and `max` also limit the months that can be reached.
  - A disabled day has `aria-disabled` instead of `disabled`, and the arrow keys
    pass over it. The arrow keys follow the text direction.
  - Date Picker validates as a native date field does, returns focus when it
    closes, and can be named by `shadcn-field` and labels.
  - A range is submitted as one entry, `2026-06-08/2026-06-12`.
  
  **Deprecated**
  
  - `calendar-change`. Use `calendar-value-change`.
  - `date-picker-change`. Use `change`.
- e477c0a: **Breaking.** Badge, Kbd, Spinner, Skeleton, Progress, Alert, Card, Avatar, Empty, Item,
  Table and Typography have the current shadcn look and parts.
  
  **New**
  
  - Badge: `variant="ghost"` and `variant="link"`, links with `href`, `target`,
    `rel` and `download`, and `data-icon` on icons.
  - `shadcn-kbd-group`.
  - Spinner: `label` and `decorative`.
  - Progress: `shadcn-progress-label` and `shadcn-progress-value`, `min`,
    `indeterminate`, `format`, `locale` and `value-text`.
  - `shadcn-alert-action`. An `svg` child of an alert is placed as its icon.
  - Card: `shadcn-card-action` and `size="sm"`.
  - Avatar: `size`, `shadcn-avatar-badge`, `-group` and `-group-count`.
  - Empty: `shadcn-empty-header`, `-media`, `-title`, `-description` and
    `-content`.
  - Item: `variant`, `size`, links with `href`, `type="button"`, and
    `shadcn-item-group`, `-separator`, `-media`, `-content`, `-title`,
    `-description`, `-actions`, `-header` and `-footer`.
  - Table: `selected` on rows, `colspan` from 2 to 12, `scope="row"` on heads,
    and `scroll-label`. A table that overflows can be scrolled with the keyboard.
  
  **What you must do**
  
  - **Check layouts.** Sizes, spacing, radii and type changed. Most visibly:
    - Spinner is 1rem by default, was 1.5rem. `sm` is 0.75rem and `lg` 1.5rem.
      It takes the colour of the text around it.
    - Progress is 0.25rem high, was 0.5rem.
    - Card has 1rem of padding and gap, was 1.5rem, and a smaller, lighter title.
      The footer is a tinted band.
    - Badge and Kbd are restyled. Kbd is no longer monospaced.
    - Table heads are in the text colour and the caption is centred.
    - Typography blocks now have space before them, except as a first child.
      Remove gaps you added around them.
  - **Pad table cells with `::part(head)` and `::part(cell)`, and color the lines
    with `--table-border`.** A border set on a row or a section has no effect.
  - **Use `href` or `type="button"` on an item that is clicked.** A plain item has
    no hover style or pointer cursor, and no longer has `role="option"` or
    `aria-selected`. `selected` sets `aria-current`.
  - **Do not select on `[hidden]` for avatar images and fallbacks.** The avatar no
    longer sets it.
  - **Announce loading yourself where a skeleton did it.** Skeleton is hidden from
    assistive technology and no longer sets `aria-busy` or `aria-live`.
  
  **Behaviour**
  
  - Under reduced motion, spinners and indeterminate progress bars fade in and out
    in place, and skeletons do not move.
  - An alert keeps `role="alert"`. Set `role` on `shadcn-alert`, for example
    `role="status"`, to replace it.
  - An item in a `shadcn-item-group` is a list item.
  - Links in the text of Typography, Alert, Empty, Item, Field, Dialog and
    Accordion stay underlined when the page's reset removes underlines.
  - Muted and destructive text on tinted backgrounds is closer to the text colour
    than upstream, to keep 4.5:1 contrast.
  
  **Deprecated**
  
  - The `item-click` event. Use `click`.
  - The `label` property of `shadcn-progress`. Use `aria-label` or
    `shadcn-progress-label`.
- 502be55: Editors can complete the elements in plain HTML. The package now has custom data for VS Code, `vscode.html-custom-data.json`, and `web-types.json` for JetBrains editors. Getting started says how to turn it on.
- 5c4e54f: Add types for the elements in React 19, Vue and Svelte 5. Load them once in the project, and each tag's properties, attributes and events are completed and checked:
  
  ```ts
  import type {} from '@billy_mcdowell/shadcn-web-components/react';
  ```
  
  Use `/vue` or `/svelte` in place of `/react`. Small apps in each framework run in the library's own tests.
  
  Add `defaultValue` to Input and Textarea, as native fields have. Without it Vue could not take over a server-rendered `v-model`.
- 284e0c3: **Breaking.** Theming follows current shadcn, and tokens set on your page now reach components.
  
  **The page is light by default.** It was dark. To keep a dark page dark, add
  `class="dark"` or `data-theme="dark"` to `<html>`:
  
  ```html
  <html lang="en" class="dark">
  ```
  
  `.dark`, `.light` and `data-theme` now work on any element and its subtree, at any
  depth, not only on the root. Any element that already has a `dark` or `light`
  class or a `data-theme` of `dark` or `light` is themed. The operating system
  setting is not followed on its own.
  
  **Components need `tokens.css` for their scales as well as their colours.** They
  no longer declare spacing, radius, type, shadow or transition tokens on
  themselves. If you did not load `styles/tokens.css`, load it now.
  
  **Your overrides now apply.** A token such as `--font-sans`, `--spacing-4` or
  `--shadow-md` set on `:root` or a container used to be ignored inside components.
  Check for values you set before that had no effect. `--calendar-cell-size` can
  now be set on a container too.
  
  **Radius steps are multiples of `--radius`.** At the default `0.625rem`, `sm` is
  6px, `md` 8px, `lg` 10px, `xl` 14px and `2xl` 18px (they were 6, 8, 10, 14 and
  18px, so only a changed `--radius` looks different). `3xl` and `4xl` are new. If
  a stylesheet sets `--radius` on an element that is not `:root` or themed, add
  `data-theme="inherit"` to that element.
  
  Other changes to the tokens:
  
  - Dark `--popover` and `--accent` are darker, and dark `--sidebar-ring` is lighter.
  - `--font-sans` starts with Geist and `--font-mono` with Geist Mono. No font is
    loaded, so nothing changes unless your page provides them.
  - `--shadow-sm` is a little stronger.
  - New: `--transition-faster`, `--spacing-0-5`, `--spacing-2-5`, `--spacing-3-5`,
    `--spacing-7` and `--spacing-9`.
  - Under reduced motion the transition tokens stay at zero even if your
    stylesheet sets them on `:root`.
  - `--destructive-foreground` is deprecated.
  
  Deprecated in `./styles`: `tokens` and `tokensBase`. They still work in your own
  Lit components, but they override the page's tokens there.
  
  The components mirror in right-to-left pages, or in a section with `dir="rtl"`.
  
  The library needs Chrome or Edge 123, Firefox 125 or Safari 17.5, or newer. The
  README listed older versions, which the components did not work fully in.
  
  Also fixed: Combobox text has its padding, and the coloured Sonner toasts are
  readable on a light page.
- 3c8fabc: In TypeScript, `addEventListener` knows the components' events: `dialog.addEventListener('dialog-open-change', (event) => event.detail.open)` needs no cast. The package root brings the types; with imports of single components, add `import type {} from '@billy_mcdowell/shadcn-web-components/dom'` once.
- e44c61a: **Breaking.** Context Menu and Menubar now work like Dropdown Menu, and Navigation Menu is
  rebuilt as site navigation. All three have the current shadcn look and open in
  the browser's top layer, so no ancestor clips them and they stay on screen.
  
  **New**
  
  - Context Menu and Menubar: groups, shortcuts, radio groups, submenus, link
    items, `variant="destructive"`, type to find, and the events
    `context-menu-*` and `menubar-*` (`-open-change`, `-sub-open-change`,
    `-select`, `-checked-change` and `-value-change`), all cancelable.
  - `shadcn-context-menu-trigger` marks the area that opens a context menu. The
    menu also opens with the menu key or Shift+F10, and by a long press on touch.
  - Menubar is one Tab stop with arrows between its menus, and has `disabled` on
    triggers and `inset` items.
  - Navigation Menu: `value` and `align` on the menu, `delay` and `close-delay`,
    `navigation-menu-value-change`, `active` and `close-on-click` on links, and
    `shadcn-navigation-menu-indicator`.
  
  **What you must do**
  
  - **Style the parts, not the elements.** Use `::part(content)` and
    `::part(item)` on menus, `::part(menubar)`, and `::part(trigger)`,
    `::part(content)` and `::part(link)` on Navigation Menu. `shadcn-context-menu`,
    menu content and `shadcn-menubar-menu` have no box of their own.
  - **Check the menubar's width.** It fills its container. It used to fit its
    triggers: set `shadcn-menubar { width: fit-content; }` for that.
  - **Name the menubar** with `aria-label`.
  - **Set a width on what lays out a navigation panel.** The panel has 4px of
    padding and no minimum width, and a link lays its content out in a row. Wrap a
    title and a description in one element.
  - **Set `open` on the menu**, not on its content: `[open]` no longer matches on
    `shadcn-context-menu-content` or `shadcn-menubar-content`. Select on
    `[data-state="open"]`.
  
  **Behaviour**
  
  - Over nested content that should keep the browser's own menu, such as a text
    field, call `stopPropagation()` on its `contextmenu` event.
  - In menus the arrow keys now reach disabled items, hovering focuses an item,
    and the check of a Context Menu checkbox item is at the end of the row.
  - A navigation panel opens on press and on hover, one at a time, and Escape, a
    press outside or moving focus away closes it.
  
  **Deprecated**
  
  - `menubar-menu-open`. Use `menubar-open-change`.
  - `openMenu()` with no argument and `closeMenu()` on `shadcn-menubar-menu`, and
    `focusTrigger()` on its trigger. Set `open`, and use `focus()`.
  - The `select` and `change` events of items. Use `-select` and
    `-checked-change`.
  - The `shortcut` slot. Use the shortcut element.
  - The `menu` slot of `shadcn-context-menu`. Leave `slot` out.
  - `open` on menu content, and on the navigation trigger and content. Set `open`
    on the menu, or `value` on the navigation menu.
  - `focusItem()` and `activate()` on items: use `focus()` and `click()`.
- 5e1e850: New component: Message Scroller, the scrolling of a chat transcript.
  
  - `shadcn-message-scroller-provider`, `shadcn-message-scroller` and its
    `-viewport`, `-content`, `-item` and `-button`.
  - A new turn is put near the top with a peek of what came before. With
    `auto-scroll` the reply is followed while the reader is at the end, and a
    scroll away by wheel, touch, keys, scroll bar or text selection stops it.
  - A saved thread opens at the end, the start, the last turn or a message.
    Earlier messages can be added without moving what is being read, also in
    browsers without scroll anchoring.
  - `scrollToMessage()`, `scrollToEnd()`, `scrollToStart()`, `scrollable`,
    `visibility`, and the `message-scroller-scrollable-change` and
    `message-scroller-visibility-change` events.
  - Rows far from view use `content-visibility`.
- 1a4ba37: **Breaking.** Tooltip and Hover Card are rebuilt on the floating base, and Alert Dialog, Sheet
  and Drawer have the current shadcn look. Drawer can be swiped.
  
  **What you must do**
  
  - **Listen for `tooltip-open-change` and `hover-card-open-change` as the other
    overlays do.** They now fire before the change, can be cancelled, carry
    `{ open, reason }` and are silent when a script sets `open`. The reasons
    include `trigger-hover` and `trigger-focus`.
  - **Style `::part(content)` on Tooltip and Hover Card.** Their content and root
    elements have no box of their own.
  - **Write the Hover Card content after its trigger**, so that Tab reaches the
    links in the card next.
  - **Do not rely on a tooltip on a touch screen.** It does not open there.
  - **Set `--hover-card-width` if you relied on 20rem.** The default is 16rem.
  - **Check Sheet and Drawer padding.** The panel no longer has any. Only the
    header and footer do, so give your own content some.
  - **Check for a second close button in Sheet.** It now has one in the corner.
    Hide it with `show-close-button="false"`; reword it with `close-label`.
  - **Check Alert Dialog footers.** Focus starts on Cancel. Action and Cancel draw
    a `shadcn-button` when you give them only text, styled with `variant` and
    `size`.
  - **Add `show-swipe-handle` to a Drawer that should show a handle.** It is off by
    default, and is always shown with two or more snap points.
  
  **Deprecated**
  
  - `open` on the Tooltip and Hover Card trigger and content. Use `open` on the
    root.
  - `contentId` on `shadcn-tooltip-content`. Use `id`.
  - `direction` on `shadcn-drawer-content`. Use `swipe-direction` on
    `shadcn-drawer`: `down`, `up`, `left` or `right` for `bottom`, `top`, `left`
    and `right`. The attribute still works and wins, but it is no longer added to
    an element that does not have it.
  
  **Removed**
  
  - The `tooltip-enter`, `tooltip-leave`, `hover-card-enter` and `hover-card-leave`
    events, which the elements used among themselves, and `describedBy` on the
    tooltip trigger.
  
  **Tooltip**
  
  - Describes its control, including a `shadcn-button`. A press closes it, Escape
    closes only it, and the pointer can move onto it.
  - New: `shadcn-tooltip-provider` shares a delay, and skips it from one tooltip to
    the next. `side`, `align` and offsets on the content.
  
  **Hover Card**
  
  - Opens on keyboard focus as well as hover, and stays while the pointer or focus
    is in the card.
  
  **Alert Dialog**
  
  - New: `size="sm"` on the content, `shadcn-alert-dialog-media`, and `variant`,
    `size` and `disabled` on Action and Cancel.
  - `preventDefault()` on the Action's `click` keeps the dialog open, for work
    that may fail.
  
  **Sheet**
  
  - New: `side="inline-start"` and `inline-end`, which follow the text direction.
  
  **Drawer**
  
  - A swipe toward its edge closes it, with `reason` `swipe`. Content that scrolls
    scrolls first. A mouse drags it by the handle. Mark anything with its own use
    for a drag with `data-swipe-ignore`.
  - New on `shadcn-drawer`: `swipe-direction`, `modal="false"`,
    `show-swipe-handle`, `snap-points`, `snap-point`, `snap-to-sequential-points`
    and the `drawer-snap-point-change` event.
  - A drawer written inside another stacks on it.
  
  **Button**
  
  - The `destructive` variant's text is mixed with the foreground colour in dark
    mode too, to reach a contrast of 4.5:1 on the popover.
- d2db0d2: **Breaking.** Select, Combobox and Command are rebuilt on one list, with the current shadcn
  look and the full keyboard behaviour. Focus now stays on the field or button,
  which names the highlighted option.
  
  **New**
  
  - All three: groups with labels, separators, type-ahead or ranked search, and
    labels from `<label>`, `shadcn-label` and `shadcn-field`.
  - Select: `multiple`, `size="sm"` on the trigger, `side` and `align` on the
    content, scroll arrows for long lists, and `select-value-change`.
  - Combobox: `multiple` with chips (`shadcn-combobox-chips`, `-chip` and
    `-chips-input`), a button with a search popup (`-trigger` and `-value`),
    `-list`, `-clear`, `show-clear`, `allow-custom-value`, `disable-filter`,
    `filter`, `combobox-value-change` and `combobox-input-value-change`. Matching
    ignores case and accents.
  - Command: results ranked as cmdk ranks them, `filter`, `loop`, `checked` and
    `force-mount` on items, `command-value-change`, and `command-select` fired on
    the chosen item.
  - `values` for several choices. A form gets every one of them.
  
  **What you must do**
  
  - **Style `::part(content)`, not the content element.** The lists of Select and
    Combobox are popups in the browser's top layer; the element has no box.
  - **Check widths.** `shadcn-select` is as wide as its content needs and has no
    minimum of 12rem. Set `shadcn-select { min-width: 12rem; }` for the old width.
  - **Look for the highlighted option, not the focused one.** Options no longer
    take focus. The trigger is a `combobox`, and its `aria-activedescendant` is an
    element reference.
  - **Add `loop` to `shadcn-command`** if the arrows should wrap. They now stop at
    the ends.
  - **Size the command list with `--command-list-max-height`** or on the element.
    `shadcn-command-list` scrolls itself, so a height on `::part(list)` does not
    limit it.
  - **Do not wait for events after your own calls.** `show()`, `hide()` and
    `close()`, and setting `open` or a value, fire nothing.
  
  **Behaviour**
  
  - Combobox opens on a click, typing or the arrow keys, no longer on focus.
  - Escape closes a combobox's list first, then empties the field, then reaches a
    surrounding dialog.
  - A click on a label focuses Select and Combobox and does not open them.
  - Select opens at the chosen option. Tab closes it and chooses nothing.
  - `form.reset()` restores the `value` attribute.
  - The message for a missing required value is the browser's own.
  - A Command search orders items and groups, and hides separators.
  - `shadcn-command-dialog` is built on Dialog, with its scroll lock and focus
    return, and is named "Command menu".
  
  **Deprecated**
  
  - `select-change`. Use `change` or `select-value-change`.
  - `combobox-change`. Use `change` or `combobox-value-change`.
  - `combobox-input`. Use `combobox-input-value-change`.
    `combobox-input-keydown`: use `keydown`.
  - `command-input`. Use `command-value-change`. `command-keydown`: use `keydown`.
  - `select-toggle`, `select-item-select`, `select-navigate`,
    `combobox-item-select` and `command-item-select`.
  - `open` on the trigger and content elements and on `shadcn-combobox-input`;
    `label` on `shadcn-select-trigger` and `-value`; `displayValue`,
    `activeDescendant`, `controls` and `listboxId`; `expanded` on
    `shadcn-command-input`; `active` on command items.
  
  **Removed**
  
  - The event `combobox-item-pointermove`, and `syncVisibility()` on the groups of
    Combobox and Command, which were there for the components themselves.
- 6312608: Questionnaire is added, as in current shadcn, from `.../questionnaire`:
  `shadcn-questionnaire` asks questions one at a time, with one choice, several or
  free text, progress, previous, skip, next and submit, errors, and letter or
  number shortcuts.
  
  Each question is a form control, so a surrounding `<form>` submits, resets,
  validates and restores the answers. `questionnaire-value-change` and
  `questionnaire-item-change` fire before the user's change and can refuse it.
  Upstream's `items` prop, which is for server rendering, has no counterpart: the
  questions are read from the page.
- 85f4b9b: **Breaking.** Button and Input work in forms as native controls do, and look like current shadcn.
  
  **Forms now receive them.** Check every `<form>` that holds a `shadcn-button` or
  `shadcn-input`:
  
  - An input with a `name` is submitted, and a reset returns it to its `value`
    attribute. Remove hidden fields or submit code that copied the value.
  - `type="submit"` submits and `type="reset"` resets. Remove click listeners that
    called `requestSubmit()` for them, or the form submits twice.
  - Enter in an input submits by the browser's rules.
  - `required`, `pattern`, `type="email"` and the rest block submission.
  - In the `submit` listener, `event.submitter` is a hidden native button with the
    same `name` and `value`, not the `shadcn-button`.
  - A disabled `<fieldset>` disables them.
  
  The default button `type` is still `button`.
  
  **Sizes and looks changed.** The default button and the input are 32px high.
  `xs`, `icon-xs`, `icon-sm` and `icon-lg` are new. Input text is 16px below
  768px and 14px above. The link variant is underlined only on hover. A button is
  now as wide as a flex column that stretches its children, as a native button
  is; set `align-self: flex-start` to keep it narrow. Recheck layouts and
  overrides.
  
  New:
  
  - `href`, `target`, `rel` and `download` on a button render a link.
  - `data-icon="inline-start"` or `"inline-end"` on a button icon.
  - `aria-label`, `aria-labelledby`, `aria-describedby` and labels on the element
    name the control inside, and so do `aria-expanded`, `aria-haspopup`,
    `aria-pressed` and `aria-controls` (the last needs a browser with ARIA element
    references).
  - Inputs take `min`, `max`, `step`, `minlength`, `maxlength`, `pattern`,
    `inputmode`, `list`, `readonly`, `spellcheck`, `enterkeyhint`, `accept` and
    `multiple`, the types `date`, `time`, `datetime-local`, `month`, `week` and
    `file`, and the native selection and validation members.
  - Clicking a `shadcn-label`, or a `<label>`, focuses or activates the element.
  
  Deprecated, still working:
  
  | Deprecated | Use |
  | --- | --- |
  | `button-click` | `click` |
  | `input-change` | `input` |
  | `input-focus`, `input-blur` | `focus`, `blur` |
  | `error` on an input | `aria-invalid="true"` or `setCustomValidity()` |
- 140a7cf: Packaging fixes. Every import path from 0.2.1 still works.
  
  - The type declarations for `./popover` now resolve under `node16` and `nodenext` module resolution.
  - Type declarations keep their documentation comments.
  - `sideEffects` is declared, so bundlers can drop unused code without dropping element registrations.
  - The package includes its MIT `LICENSE` file and declares `node >=20`.
  - Dependencies are now `lit ^3.3.3` and `@floating-ui/dom ^1.8.1`. If you use an import map, update those versions in it.
  - The guides now point to the stylesheets that are in the package, under `dist/styles/`. The `src/styles/` paths they showed before do not exist there.
- 4ade541: Scroll Area, Marker and Direction are new, with shadcn's `scroll-fade`,
  `shimmer`, `typeset` and `no-scrollbar` styles.
  
  **New**
  
  - `shadcn-scroll-area` and `shadcn-scroll-bar`: the browser's own scrolling with
    bars drawn over the content, vertical and horizontal, right to left too.
    `type` chooses when they show and `scroll-fade` fades the edges. The viewport
    is in the Tab order only when nothing inside can take focus.
  - `shadcn-marker`, `shadcn-marker-icon` and `shadcn-marker-content`: a status, a
    note or a labelled divider, as a link with `href` or around your own button.
    `shimmer` on the content marks text that is still coming.
  - `shadcn-direction-provider`, with `getDirection()` and `onDirectionChange()`.
  - Four stylesheets: `styles/scroll-fade.css`, `styles/shimmer.css`,
    `styles/typeset.css` and `styles/no-scrollbar.css`. Load the ones you use and
    add the class. For a shadow root, `scrollFade`, `shimmer`, `typeset`,
    `noScrollbar` and `registerScrollFadeProperties` are exported from `styles`.
  
  **What you must do**
  
  Nothing. The stylesheets apply only where you load them and use their classes.
- fb9ef5d: **Breaking.** Sidebar is now the whole shadcn sidebar.
  
  **New**
  
  - `shadcn-sidebar-provider`, which holds the open state: `open`, `open-mobile`,
    `toggle()`, `sidebar-open-change` (cancelable), Ctrl+B or Cmd+B (`shortcut`),
    an optional cookie (`remember`) and `contained`.
  - `side`, `variant` (`sidebar`, `floating`, `inset`) and `collapsible`
    (`offcanvas`, `icon`, `none`) on `shadcn-sidebar`.
  - A sheet on narrow screens (`mobile-breakpoint`), with the same content
    elements, so their state is kept across a resize.
  - `shadcn-sidebar-trigger`, `-rail`, `-inset`, `-header`, `-content`, `-footer`,
    `-separator`, `-input`, `-group`, `-group-label`, `-group-action`,
    `-group-content`, `-menu`, `-menu-item`, `-menu-button`, `-menu-action`,
    `-menu-badge`, `-menu-skeleton`, `-menu-sub`, `-menu-sub-item` and
    `-menu-sub-button`.
  
  **What you must do**
  
  - **Nothing for a `shadcn-sidebar` on its own.** `collapsed`, `--sidebar-width`
    and `--sidebar-collapsed-width` work as before. To get the new behaviour, put
    it in a `shadcn-sidebar-provider`.
  - **Check its colors.** It uses the `--sidebar`, `--sidebar-foreground` and
    `--sidebar-border` tokens instead of `--background` and `--border`. A theme
    that does not set them gets the library's defaults.
  - **Do not select an `<aside>`.** The column is a `div` with
    `role="complementary"`. Style it with `::part(sidebar)`.
  - **Check its name to assistive technology.** The landmark is now called
    "Sidebar". Change it with `label` or `aria-label`, or set `landmark="none"`
    if you put your own landmark inside.
  
  **Deprecated**
  
  - Nothing.
- 1ba35f2: **Breaking.** Separator, Aspect Ratio, Collapsible, Accordion, Tabs, Breadcrumb, Pagination and
  Resizable have the current shadcn look and parts, work right to left and follow
  the keyboard patterns.
  
  **New**
  
  - `shadcn-accordion-trigger`, `shadcn-accordion-content` and
    `shadcn-breadcrumb-list`.
  - `collapsible-open-change`, `accordion-value-change`, `tabs-value-change` and
    `resizable-value-change`. Each fires before a user's change, and
    `preventDefault()` refuses it.
  - Collapsible and Accordion animate to the height of their content. Where the
    browser supports `hidden="until-found"`, find in page opens a closed section.
  - `disabled` and `heading-level` on the accordion, `disabled` on an item.
  - `variant="line"` on the tabs list. A list that does not fit scrolls. Content in
    a `<template>` is added when its tab is first shown.
  - Resizable: sizes in `%`, `px` and `rem`, `collapsible` and `collapsed-size`,
    double click to go back to the default sizes, `auto-save-id` to keep a layout,
    `disabled` on the group, and `resize()`, `collapse()` and `expand()` on panels.
  - `size` on pagination links, `download` on breadcrumb links.
  - `ratio` takes `16 / 9` as well as a number.
  
  **What you must do**
  
  - **Accordion: add your own top border if you want one.** It has none, and there
    is no line under the last item. Each title is a heading of level 3; set
    `heading-level` to fit your page.
  - **Style the parts of Collapsible and Accordion content, not the elements.**
    `shadcn-collapsible-content` and `shadcn-accordion-content` have no box of their
    own. Put padding on `::part(content)`, and change the speed with a `transition`
    on `::part(panel)`.
  - **Resizable: call your own code after a script's change.** `setLayout()` and
    setting `size` fire nothing. Setting a panel's `size` now resizes its
    neighbours to suit.
  - **Resizable in TypeScript: allow text in sizes.** `defaultSize`, `minSize` and
    `maxSize` are now `number | string`, because they take units.
  - **Check pagination and breadcrumb styles.** Pagination links are drawn by
    `shadcn-button`, at the current smaller size. The breadcrumb separator is no
    longer faded.
  - **Check the width of a separator in a row.** `shadcn-separator` is now a flex
    box 1px thick: horizontal fills the width, vertical stretches to the row.
  - **Replace `accordion-item-toggle`.** It is gone. Use `accordion-value-change`.
  
  **Behaviour**
  
  - A list of tabs is one Tab stop. A panel can be focused only when nothing inside
    it can. A panel that is not selected takes no room.
  - The arrow keys of Tabs and Resizable follow the text direction.
  - A resize handle pushes on to the next panel once its neighbour is at its
    smallest. Its default name is "Resize panels".
  - A script changing `open` or `value` fires nothing.
  
  **Deprecated**
  
  - `collapsible-change` and `collapsible-toggle`. Use `collapsible-open-change`.
  - `accordion-change`. Use `accordion-value-change`.
  - The `trigger` slot of `shadcn-accordion-item`. Use `shadcn-accordion-trigger`
    and `shadcn-accordion-content`.
  - `tabs-change` and `tab-select`. Use `tabs-value-change`. `tab-navigate`: listen
    for `keydown` or `focusin`. `select()` on a tab: use `click()`.
  - `resizable-change`. Use `resizable-value-change`.
- f9a2596: **Breaking.** Textarea, Native Select and Input OTP work in forms as native controls do. Label
  and Field name the control they belong to. Label, Textarea, Native Select,
  Field, Input Group and Input OTP look like current shadcn.
  
  **Forms now receive them.** Check every `<form>` that holds a
  `shadcn-textarea`, `shadcn-native-select` or `shadcn-input-otp`:
  
  - With a `name`, a textarea and a select are submitted. Remove hidden fields or
    submit code that copied their values.
  - A reset returns each to its starting value: a textarea and a code to the
    `value` attribute, a select to the `value` attribute, the `selected` option or
    the first one. A code used to reset to empty.
  - `required` blocks submission, and so does `minlength` on a textarea, as on
    native controls. A required code must be complete. `invalid` on a code blocks
    submission.
  - Enter in a code submits the form.
  - A disabled `<fieldset>` disables them.
  
  **Behaviour changed.**
  
  - A native select's `value` is the option it shows from the start. It was `''`
    until the user chose one.
  - A code's `value` keeps only the characters `mode` and `pattern` allow. An
    unset `length` is no longer reflected to the attribute.
  - A label now names a native control as well as focusing it, by setting
    `aria-labelledby` or `aria-label` on the control.
  - A field names its control with its label and describes it with its description
    and error, by setting `aria-*` attributes on the control. This includes the
    `label`, `helper` and `error` attributes. `required` on a field only draws an
    asterisk; set it on the control too.
  
  **Sizes and looks changed.** Recheck layouts and overrides.
  
  - A textarea starts 4rem high and grows with its content in browsers that
    support `field-sizing: content`. Elsewhere it keeps its starting height and
    scrolls. `rows` sets the smallest height.
  - A native select is as wide as its longest option, not full width; set
    `width: 100%` to fill. It is 32px high.
  - Text in a textarea is 16px below 768px and 14px above.
  - An input group is one bordered box. Prefixes and suffixes no longer have a
    muted background.
  - Code slots are 2rem, not 2.5rem. `--input-otp-slot-size` still sets them.
  - A label inherits its text colour and is muted beside a disabled control.
  
  New:
  
  - Native select: `size="sm"`, `<optgroup>` children, and options that stay in
    sync when changed. To change the selection, set `value` on the select, not
    `selected` on an option.
  - Field: `shadcn-field-label`, `-description`, `-error`, `-group`, `-set`,
    `-legend`, `-content`, `-title` and `-separator`, `orientation` (`vertical`,
    `horizontal`, `responsive`), `invalid`, and `errors` on the error.
  - Input group: `shadcn-input-group-addon`, `-button`, `-text`, `-input` and
    `-textarea`.
  - Input OTP: `shadcn-input-otp-group`, `-slot` and `-separator`, `pattern`,
    `autocomplete`, `incomplete-message` and `invalid-message`. Markup without the
    parts still works.
  
  Deprecated, still working:
  
  | Deprecated | Use |
  | --- | --- |
  | `textarea-change` | `input` |
  | `textarea-focus`, `textarea-blur` | `focus`, `blur` |
  | `error` on a textarea | `aria-invalid="true"` or `setCustomValidity()` |
  | `select-change` | `change` |
  | `input-otp-change` | `input` |
- 6312608: Toast is added, as in current shadcn: `shadcn-toaster`, `shadcn-toast`,
  `shadcn-toast-content`, `shadcn-toast-title`, `shadcn-toast-description`,
  `shadcn-toast-action` and `shadcn-toast-close`, from `.../toast`.
  
  **Breaking.** Sonner is now the deprecated 0.2.1 form of Toast, and looks and
  behaves like it. `shadcn-sonner` and `toast()` still work, with the same
  attributes, options and part names.
  
  **New**
  
  - `toast.add()`, `toast.update()` and `toast.close()`, `actionProps`, `priority`,
    an element of your own as content, and `createToastManager()` for a second
    toaster.
  - Toasts stack with the newest in front and open on hover or focus. They can be
    swiped away, and timers stop while they are used or the page is hidden.
  - F6 moves focus to the toasts. Errors are announced at once, others politely.
  - A toast shown while a modal is open appears inside it, where it can be seen,
    pressed and heard.
  - `toast-open-change` fires before a user closes a toast, and can refuse it.
  
  **Changed in `shadcn-sonner`**
  
  - Escape no longer closes the newest toast from anywhere on the page. It closes
    the toast that has focus.
  - The toasts have the current look: 24rem wide, not 22rem, and stacked. An
    action has an outline button and a cancel a ghost button.
  - On a window narrower than 640px they span its width, whatever the side of
    `position`.
  - A promise that settles after its toast was closed no longer shows it again.
  - Screen readers hear a toast from a hidden live region. A toast is a
    `dialog` element, not a list item with `role="status"` or `"alert"`, so tests
    or styles that relied on those need to change.
  
  **What you must do**
  
  - Nothing for `toast()`. In new code, use `shadcn-toaster` and import from
    `.../toast`.
  - If two toasters are on a page, only the first shows the toasts of `toast()`.
    Give the other its own with `createToastManager()`.
- 1896164: New component: Trace, a list of the steps an agent takes, such as reasoning, tool
  calls, sources and plans.
  
  - `shadcn-trace`, `shadcn-trace-line`, `shadcn-trace-icon`,
    `shadcn-trace-title` and `shadcn-trace-description`.
  - `status="running"`, `"error"` or `"pending"` on a line. A running title
    shimmers.
  - `shadcn-trace-collapsible`, `-trigger` and `-content` for a line that opens.
    They nest, and `trace-collapsible-open-change` fires before a user's change.
  - A line wrapped in a link, or in the trigger of a dialog, sheet, drawer or
    popover, takes its behaviour.
  
  There is nothing to change.

### Patch Changes

- 70db52a: `tokens.css` hides the content of dialogs, sheets, drawers, popovers, tooltips, menus, selects and comboboxes until the components have started. Its text used to show as part of the page while the script loaded.
- 0daf5e9: In a contrast theme of Windows you can see what is chosen: the pressed Toggle, the selected tab, the current page of Pagination, the current item of Sidebar and Navigation Menu, the selected file of the AI File Tree, and a Checkbox for some of a list. They looked like the ones beside them, because the browser drops their background.
- ffb322c: In a contrast theme of Windows the slots of Input OTP can be read. The text of the field under them was drawn over them, twice their size.
- 3403eaa: In a contrast theme of Windows a menu, a list, a popover, a tooltip and a dialog have an edge. Their text ran into the page behind them, because the browser drops the shadow that draws it.
- 170db70: In a contrast theme of Windows you can see where the focus is on a Resizable handle, a Code Block, a tab's panel, a step of a Trace, a chart and the month of a Calendar. In Sidebar, Menubar and Navigation Menu the outline is only on the item with the focus; every item had one.
- 97f44af: In a contrast theme of Windows the lines of Separator, Marker, Sidebar and of menus and lists are drawn, and so is the handle of Resizable.
- 27b6df6: In a contrast theme of Windows what is in a selected row of a table can be read. The row is outlined; it was filled, and a badge or a button in it was dark on dark.
- 3316b2a: In a contrast theme of Windows each series of a chart keeps its colour, in the chart, its legend and its tooltip. They were all black, or all white.
- 59793ff: In React, Vue and Svelte, `event.detail` has a type for `sheet-open-change`, `drawer-open-change`, `alert-dialog-open-change` and `input-otp-complete`, and a button's `click` is a `MouseEvent`. Reading them was a type error.
- 7c289dd: On a touch screen, an item of Context Menu, Dropdown Menu, Menubar, Select, Combobox and Command now lights up while your finger is on it. The highlight goes away if you scroll or slide off instead.
  
  Holding a menu item, a button or another control in Safari no longer selects its text, which could keep the press from choosing anything. Safari before 27.3 needs `-webkit-user-select` for this, and it is now set everywhere the library sets `user-select`.
- 02d1a5d: The guide of each component, `llms.md`, now has what was missing from it: the properties only a script can set, such as `columns` and `data` of Data Table, the parts to style with `::part()`, and how the types in its tables are defined. A deprecated attribute says what to use instead.
- 1d57687: In Safari, the Enter that accepts a word in Japanese, Chinese or Korean no longer submits the form, chooses from a Combobox or runs a Command.
- a8c3c6c: An invalid control shows when the focus is on it: its red ring gets stronger. It looked the same with and without the focus, as in shadcn, also on the field a form sends the user to.
- f014741: `custom-elements.json` lists only public members. Private and protected ones made up 40% of its 4.2 MB.
- a2848fa: `custom-elements.json` lists the values an attribute takes, such as `'default' | 'outline' | 'ghost'`, in place of the name of a type. Editors, Storybook and coding agents that read it can offer them. 172 attributes had only a name, such as `ButtonVariant`.
- 8734cd0: A Collapsible, Accordion or Trace no longer has the browser lay out the page when it starts open. A long transcript of an agent's steps starts faster.
- 5002ddf: Pages with many elements start faster on a phone. Each element made the browser lay out the page as it was added: 300 buttons took 303 layouts, and now take 3.
- 054ea57: An iPhone no longer zooms in when you tap Combobox, Command, an `editable` Date Picker, Native Select or a native field in an Input Group. On a window narrower than 768px their text is 16px, as it is in Input and Textarea.
- 86111b8: A printed page shows what was chosen. A ticked Checkbox, a chosen Radio, a Switch that is on, a pressed Toggle, a chosen day of Calendar and an answer of Questionnaire printed like the ones beside them, and the bars of Progress and Slider and the colours of a Chart's legend were not printed at all, because a browser leaves backgrounds out by default.
- fb9ef5d: In Safari, a component added to the page after the window was resized or the
  device turned no longer has the layout of the old size.
- 4f00b72: Components work on a page whose Content Security Policy is `style-src 'self'`. Aspect Ratio, Progress, Skeleton, Slider, Table and Toggle Group wrote `style` attributes, which such a policy blocks, so a slider's thumb stayed at the start and a progress bar stayed full.
- c9f4920: Pages load less. The published styles no longer carry their comments and line breaks, which a minifier cannot take out of a template: the whole library is 8 KB smaller compressed.

## 0.2.1

### Patch Changes

- eb8d9c7: Ensure `dist/styles/tokens.css` and `dist/styles/reset.css` are always present in published packages by adding an explicit style asset verification step and wiring style-related changes into release workflow triggers.

## 0.2.0

### Minor Changes

- d286e45: Add the Pagination component family with page links, direction links, active and disabled states, and ellipsis support.
- 55e8a12: Add the Resizable panel group, panel, and handle components.
- 7254eba: Add the Sonner notification host and imperative toast API.
- 4bf9cde: Add Calendar and Date Picker components.
- d4875fe: Add the Carousel component with horizontal and vertical navigation, looping, touch scrolling, and keyboard support.
- aaec85d: Add the Chart component powered by Chart.js.
- dae86ff: Add the Data Table component with sorting, filtering, pagination, row selection, and column visibility.
- 217db70: Add the Command component family with search, keyboard navigation, grouped items, empty states, shortcuts, and a modal command palette.
- 1178957: Add the form-associated Combobox component with filtering, grouped options, keyboard navigation, and empty and disabled states.

## 0.1.1

### Patch Changes

- 5c9486d: Align global and shadow-root design tokens, including transition aliases, reduced-motion behavior, spacing, typography, shadows, and configurable keyframe animation timing.

## 0.1.0

### Minor Changes

- 608ee41: Add the Alert Dialog, Hover Card, Tooltip, Sheet, and Drawer components.
- 608ee41: Add the Select, Input OTP, Tabs, and Collapsible components.

## 0.0.3

### Patch Changes

- c665720: updated readme

## 0.0.2

### Patch Changes

- 72ba3fc: Initial Changeset
