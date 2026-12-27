import { userEvent } from 'vitest/browser';
import { settle } from '../../test/helpers.ts';
import './app.ts';
import type { Designer } from './app.ts';

const mounted: HTMLElement[] = [];

export function every(root: ParentNode): Element[] {
  return [...root.querySelectorAll('*')].flatMap((element) => [element, ...(element.shadowRoot ? every(element.shadowRoot) : [])]);
}

/** The first element that matches, looking through shadow roots. */
export function deep<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const found = every(root.nodeType === Node.ELEMENT_NODE && (root as Element).shadowRoot ? (root as Element).shadowRoot! : root).find((element) => element.matches(selector));
  if (!found) throw new Error(`Nothing matches ${selector}`);
  return found as T;
}

export const deepAll = (root: ParentNode, selector: string): Element[] =>
  every((root as Element).shadowRoot ?? root).filter((element) => element.matches(selector));

export function inner(host: Element, selector: string): HTMLElement {
  const root = host.shadowRoot;
  const found = root?.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`Nothing matches ${selector} in <${host.localName}>`);
  return found;
}

export async function mountDesigner(code = '', size: [number, number] = [1280, 800]): Promise<Designer> {
  const app = document.createElement('theme-designer-app') as Designer;
  app.style.cssText = `display:block;width:${size[0]}px;height:${size[1]}px`;
  app.code = code;
  document.body.append(app);
  mounted.push(app);
  await settle();
  return app;
}

export function unmountDesigners(): void {
  for (const app of mounted.splice(0)) app.remove();
}

export const previewBox = (app: Designer): HTMLElement => inner(deep(app, 'theme-designer-preview'), '.box');
export const tokenOf = (app: Designer, name: string): string => previewBox(app).style.getPropertyValue(`--${name}`);
export const codeShown = (app: Designer): string => deep(deep(app, 'theme-designer-panel'), 'output').textContent ?? '';

export async function type(field: Element, text: string): Promise<void> {
  const input = field.localName === 'input' ? field : (field.shadowRoot?.querySelector('input') ?? field);
  await userEvent.clear(input);
  await userEvent.type(input, text);
}

export const rowOf = (app: Designer, tag: string, index = 0): HTMLElement => deepAll(app, tag)[index] as HTMLElement;
export const triggerOf = (row: Element): HTMLElement => inner(row, '.trigger');
export const optionOf = (row: Element, id: string): HTMLElement => {
  const choices = deep(row.shadowRoot!, 'theme-designer-choices');
  return inner(choices, `[role="option"][data-id="${id}"]`);
};

/** A tool of the panel by its name. */
export function tool(app: Designer, label: string): HTMLElement {
  const buttons = deepAll(app, 'shadcn-button').filter((button) => button.getAttribute('aria-label') === label);
  if (!buttons[0]) throw new Error(`No tool called ${label}`);
  return buttons[0] as HTMLElement;
}

export async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  await settle();
}
