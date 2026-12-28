import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString as renderReact } from 'react-dom/server.browser';
import { mount as mountSvelte, unmount as unmountSvelte } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { createApp, createSSRApp } from 'vue';
import { renderToString as renderVue } from 'vue/server-renderer';
import type { DataTable, Dialog, Input, Switch } from '../../src/index.ts';
import { click, deepActiveElement, get, mount, press, settle } from '../helpers.ts';
import { ClientOnly, ReactApp } from './ReactApp.tsx';
import SvelteApp from './SvelteApp.svelte';
import VueApp from './VueApp.vue';

const starts: Record<string, (target: Element) => () => void> = {
  React(target) {
    const root = createRoot(target);
    flushSync(() => root.render(createElement(ReactApp)));
    return () => root.unmount();
  },
  Vue(target) {
    const app = createApp(VueApp);
    app.mount(target);
    return () => app.unmount();
  },
  Svelte(target) {
    const app = mountSvelte(SvelteApp, { target });
    return () => void unmountSvelte(app);
  },
};

describe.each(Object.entries(starts))('a %s app', (_name, start) => {
  let page: HTMLElement;
  let stop: () => void;
  const says = () => get(page, 'output').textContent!.replace(/\s+/g, ' ').trim();

  beforeEach(async () => {
    page = await mount('<main></main>');
    stop = start(get(page, 'main'));
    await settle();
  });
  afterEach(() => stop());

  test('keeps a text field and its state the same, both ways', async () => {
    const input = get<Input>(page, 'shadcn-input');
    expect(input.value).toBe('Ada');

    await click(input);
    await press('{End} L');
    expect(says()).toBe('Ada L, nothing, closed');

    await click(get(page, '[data-testid="clear"]'));
    expect(input.value).toBe('');
  });

  test('reaches an element through a ref', async () => {
    await click(get(page, '[data-testid="focus"]'));
    expect(deepActiveElement()?.localName).toBe('input');
  });

  test('sets booleans, classes and attributes', () => {
    const toggle = get<Switch>(page, 'shadcn-switch');
    expect([toggle.checked, toggle.className]).toEqual([true, 'switch']);
    expect(get<HTMLElement & { sideOffset: number }>(page, 'shadcn-select-content').sideOffset).toBe(8);
  });

  test('hears an event with a hyphen in its name', async () => {
    await click(get(page, 'shadcn-select-trigger'));
    await click(get(page, 'shadcn-select-item'));
    expect(says()).toBe('Ada, apple, closed');
  });

  test('opens a dialog from state, and learns that the user closed it', async () => {
    await click(get(page, '[data-testid="open"]'));
    expect(get<Dialog>(page, 'shadcn-dialog').open).toBe(true);
    expect(get(page, 'shadcn-dialog-content').shadowRoot!.querySelector('[part~="close"]')).toBeNull();

    await press('{Escape}');
    expect(says()).toBe('Ada, nothing, closed');
  });

  test('gives a table its rows as objects', () => {
    const table = get<DataTable>(page, 'shadcn-data-table');
    expect(table.data).toHaveLength(2);
    expect(table.shadowRoot!.textContent).toContain('2. Grace');
  });
});

describe('a page rendered on a server', () => {
  const works = async (page: Element) => {
    await click(get(page, 'shadcn-select-trigger'));
    await click(get(page, 'shadcn-select-item'));
    expect(get(page, 'output').textContent).toContain('apple');
    expect(get<DataTable>(page, 'shadcn-data-table').data).toHaveLength(2);
  };
  let complaints: MockInstance[];

  beforeEach(() => {
    complaints = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
  });
  afterEach(() => vi.restoreAllMocks());

  // React's hydration leaves the properties and hyphenated events of a custom element out.
  test('React adds the elements once it runs', async () => {
    const app = () => createElement(ClientOnly, null, createElement(ReactApp));
    const page = await mount(`<main>${renderReact(app())}</main>`);
    expect(page.querySelector('main')!.children).toHaveLength(0);

    const root = hydrateRoot(get(page, 'main'), app());
    await settle();

    await works(page);
    expect(complaints.flatMap((spy) => spy.mock.calls)).toEqual([]);
    root.unmount();
  });

  test('Vue takes over the elements that are there', async () => {
    const page = await mount(`<main>${await renderVue(createSSRApp(VueApp))}</main>`);
    const select = get(page, 'shadcn-select');

    const app = createSSRApp(VueApp);
    app.mount(get(page, 'main'));
    await settle();

    await works(page);
    expect(get(page, 'shadcn-select')).toBe(select);
    expect(complaints.flatMap((spy) => spy.mock.calls)).toEqual([]);
    app.unmount();
  });
});
