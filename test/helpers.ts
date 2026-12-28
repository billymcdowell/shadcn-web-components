import axe from 'axe-core';
import { commands, userEvent } from 'vitest/browser';
import type { AccessibleNode } from './types.ts';

export { userEvent };
export type { AccessibleNode };

declare module 'vitest/browser' {
  interface BrowserCommands {
    accessibleNodes: (marker: string) => Promise<AccessibleNode[]>;
    emulateMedia: (options: { reducedMotion?: 'reduce' | 'no-preference' | null }) => Promise<void>;
    resetPointer: () => Promise<void>;
    movePointer: (x: number, y: number) => Promise<void>;
    holdPointer: (down: boolean) => Promise<void>;
    tapAt: (x: number, y: number) => Promise<void>;
    takeClipboard: () => Promise<void>;
    leaveClipboard: () => Promise<void>;
    callInTimeZone: (timeZone: string, url: string, calls: [string, ...unknown[]][]) => Promise<unknown[]>;
    midnightsInTimeZone: (timeZone: string, days: [number, number, number][]) => Promise<[number, number][]>;
  }
}

const mounted = new Set<HTMLElement>();
const rootAttributes = ['data-theme', 'dir', 'style', 'class'];

/** Adds the markup to the page and waits until its elements have rendered. */
export async function mount(markup: string): Promise<HTMLDivElement> {
  const container = document.createElement('div');
  container.innerHTML = markup;
  document.body.append(container);
  mounted.add(container);
  await settle();
  return container;
}

/** Presses the pointer's button where it is, or lets it go. */
export async function holdPointer(down: boolean): Promise<void> {
  await commands.holdPointer(down);
}

export async function cleanup(): Promise<void> {
  // Firefox leaves a validation message open over an element that is removed
  // while focused, and it swallows the next test's clicks.
  (deepActiveElement() as HTMLElement | null)?.blur();
  for (const container of mounted) container.remove();
  mounted.clear();
  for (const attribute of rootAttributes) document.documentElement.removeAttribute(attribute);
  document.body.style.overflow = '';
  await commands.resetPointer();
  await commands.emulateMedia({ reducedMotion: null });
}

/** The first match for `selector`, which must exist. */
export function get<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

/** An element exposed as `::part(name)` by `host`. */
export function part<T extends Element = HTMLElement>(host: Element, name: string): T {
  if (!host.shadowRoot) throw new Error(`<${host.localName}> has no shadow root`);
  return get<T>(host.shadowRoot, `[part~="${name}"]`);
}

function allElements(root: ParentNode): Element[] {
  return [...root.querySelectorAll('*')].flatMap((element) => [
    element,
    ...(element.shadowRoot ? allElements(element.shadowRoot) : []),
  ]);
}

export const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** Waits for Lit updates and for the work components defer to the next frames. */
export async function settle(): Promise<void> {
  for (let round = 0; round < 3; round += 1) {
    await Promise.all(
      allElements(document.body).map((element) => (element as { updateComplete?: Promise<unknown> }).updateComplete),
    );
    await frame();
  }
}

/** The focused element, followed through shadow roots. */
export function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/** Whether focus is on `element`, in its shadow tree or among its children. */
export function hasFocusWithin(element: Element): boolean {
  let node: Node | null = deepActiveElement();
  while (node) {
    if (node === element) return true;
    node = node instanceof ShadowRoot ? node.host : node.parentNode;
  }
  return false;
}

/** Real key presses, for example `press('{Tab}')` or `press('{Shift>}{Tab}{/Shift}')`. */
export async function press(keys: string): Promise<void> {
  await userEvent.keyboard(keys);
  await settle();
}

/** A real pointer click. */
export async function click(element: Element): Promise<void> {
  await userEvent.click(element);
  await settle();
}

/** Moves the real pointer to a viewport point. */
export async function movePointer(x: number, y: number): Promise<void> {
  await commands.movePointer(Math.round(x), Math.round(y));
}

/** Copies what is selected and pastes it into `target`, while no other test uses the clipboard. */
export async function copyInto(target: HTMLElement): Promise<void> {
  await commands.takeClipboard();
  try {
    await userEvent.copy();
    target.focus();
    await userEvent.paste();
  } finally {
    await commands.leaveClipboard();
  }
}

/** Taps the middle of `element` with a finger. Chromium only. */
export async function tap(element: Element): Promise<void> {
  const box = element.getBoundingClientRect();
  await commands.tapAt(box.x + box.width / 2, box.y + box.height / 2);
  await settle();
}

/** Sends what a finger at a point sends to `element`. No real touch, so it works in every browser. */
export function finger(element: Element, type: string, x: number, y: number): void {
  element.dispatchEvent(
    new PointerEvent(type, {
      pointerType: 'touch',
      pointerId: 7,
      isPrimary: true,
      clientX: x,
      clientY: y,
      bubbles: true,
      composed: true,
      cancelable: true,
    }),
  );
}

/** The topmost element at a viewport point, followed through shadow roots. */
export function elementAt(x: number, y: number): Element | null {
  let element = document.elementFromPoint(x, y);
  while (element?.shadowRoot) {
    const inner = element.shadowRoot.elementFromPoint(x, y);
    if (!inner || inner === element) break;
    element = inner;
  }
  return element;
}

/** Whether the centre of `element` shows it, and not something that clips or covers it. */
export function isHittable(element: Element): boolean {
  const box = element.getBoundingClientRect();
  let node: Node | null = elementAt(box.x + box.width / 2, box.y + box.height / 2);
  while (node) {
    if (node === element) return true;
    node = node instanceof ShadowRoot ? node.host : ((node as Element).assignedSlot ?? node.parentNode);
  }
  return false;
}

let markers = 0;

/**
 * Roles, names, descriptions and states under `root`. Chromium reports its own
 * accessibility tree; Firefox and WebKit use Playwright's ARIA computation,
 * which does not see ElementInternals.
 */
export async function accessibleNodes(root: Element): Promise<AccessibleNode[]> {
  const marker = String((markers += 1));
  root.setAttribute('data-a11y-root', marker);
  try {
    return await commands.accessibleNodes(marker);
  } finally {
    root.removeAttribute('data-a11y-root');
  }
}

/** The names of every node with `role` under `root`, in tree order. */
export async function accessibleNames(root: Element, role: string): Promise<string[]> {
  return (await accessibleNodes(root)).filter((node) => node.role === role).map((node) => node.name);
}

export interface AxeViolation {
  theme: 'light' | 'dark';
  rule: string;
  targets: string[];
}

/** Runs axe on `root` in the light and then the dark theme. */
export async function axeViolations(root: Element): Promise<AxeViolation[]> {
  const found: AxeViolation[] = [];
  const previous = document.documentElement.getAttribute('data-theme');
  for (const theme of ['light', 'dark'] as const) {
    document.documentElement.setAttribute('data-theme', theme);
    await settle();
    // Colour transitions would otherwise be measured half way. Asked of each
    // element, because the document's list leaves out shadow trees.
    for (const animation of allElements(document.body).flatMap((element) => element.getAnimations())) {
      if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    }
    const results = await axe.run(root);
    for (const violation of results.violations) {
      found.push({ theme, rule: violation.id, targets: violation.nodes.map((node) => node.target.join(' ')) });
    }
  }
  if (previous === null) document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', previous);
  return found;
}
