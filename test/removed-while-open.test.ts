/** A view is taken away, as on a change of route, while something in it is open. */
import { expect, test } from 'vitest';
import { get, mount, press, settle } from './helpers.js';
import '../src/index.js';

const triggered = (tag: string, inside = 'Text') =>
  `<shadcn-${tag} open><shadcn-${tag}-trigger><shadcn-button>Open</shadcn-button></shadcn-${tag}-trigger><shadcn-${tag}-content>${inside}</shadcn-${tag}-content></shadcn-${tag}>`;

const cases: Record<string, string> = {
  popover: triggered('popover'),
  tooltip: triggered('tooltip'),
  'hover-card': triggered('hover-card'),
  'dropdown-menu': triggered('dropdown-menu', '<shadcn-dropdown-menu-item>One</shadcn-dropdown-menu-item>'),
  dialog: triggered('dialog'),
  sheet: triggered('sheet'),
  drawer: triggered('drawer'),
  select: `<shadcn-select open><shadcn-select-trigger></shadcn-select-trigger><shadcn-select-content>
    <shadcn-select-item value="a">A</shadcn-select-item></shadcn-select-content></shadcn-select>`,
  combobox: `<shadcn-combobox open><shadcn-combobox-trigger aria-label="Letter"></shadcn-combobox-trigger><shadcn-combobox-content>
    <shadcn-combobox-input show-trigger="false"></shadcn-combobox-input><shadcn-combobox-list>
    <shadcn-combobox-item value="a">A</shadcn-combobox-item></shadcn-combobox-list></shadcn-combobox-content></shadcn-combobox>`,
  'date-picker': '<shadcn-date-picker open></shadcn-date-picker>',
  'navigation-menu': `<shadcn-navigation-menu value="a"><shadcn-navigation-menu-list><shadcn-navigation-menu-item value="a">
    <shadcn-navigation-menu-trigger>A</shadcn-navigation-menu-trigger><shadcn-navigation-menu-content>Text</shadcn-navigation-menu-content>
    </shadcn-navigation-menu-item></shadcn-navigation-menu-list></shadcn-navigation-menu>`,
};

const everything = (root: ParentNode): Element[] =>
  [...root.querySelectorAll('*')].flatMap((each) => [each, ...(each.shadowRoot ? everything(each.shadowRoot) : [])]);

test.for(Object.keys(cases))('%s does not hold on to Escape', async (name) => {
  const page = await mount(`<div id="view">${cases[name]}</div>`);
  await settle();
  const view = get(page, '#view');
  // Whatever is waiting to render when the view goes still does so afterwards.
  for (const each of everything(view)) (each as { requestUpdate?(): void }).requestUpdate?.();
  view.remove();
  await settle();

  const prevented = new Promise<boolean>((resolve) => {
    window.addEventListener('keydown', (event) => queueMicrotask(() => resolve(event.defaultPrevented)), { once: true });
  });
  await press('{Escape}');
  expect(await prevented).toBe(false);
});
