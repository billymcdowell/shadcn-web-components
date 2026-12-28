---
'@billy_mcdowell/shadcn-web-components': minor
---

Add types for the elements in React 19, Vue and Svelte 5. Load them once in the project, and each tag's properties, attributes and events are completed and checked:

```ts
import type {} from '@billy_mcdowell/shadcn-web-components/react';
```

Use `/vue` or `/svelte` in place of `/react`. Small apps in each framework run in the library's own tests.

Add `defaultValue` to Input and Textarea, as native fields have. Without it Vue could not take over a server-rendered `v-model`.
