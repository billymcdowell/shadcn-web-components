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

interface DomNode {
  backendNodeId: number;
  attributes?: string[];
  children?: DomNode[];
  shadowRoots?: DomNode[];
  contentDocument?: DomNode;
}

function findMarked(node: DomNode, marker: string): DomNode | undefined {
  const index = node.attributes?.indexOf('data-a11y-root') ?? -1;
  if (index >= 0 && node.attributes?.[index + 1] === marker) return node;
  const next = [...(node.children ?? []), ...(node.shadowRoots ?? [])];
  if (node.contentDocument) next.push(node.contentDocument);
  for (const child of next) {
    const found = findMarked(child, marker);
    if (found) return found;
  }
  return undefined;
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
  const target = findMarked(root, marker);
  if (!target) throw new Error('The element is not in the document.');
  const { nodes } = await cdp.send('Accessibility.queryAXTree', { backendNodeId: target.backendNodeId });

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
      description: (await matches.count()) > index ? await describe(matches.nth(index)) : '',
    };
    for (const state of stateNames) {
      if (node[state] !== undefined) Object.assign(result, { [state]: node[state] });
    }
    results.push(result);
  }
  return results;
}

/** aria-describedby, then aria-description, as the accessible description rules order them. */
function describe(locator: Locator): Promise<string> {
  return locator.evaluate((element) => {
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
  });
}
