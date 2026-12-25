<script setup lang="ts">
import '@billy_mcdowell/shadcn-web-components';
import type {} from '@billy_mcdowell/shadcn-web-components/vue';
import type { Input } from '@billy_mcdowell/shadcn-web-components';
import { ref, useTemplateRef } from 'vue';
import { columns, people } from './people.ts';

const name = ref('Ada');
const open = ref(false);
const fruit = ref('');
const input = useTemplateRef<Input>('input');
</script>

<template>
  <shadcn-input ref="input" v-model="name" name="name" />
  <shadcn-button size="sm" data-testid="clear" @click="name = ''">Clear</shadcn-button>
  <shadcn-button data-testid="focus" @click="input?.focus()">Focus</shadcn-button>
  <shadcn-switch checked name="news" class="switch" />

  <shadcn-select :value="fruit" @select-value-change="fruit = $event.detail.value">
    <shadcn-select-trigger size="sm"><shadcn-select-value placeholder="Fruit" /></shadcn-select-trigger>
    <shadcn-select-content :side-offset="8">
      <shadcn-select-item value="apple">Apple</shadcn-select-item>
    </shadcn-select-content>
  </shadcn-select>

  <shadcn-button data-testid="open" @click="open = true">Open</shadcn-button>
  <shadcn-dialog :open="open" @dialog-open-change="open = $event.detail.open">
    <shadcn-dialog-content :showCloseButton="false">
      <shadcn-dialog-title>Hello {{ name }}</shadcn-dialog-title>
    </shadcn-dialog-content>
  </shadcn-dialog>

  <shadcn-data-table :data="people" :columns="columns" :pageSize="5" />
  <output>{{ name }}, {{ fruit || 'nothing' }}, {{ open ? 'open' : 'closed' }}</output>

  <template v-if="false">
    <!-- @vue-expect-error no such variant -->
    <shadcn-button variant="huge" />
    <!-- @vue-expect-error a property takes a number, not text -->
    <shadcn-progress value="60" />
  </template>
</template>
