/** Commands that run in Node and drive the test page through Playwright. */
import type { BrowserCommand } from 'vitest/node';
import type { CDPSession, Frame, Locator, Page } from 'playwright';
import type { AccessibleNode } from './types.ts';

const sessions = new WeakMap<Page, Promise<CDPSession>>();

const stateNames = ['checked', 'disabled', 'expanded', 'pressed', 'required', 'selected', 'level'] as const;
const silentRoles = new Set(['generic', 'none', 'text', 'StaticText', 'InlineTextBox', 'LineBreak']);

export const accessibleNodes: BrowserCommand<[marker: string]> = async (context, marker) => {
  if (context.page.context().browser()?.browserType().name() === 'chromium') {
    return chromiumNodes(context.page, marker);
  }
  return ariaNodes(await context.frame(), `[data-a11y-root="${marker}"]`);
};

export const emulateMedia: BrowserCommand<[options: { reducedMotion?: 'reduce' | 'no-preference' | null }]> = async (
  context,
  options,
) => {
  await context.page.emulateMedia(options);
};

export const resetPointer: BrowserCommand<[]> = async (context) => {
  await context.page.mouse.move(0, 0);
};

/** Where a point of the test frame is in the Playwright page around it. */
async function pagePoint(frame: Frame, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = await (await frame.frameElement()).boundingBox();
  if (!box) throw new Error('The test frame is not shown.');
  const scale = box.width / (await frame.evaluate(() => window.innerWidth));
  return { x: box.x + x * scale, y: box.y + y * scale };
}

/** One move of the real pointer, for paths across several elements. */
export const movePointer: BrowserCommand<[x: number, y: number]> = async (context, x, y) => {
  const point = await pagePoint(await context.frame(), x, y);
  await context.page.mouse.move(point.x, point.y);
};

/** Presses the real pointer's button where it is, or lets it go. */
export const holdPointer: BrowserCommand<[down: boolean]> = async (context, down) => {
  await context.page.mouse[down ? 'down' : 'up']();
};

/** A real touch at a point. Chromium only: the others need a context made for touch. */
export const tapAt: BrowserCommand<[x: number, y: number]> = async (context, x, y) => {
  const point = await pagePoint(await context.frame(), x, y);
  const session = await context.page.context().newCDPSession(context.page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
};

let clipboardIsFree = Promise.resolve();
let leave = (): void => {};

/** Waits until no other page uses the clipboard, which all pages of a browser share. */
export const takeClipboard: BrowserCommand<[]> = async () => {
  const before = clipboardIsFree;
  let free = (): void => {};
  clipboardIsFree = new Promise((resolve) => (free = resolve));
  await before;
  leave = free;
  // The page may close before it gives the clipboard back.
  setTimeout(free, 5000);
};

export const leaveClipboard: BrowserCommand<[]> = () => leave();

interface DomNode {
  backendNodeId: number;
  attributes?: string[];
  children?: DomNode[];
  shadowRoots?: DomNode[];
  contentDocument?: DomNode;
}

/** The marked node, and the document (the test's iframe's) that it is in. */
function findMarked(node: DomNode, marker: string, document = node): { target: DomNode; document: DomNode } | undefined {
  const index = node.attributes?.indexOf('data-a11y-root') ?? -1;
  if (index >= 0 && node.attributes?.[index + 1] === marker) return { target: node, document };
  for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) {
    const found = findMarked(child, marker, document);
    if (found) return found;
  }
  return node.contentDocument ? findMarked(node.contentDocument, marker) : undefined;
}

function backendIds(node: DomNode, ids = new Set<number>()): Set<number> {
  ids.add(node.backendNodeId);
  [...(node.children ?? []), ...(node.shadowRoots ?? [])].forEach((child) => backendIds(child, ids));
  return ids;
}

/** The accessibility tree Chromium hands to assistive technology. */
async function chromiumNodes(page: Page, marker: string): Promise<AccessibleNode[]> {
  let session = sessions.get(page);
  if (!session) {
    session = page.context().newCDPSession(page);
    sessions.set(page, session);
  }
  const cdp = await session;
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const marked = findMarked(root, marker);
  if (!marked) throw new Error('The element is not in the document.');
  const query = async (node: DomNode) =>
    (await cdp.send('Accessibility.queryAXTree', { backendNodeId: node.backendNodeId })).nodes;
  let nodes = await query(marked.target);
  // An open modal dialog makes its own ancestors inert, and Chromium answers
  // nothing for an inert node: ask the document and keep what is under `target`.
  if (!nodes.length) {
    const under = backendIds(marked.target);
    nodes = (await query(marked.document)).filter(
      (node) => node.backendDOMNodeId !== undefined && under.has(node.backendDOMNodeId),
    );
  }

  return nodes
    .filter((node) => !node.ignored && !silentRoles.has(String(node.role?.value)))
    .map((node) => {
      const result: AccessibleNode = {
        role: String(node.role?.value ?? ''),
        name: String(node.name?.value ?? ''),
        description: String(node.description?.value ?? ''),
      };
      for (const property of node.properties ?? []) {
        const state = stateNames.find((name) => name === property.name);
        if (state) Object.assign(result, { [state]: property.value.value });
      }
      return result;
    });
}

type AriaNode = { role: string; name?: string; children?: (AriaNode | string)[] } & Partial<AccessibleNode>;

/**
 * Firefox and WebKit give Playwright no access to their accessibility tree, so
 * this uses Playwright's own ARIA computation. It does not see ElementInternals.
 */
async function ariaNodes(frame: Frame, selector: string): Promise<AccessibleNode[]> {
  const root = frame.locator(selector);
  const snapshot = (await root.ariaSnapshotJSON()) as AriaNode | AriaNode[];
  const flat: AriaNode[] = [];
  const visit = (node: AriaNode | string) => {
    if (typeof node === 'string') return;
    if (node.role && !silentRoles.has(node.role)) flat.push(node);
    node.children?.forEach(visit);
  };
  (Array.isArray(snapshot) ? snapshot : [snapshot]).forEach(visit);

  const seen = new Map<string, number>();
  const results: AccessibleNode[] = [];
  for (const node of flat) {
    const key = `${node.role} ${node.name ?? ''}`;
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    const matches = root.getByRole(node.role as Parameters<Locator['getByRole']>[0], {
      name: node.name ?? '',
      exact: true,
    });
    const result: AccessibleNode = {
      role: node.role,
      name: node.name ?? '',
      description: await describe(matches, index),
    };
    for (const state of stateNames) {
      if (node[state] !== undefined) Object.assign(result, { [state]: node[state] });
    }
    results.push(result);
  }
  return results;
}

/**
 * The description of one of `matches`: aria-describedby, then aria-description,
 * as the accessible description rules order them. Uses `evaluateAll` because
 * `evaluate` waits for ever for an element that has just closed.
 */
function describe(matches: Locator, index: number): Promise<string> {
  return matches.evaluateAll((elements, at) => {
    const element = elements[at];
    if (!element) return '';
    const textOf = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
      let children: Node[] = [...((node as Element).shadowRoot ?? node).childNodes];
      if (node instanceof HTMLSlotElement && node.assignedNodes().length) children = node.assignedNodes();
      return children.map(textOf).join('');
    };
    const scope = element.getRootNode() as Document | ShadowRoot;
    const referenced =
      element.ariaDescribedByElements ??
      (element.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .flatMap((id) => (id ? (scope.getElementById(id) ?? []) : []));
    const text = referenced.length
      ? referenced.map(textOf).join(' ')
      : (element.getAttribute('aria-description') ?? '');
    return text.replace(/\s+/g, ' ').trim();
  }, index);
}

/** A blank page of the same origin as the test, with its clock set to `timeZone`. */
async function inTimeZone<T>(context: Parameters<BrowserCommand<[]>>[0], timeZone: string, run: (page: Page) => Promise<T>) {
  const browser = context.page.context().browser();
  if (!browser) throw new Error('The browser cannot open another context.');
  const other = await browser.newContext({ timezoneId: timeZone });
  try {
    const page = await other.newPage();
    // Any answer from the server will do: only its origin is needed to import from it.
    await page.goto(new URL('/favicon.ico', (await context.frame()).url()).href);
    return await run(page);
  } finally {
    await other.close();
  }
}

/** Calls exports of the module at `url` in a page in `timeZone`. */
export const callInTimeZone: BrowserCommand<[timeZone: string, url: string, calls: [string, ...unknown[]][]]> = (
  context,
  timeZone,
  url,
  calls,
) =>
  inTimeZone(context, timeZone, (page) =>
    page.evaluate(
      async ({ url, calls }) => {
        const module = (await import(/* @vite-ignore */ url)) as Record<string, (...args: unknown[]) => unknown>;
        return calls.map(([name, ...args]) => module[name](...args));
      },
      { url, calls },
    ),
  );

/** The day of the month and the hour a `Date` for each local midnight ends up at in `timeZone`. */
export const midnightsInTimeZone: BrowserCommand<[timeZone: string, days: [number, number, number][]]> = (
  context,
  timeZone,
  days,
) =>
  inTimeZone(context, timeZone, (page) =>
    page.evaluate(
      (days) =>
        days.map(([year, month, day]) => {
          const date = new Date(year, month, day);
          return [date.getDate(), date.getHours()];
        }),
      days,
    ),
  );
