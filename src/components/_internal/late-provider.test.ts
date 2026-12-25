import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { LitElement } from 'lit';
import { expect, test } from 'vitest';
import { get, mount, settle } from '../../../test/helpers.js';
import { awaitProvider } from './late-provider.js';

const nameContext = createContext<string>(Symbol('name'));

class Part extends LitElement {
  readonly name = new ContextConsumer(this, { context: nameContext, subscribe: true });
}

class Whole extends LitElement {
  readonly name = new ContextProvider(this, { context: nameContext, initialValue: 'first' });
}

test('a part gets its context from an element that is registered after it', async () => {
  awaitProvider('x-late-whole');
  awaitProvider('x-never');
  customElements.define('x-late-part', Part);
  const page = await mount('<x-late-whole><x-late-part></x-late-part></x-late-whole><x-late-part id="alone"></x-late-part>');
  const part = get<Part>(page, 'x-late-whole x-late-part');
  expect(part.name.value).toBeUndefined();

  customElements.define('x-late-whole', Whole);
  await settle();
  expect(part.name.value).toBe('first');

  get<Whole>(page, 'x-late-whole').name.setValue('second');
  expect(part.name.value).toBe('second');
  expect(get<Part>(page, '#alone').name.value).toBeUndefined();
});
