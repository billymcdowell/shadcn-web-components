# Vue

Tell the compiler that `shadcn-` tags are custom elements. With Vite:

```ts
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('shadcn-') } } })],
});
```

```vue
<script setup lang="ts">
import type {} from '@billy_mcdowell/shadcn-web-components/vue';
import '@billy_mcdowell/shadcn-web-components/checkbox';
import '@billy_mcdowell/shadcn-web-components/input';
import { ref } from 'vue';

const name = ref('');
const updates = ref(false);
</script>

<template>
  <shadcn-input v-model="name" aria-label="Name" />
  <shadcn-checkbox :checked="updates" @change="updates = $event.currentTarget.checked" />
</template>
```

`v-model` works on `shadcn-input` and `shadcn-textarea` only. The [Vue guide](https://billymcdowell.github.io/shadcn-web-components/?path=/docs/guides-vue--docs) covers types, refs, forms and server rendering.
