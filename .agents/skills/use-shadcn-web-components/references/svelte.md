# Svelte

Svelte 5. Import each component once, and add the element types to the type check:

```svelte
<script lang="ts">
  import type {} from '@billy_mcdowell/shadcn-web-components/svelte';
  import '@billy_mcdowell/shadcn-web-components/input';

  let name = $state('');
</script>

<shadcn-input aria-label="Name" value={name} oninput={(event) => (name = event.currentTarget.value)}></shadcn-input>
```

- A custom event is `on` plus its exact name: `onselect-value-change={…}`.
- `bind:value` and `bind:checked` do not compile on these elements.

The [Svelte guide](https://billymcdowell.github.io/shadcn-web-components/?path=/docs/guides-svelte--docs) covers forms, the accessibility warnings on `shadcn-button` and server rendering.
