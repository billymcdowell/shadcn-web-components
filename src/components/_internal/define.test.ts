import { css, html, LitElement } from 'lit';
import { afterEach, expect, test, vi } from 'vitest';
import { page as screen } from 'vitest/browser';
import { get, mount, settle } from '../../../test/helpers.js';
import '../field/index.js';
import '../input-group/index.js';
import '../label/index.js';
import { customElement, defineElements } from './define.js';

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

class Responsive extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100px;
    }

    @media (max-width: 500px) {
      :host {
        width: 50px;
      }
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

class Plain extends LitElement {}

customElement('x-responsive')(Responsive);
customElement('x-plain')(Plain);
defineElements();

const { innerWidth, innerHeight } = window;

afterEach(() => screen.viewport(innerWidth, innerHeight));

test('an element added after the window was resized has the layout of its new size', async () => {
  const widthAt = async (size: number) => {
    // Nothing uses the stylesheet while the window changes.
    await screen.viewport(size, 600);
    const page = await mount('<x-responsive></x-responsive>');
    const { width } = getComputedStyle(get(page, 'x-responsive'));
    page.remove();
    return width;
  };
  const widths: string[] = [];
  for (const size of [800, 400, 800, 400]) widths.push(await widthAt(size));
  expect(widths).toEqual(['100px', '50px', '100px', '50px']);
});

test('elements added together ask for the size of the window once, and only if their styles depend on it', async () => {
  await settle();
  const width = vi.spyOn(window, 'innerWidth', 'get');

  await mount('<x-plain></x-plain>'.repeat(20));
  expect(width).not.toHaveBeenCalled();

  await mount('<x-responsive></x-responsive>'.repeat(20));
  expect(width).toHaveBeenCalledTimes(1);
  width.mockRestore();
});

test('a property set before the element is registered goes through its accessor', async () => {
  class Early extends LitElement {
    list: readonly string[] = [];

    get values(): readonly string[] {
      return this.list;
    }

    set values(values: readonly string[]) {
      this.list = values;
    }
  }
  const page = await mount('<x-early></x-early>');
  const early = get<Early>(page, 'x-early');
  early.values = ['b'];

  customElement('x-early')(Early);
  defineElements();
  await settle();

  expect(early.list).toEqual(['b']);
  early.values = ['a'];
  expect(early.list).toEqual(['a']);
});
