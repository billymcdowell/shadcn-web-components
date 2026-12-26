import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import type { AiFileTree } from '../src/ai/file-tree/index.ts';
import { get, mount, part, settle } from './helpers.ts';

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
});
