import { expect, test } from 'vitest';
import { get, mount, settle } from '../../../test/helpers.js';
import '../field/index.js';
import '../input-group/index.js';
import '../label/index.js';

test.each([
  ['Label', '<shadcn-label for="broken">Name</shadcn-label><x-broken id="broken"></x-broken>'],
  ['Field', '<shadcn-field label="Name"><x-broken></x-broken></shadcn-field>'],
  ['Input Group', '<shadcn-input-group><x-broken></x-broken></shadcn-input-group>'],
])('%s does not freeze the page around an element that fails to start', async (_name, markup) => {
  const reported: string[] = [];
  const onError = (event: ErrorEvent) => {
    reported.push(event.message);
    event.stopImmediatePropagation();
    event.preventDefault();
  };
  window.addEventListener('error', onError, { capture: true });
  if (!customElements.get('x-broken')) {
    customElements.define(
      'x-broken',
      class extends HTMLElement {
        constructor() {
          super();
          throw new Error('cannot start');
        }
      },
    );
  }

  const page = await mount(markup);
  await settle();

  window.removeEventListener('error', onError, { capture: true });
  expect(reported).not.toEqual([]);
  expect(get(page, 'x-broken').matches(':defined')).toBe(false);
});
