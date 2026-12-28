import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import type { AiFileTree } from '../src/ai/file-tree/index.ts';
import type { Chart } from '../src/components/chart/index.ts';
import { deepActiveElement, get, mount, part, settle, userEvent } from './helpers.ts';

import.meta.glob(['../src/components/*/index.ts', '../src/ai/*/index.ts'], { eager: true });

const emulate = (forcedColors: 'active' | null) =>
  commands.emulateMedia({ forcedColors } as Parameters<typeof commands.emulateMedia>[0]);

/** The colours of Windows' contrast themes, which drop every shadow and background of a page. */
describe('forced colours', () => {
  beforeEach(() => emulate('active'));

  afterEach(() => emulate(null));

  /** What a system colour stands for. */
  const system = (color: string) => {
    const sample = document.createElement('div');
    sample.style.cssText = `forced-color-adjust: none; color: ${color}`;
    document.body.append(sample);
    const { color: value } = getComputedStyle(sample);
    sample.remove();
    return value;
  };

  test.each<[string, string, string, string, string]>([
    [
      'the pressed toggle',
      '<shadcn-toggle id="on" pressed>On</shadcn-toggle><shadcn-toggle id="off">Off</shadcn-toggle>',
      '#on',
      '#off',
      'button',
    ],
    [
      'the chosen item of a toggle group',
      '<shadcn-toggle-group value="on"><shadcn-toggle-group-item id="on" value="on">On</shadcn-toggle-group-item><shadcn-toggle-group-item id="off" value="off">Off</shadcn-toggle-group-item></shadcn-toggle-group>',
      '#on',
      '#off',
      'button',
    ],
    [
      'the selected tab',
      '<shadcn-tabs value="on"><shadcn-tabs-list><shadcn-tabs-trigger id="on" value="on">On</shadcn-tabs-trigger><shadcn-tabs-trigger id="off" value="off">Off</shadcn-tabs-trigger></shadcn-tabs-list></shadcn-tabs>',
      '#on',
      '#off',
      'button',
    ],
    [
      'the selected tab with a line',
      '<shadcn-tabs value="on"><shadcn-tabs-list variant="line"><shadcn-tabs-trigger id="on" value="on">On</shadcn-tabs-trigger><shadcn-tabs-trigger id="off" value="off">Off</shadcn-tabs-trigger></shadcn-tabs-list></shadcn-tabs>',
      '#on',
      '#off',
      'button',
    ],
    [
      'the current item of a sidebar',
      '<shadcn-sidebar-menu-button id="on" active>On</shadcn-sidebar-menu-button><shadcn-sidebar-menu-button id="off">Off</shadcn-sidebar-menu-button>',
      '#on',
      '#off',
      '.control',
    ],
    [
      'the current link under an item of a sidebar',
      '<shadcn-sidebar-menu-sub-button id="on" active>On</shadcn-sidebar-menu-sub-button><shadcn-sidebar-menu-sub-button id="off">Off</shadcn-sidebar-menu-sub-button>',
      '#on',
      '#off',
      '.control',
    ],
    [
      'the current link of a navigation menu',
      '<shadcn-navigation-menu-link id="on" href="#on" active>On</shadcn-navigation-menu-link><shadcn-navigation-menu-link id="off" href="#off">Off</shadcn-navigation-menu-link>',
      '#on',
      '#off',
      '.link',
    ],
    [
      'a checkbox for some of a list',
      '<shadcn-checkbox id="on" indeterminate></shadcn-checkbox><shadcn-checkbox id="off"></shadcn-checkbox>',
      '#on',
      '#off',
      'input',
    ],
  ])('mark %s', async (_name, markup, on, off, inner) => {
    const page = await mount(markup);
    const background = (selector: string) =>
      getComputedStyle(get(get(page, selector).shadowRoot!, inner)).backgroundColor;

    expect(background(on)).toBe(system('Highlight'));
    expect(background(off)).not.toBe(system('Highlight'));
  });

  test('mark the selected file of a tree', async () => {
    const page = await mount('<shadcn-ai-file-tree selected="on"></shadcn-ai-file-tree>');
    const tree = get<AiFileTree>(page, 'shadcn-ai-file-tree');
    tree.files = ['on', 'off'].map((name) => ({ type: 'file', name, path: name }));
    await settle();
    const [on, off] = [...tree.shadowRoot!.querySelectorAll('[role="treeitem"]')].map(
      (row) => getComputedStyle(row).backgroundColor,
    );

    expect(on).toBe(system('Highlight'));
    expect(off).not.toBe(system('Highlight'));
  });

  test('mark the current page of a pagination', async () => {
    const page = await mount(
      '<shadcn-pagination-link id="on" current>1</shadcn-pagination-link><shadcn-pagination-link id="off">2</shadcn-pagination-link>',
    );
    const background = (selector: string) => {
      const button = get(get(page, selector).shadowRoot!, 'shadcn-button');
      return getComputedStyle(get(button.shadowRoot!, 'a, button')).backgroundColor;
    };

    expect(background('#on')).toBe(system('Highlight'));
    expect(background('#off')).not.toBe(system('Highlight'));
  });

  test.each([
    ['popover', 'popover-content'],
    ['hover-card', 'hover-card-content'],
    ['tooltip', 'tooltip-content'],
    ['dropdown-menu', 'dropdown-menu-content'],
    ['select', 'select-content'],
    ['combobox', 'combobox-content'],
    ['dialog', 'dialog-content'],
    ['alert-dialog', 'alert-dialog-content'],
    ['sheet', 'sheet-content'],
    ['drawer', 'drawer-content'],
  ])('draw an edge round an open %s', async (root, content) => {
    const page = await mount(
      `<shadcn-${root} open><shadcn-${root}-trigger><button>Open</button></shadcn-${root}-trigger><shadcn-${content}>Content</shadcn-${content}></shadcn-${root}>`,
    );
    const { outlineStyle, outlineWidth } = getComputedStyle(part(get(page, `shadcn-${content}`), 'content'));

    expect({ outlineStyle, outlineWidth }).toEqual({ outlineStyle: 'solid', outlineWidth: '1px' });
  });

  test.each<[string, string, string?]>([
    [
      'a menu of a menubar',
      '<shadcn-menubar><shadcn-menubar-menu><shadcn-menubar-trigger>File</shadcn-menubar-trigger><shadcn-menubar-content><shadcn-menubar-item>New</shadcn-menubar-item></shadcn-menubar-content></shadcn-menubar-menu></shadcn-menubar>',
    ],
    [
      'an item of a navigation menu',
      '<shadcn-navigation-menu><shadcn-navigation-menu-list><shadcn-navigation-menu-item value="a"><shadcn-navigation-menu-trigger>Docs</shadcn-navigation-menu-trigger><shadcn-navigation-menu-content>Content</shadcn-navigation-menu-content></shadcn-navigation-menu-item></shadcn-navigation-menu-list></shadcn-navigation-menu>',
    ],
    ['a link of a navigation menu', '<shadcn-navigation-menu-link href="#a">Docs</shadcn-navigation-menu-link>'],
    ['an item of a sidebar', '<shadcn-sidebar-menu-button>Inbox</shadcn-sidebar-menu-button>'],
    ['an action of a sidebar', '<shadcn-sidebar-group-action aria-label="Add">+</shadcn-sidebar-group-action>'],
    [
      'a step of a trace',
      '<shadcn-trace><shadcn-trace-collapsible><shadcn-trace-collapsible-trigger>Thought</shadcn-trace-collapsible-trigger><shadcn-trace-collapsible-content>Text</shadcn-trace-collapsible-content></shadcn-trace-collapsible></shadcn-trace>',
    ],
    [
      'the handle between two panels',
      '<shadcn-resizable-panel-group style="height: 100px"><shadcn-resizable-panel>A</shadcn-resizable-panel><shadcn-resizable-handle aria-label="Size"></shadcn-resizable-handle><shadcn-resizable-panel>B</shadcn-resizable-panel></shadcn-resizable-panel-group>',
    ],
    ['the month of a calendar', '<shadcn-calendar caption-layout="dropdown"></shadcn-calendar>', '.dropdown'],
  ])('outline %s only while it has the focus', async (_name, markup, box = '*') => {
    await mount(markup);

    let outlined: Element | null = null;
    while (!outlined) {
      await userEvent.keyboard('{Tab}');
      outlined = deepActiveElement()!.closest(box);
    }
    expect(getComputedStyle(outlined).outlineStyle).toBe('solid');

    (deepActiveElement() as HTMLElement).blur();
    expect(getComputedStyle(outlined).outlineStyle).toBe('none');
  });

  test('do not show the text of the field under the slots of a one-time code', async () => {
    const page = await mount('<shadcn-input-otp length="4" value="12"></shadcn-input-otp>');
    const field = part<HTMLInputElement>(get(page, 'shadcn-input-otp'), 'input');

    expect(getComputedStyle(field).color).toBe('rgba(0, 0, 0, 0)');
  });

  test('leave the colours of what is in a selected row alone', async () => {
    const page = await mount(
      '<shadcn-table><shadcn-table-body><shadcn-table-row data-state="selected"><shadcn-table-cell><shadcn-badge variant="outline">Paid</shadcn-badge></shadcn-table-cell></shadcn-table-row></shadcn-table-body></shadcn-table>',
    );
    const row = getComputedStyle(get(page, 'shadcn-table-row'));

    expect(row.outlineStyle).toBe('solid');
    expect(row.outlineColor).toBe(system('Highlight'));
    expect(getComputedStyle(get(page, 'shadcn-badge')).forcedColorAdjust).not.toBe('none');
  });

  test.each([
    ['a separator', '<shadcn-separator></shadcn-separator>', 'shadcn-separator', '.separator'],
    ['a line in a menu', '<shadcn-dropdown-menu-separator></shadcn-dropdown-menu-separator>', 'shadcn-dropdown-menu-separator', '.separator'],
    ['a line in a list', '<shadcn-select-separator></shadcn-select-separator>', 'shadcn-select-separator', '.separator'],
    ['a line in a sidebar', '<shadcn-sidebar-separator></shadcn-sidebar-separator>', 'shadcn-sidebar-separator', '.separator'],
    ['the handle between two panels', '<shadcn-resizable-handle with-handle></shadcn-resizable-handle>', 'shadcn-resizable-handle', '.grip'],
  ])('draw %s', async (_name, markup, host, line) => {
    const page = await mount(markup);

    expect(getComputedStyle(get(get(page, host).shadowRoot!, line)).backgroundColor).toBe(system('CanvasText'));
  });

  test('draw the lines beside a marker', async () => {
    const page = await mount('<shadcn-marker variant="separator">Today</shadcn-marker>');
    const line = getComputedStyle(part(get(page, 'shadcn-marker'), 'marker'), '::before');

    expect(line.backgroundColor).toBe(system('CanvasText'));
  });

  test('give each series of a chart its own colour', async () => {
    const page = await mount('<shadcn-chart><shadcn-chart-legend></shadcn-chart-legend></shadcn-chart>');
    const chart = get<Chart>(page, 'shadcn-chart');
    chart.config = { a: { label: 'A', color: 'rgb(255, 0, 0)' }, b: { label: 'B', color: 'rgb(0, 0, 255)' } };
    chart.data = { labels: ['May'], datasets: [{ key: 'a', data: [1] }, { key: 'b', data: [2] }] };
    await expect.poll(() => chart.chart).toBeTruthy();

    expect(chart.chart!.data.datasets.map(({ backgroundColor }) => String(backgroundColor))).toEqual([
      'rgb(255, 0, 0)',
      'rgb(0, 0, 255)',
    ]);
    const swatches = [...chart.shadowRoot!.querySelectorAll('.swatch')];
    expect(swatches.map((swatch) => getComputedStyle(swatch).backgroundColor)).toEqual([
      'rgb(255, 0, 0)',
      'rgb(0, 0, 255)',
    ]);
  });

  test('redraw a chart when they are turned off', async () => {
    const page = await mount('<shadcn-chart></shadcn-chart>');
    const chart = get<Chart>(page, 'shadcn-chart');
    chart.data = { labels: ['May'], datasets: [{ key: 'a', data: [1] }] };
    await expect.poll(() => chart.chart).toBeTruthy();
    const text = () => chart.chart!.options.scales!.x!.ticks!.color;
    const before = text();

    await emulate(null);

    await expect.poll(text).not.toBe(before);
  });
});
