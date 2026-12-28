<script lang="ts">
  import '@billy_mcdowell/shadcn-web-components';
  import type {} from '@billy_mcdowell/shadcn-web-components/svelte';
  import type { Input } from '@billy_mcdowell/shadcn-web-components';
  import { columns, people } from './people.ts';

  let name = $state('Ada');
  let open = $state(false);
  let fruit = $state('');
  let input = $state<Input>();
</script>

<shadcn-input bind:this={input} name="name" value={name} oninput={(event) => (name = event.currentTarget.value)}></shadcn-input>
<shadcn-button size="sm" data-testid="clear" onclick={() => (name = '')}>Clear</shadcn-button>
<shadcn-button data-testid="focus" onclick={() => input?.focus()}>Focus</shadcn-button>
<shadcn-switch checked name="news" class="switch"></shadcn-switch>

<shadcn-select value={fruit} onselect-value-change={(event) => (fruit = event.detail.value)}>
  <shadcn-select-trigger size="sm"><shadcn-select-value placeholder="Fruit"></shadcn-select-value></shadcn-select-trigger>
  <shadcn-select-content side-offset={8}>
    <shadcn-select-item value="apple">Apple</shadcn-select-item>
  </shadcn-select-content>
</shadcn-select>

<shadcn-button data-testid="open" onclick={(event) => (open = !event.metaKey)}>Open</shadcn-button>
<shadcn-dialog {open} ondialog-open-change={(event) => (open = event.detail.open)}>
  <shadcn-dialog-content showCloseButton={false}>
    <shadcn-dialog-title>Hello {name}</shadcn-dialog-title>
  </shadcn-dialog-content>
</shadcn-dialog>

<shadcn-data-table data={people} {columns} pageSize={5}></shadcn-data-table>
<output>{name}, {fruit || 'nothing'}, {open ? 'open' : 'closed'}</output>

{#if false}
  <!-- @ts-expect-error no such variant -->
  <shadcn-button variant="huge"></shadcn-button>
  <!-- @ts-expect-error a property takes a number, not text -->
  <shadcn-progress value="60"></shadcn-progress>
{/if}
