# React and JSX

React 19 or newer. Import each component once, and add the element types to the type check:

```tsx
import type {} from '@billy_mcdowell/shadcn-web-components/react';
import '@billy_mcdowell/shadcn-web-components/checkbox';
import { useState } from 'react';

export function Preferences() {
  const [updates, setUpdates] = useState(false);
  return <shadcn-checkbox checked={updates} onChange={(event) => setUpdates(event.currentTarget.checked)} />;
}
```

- A custom event is `on` plus its exact name, such as `onselect-value-change`. `onClick`, `onInput` and `onChange` work.
- A property name such as `showCloseButton` sets the property; `show-close-button` sets the attribute.
- React cannot hydrate these elements cleanly. In a server-rendered app, render them in the browser only; in Next.js that is a client component.

The [React guide](https://billymcdowell.github.io/shadcn-web-components/?path=/docs/guides-react--docs) covers refs, forms and server rendering.
