import type {} from '@billy_mcdowell/shadcn-web-components/dom';
import type { Dialog, Select } from '@billy_mcdowell/shadcn-web-components';

/** Never called: what the types must accept, and refuse. */
export function listen(dialog: Dialog, select: Select, signal: AbortSignal): void {
  dialog.addEventListener('dialog-open-change', (event) => event.detail.reason === 'escape-key' && event.preventDefault(), { signal });
  select.addEventListener('select-value-change', ({ detail }) => detail.value.length);
  document.addEventListener('sheet-open-change', ({ detail }) => detail.open);
  dialog.addEventListener('click', (event) => event.clientX);
  dialog.addEventListener('close', (event: Event) => event.type);
  // @ts-expect-error -- it holds `open`, not `opened`
  dialog.addEventListener('dialog-open-change', ({ detail }) => detail.opened);
}
