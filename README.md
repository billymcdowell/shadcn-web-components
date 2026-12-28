# shadcn Web Components

[shadcn/ui](https://ui.shadcn.com)'s components and AI Elements as custom
elements, built with [Lit](https://lit.dev). You write `<shadcn-button>` in HTML,
React, Vue, Svelte, Angular or any other page that can hold a custom element.

[Storybook](https://billymcdowell.github.io/shadcn-web-components/) ·
[Gallery of every component](https://billymcdowell.github.io/shadcn-web-components/examples/example.html)

Coming from 0.2.1? Read [Migrating to 0.3](./src/migrating-to-0.3.mdx).

## Install with npm

```bash
npm install @billy_mcdowell/shadcn-web-components
```

In your entry file, load the design tokens once and import the components you
use. Components have no colors and no spacing without the tokens.

```ts
import '@billy_mcdowell/shadcn-web-components/styles/tokens.css';
import '@billy_mcdowell/shadcn-web-components/button';
```

```html
<shadcn-button>Save changes</shadcn-button>
```

Each component has its own import path, such as `/button`, `/dialog` or
`/ai/chat`. Importing the package root registers all of them.

Two components need an optional package: Chart needs `chart.js`, and Code Block
needs `shiki` to highlight code.

## Use it from a CDN

One script brings every component and the tokens. The page needs no build step,
no stylesheet and no import map.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>First button</title>
    <script type="module" src="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@latest/dist/cdn.js"></script>
  </head>
  <body>
    <shadcn-button>Save changes</shadcn-button>
  </body>
</html>
```

`@latest` follows each release. Pin the version you tested, as in
`shadcn-web-components@x.y.z`, before you ship. To load only the components a
page uses, see [Getting started](./src/getting-started.mdx#from-a-cdn).

## With a coding agent

The package has what an agent needs to get the markup right: a guide for each
component, and a check for what a browser does not report.

```bash
npx @billy_mcdowell/shadcn-web-components docs dialog   # the guide of a component
npx @billy_mcdowell/shadcn-web-components check         # wrong tags, attributes, values, events and imports
```

[Getting started](./src/getting-started.mdx#for-coding-agents) has the lines for
your `AGENTS.md`, a skill, and the registry for shadcn's MCP server. An agent
without the package can read
[llms.txt](https://billymcdowell.github.io/shadcn-web-components/llms.txt).

## Components

<!-- components:start (npm run generate) -->
Accordion, Alert, Alert Dialog, Aspect Ratio, Attachment, Avatar, Badge, Breadcrumb, Bubble, Button, Button Group, Calendar, Card, Carousel, Chart, Checkbox, Code Block, Collapsible, Combobox, Command, Context Menu, Data Table, Date Picker, Dialog, Direction, Drawer, Dropdown Menu, Empty, Field, Hover Card, Input, Input Group, Input OTP, Item, Kbd, Label, Marker, Menubar, Message, Message Scroller, Native Select, Navigation Menu, Pagination, Popover, Progress, Questionnaire, Radio Group, Resizable, Scroll Area, Select, Separator, Sheet, Sidebar, Skeleton, Slider, Sonner, Spinner, Switch, Table, Tabs, Textarea, Toast, Toggle, Toggle Group, Tooltip, Trace, Typography.

AI elements: Chain of Thought, AI Chat, AI Checkpoint, AI Confirmation, AI Context, AI File Tree, AI Inline Citation, AI Message, AI Model Selector, Plan, AI Prompt Input, Queue, Reasoning, Sources, Stack Trace, Subagent, AI Suggestion, Task, Terminal, Test Results, Tool.
<!-- components:end -->

Each one has a page in
[Storybook](https://billymcdowell.github.io/shadcn-web-components/) with its
attributes, properties, events, slots and styling hooks.

## Light and dark

The page is light by default. `class="dark"` or `data-theme="dark"` on any
element makes it and everything inside it dark. The
[theming guide](./src/theming.mdx) has the tokens.

To use your own colors, font and radius, design them in the
[Theme Designer](https://billymcdowell.github.io/shadcn-web-components/theme/),
then run the command it gives you. It writes one CSS file into your project and
one import line.

```bash
npx @billy_mcdowell/shadcn-web-components@latest theme <code>
```

## Browser support

Chrome and Edge 123, Firefox 125 and Safari 17.5, or newer. The minimums follow
from the platform features the components use. The tests run in current
Chromium, Firefox and WebKit, not in these old versions.

## Guides

- [Getting started](./src/getting-started.mdx): styles, attributes, events and forms.
- [Coming from shadcn/ui in React](./src/coming-from-react.mdx): what each part, prop and icon is here.
- [React](./src/react.mdx), [Vue](./src/vue.mdx), [Svelte](./src/svelte.mdx), [Angular](./src/angular.mdx)
- [Tailwind CSS](./src/tailwind.mdx)
- [Theming](./src/theming.mdx)
- [AI elements](./src/ai-elements.mdx)
- [Server rendering](./src/server-rendering.mdx)
- [Accessibility](./src/accessibility.mdx)
- [Migrating to 0.3](./src/migrating-to-0.3.mdx)

## Work on the library

You need Node.js 24, as CI uses.

```bash
npm install
npx playwright install   # once, for the tests
npm run storybook
npm test
npm run check            # everything CI runs
```

A component is one folder in `src/components/` or `src/ai/`.
`npm run generate` writes the lists and API documentation from those folders.
The [component skill](./.agents/skills/add-and-publish-component/SKILL.md)
has the rules, and [changesets](./.changeset/README.md) record what each change
means for users.

## License and credits

[MIT](./LICENSE). The look and parts of the components come from
[shadcn/ui](https://ui.shadcn.com), and the icons from
[Lucide](https://lucide.dev). See
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).
