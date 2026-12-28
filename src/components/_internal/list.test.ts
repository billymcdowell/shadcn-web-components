/**
 * The link every list depends on: the focused control is in a shadow root and
 * names an option outside it. See the header of `list.ts`.
 */
import { describe, expect, test } from 'vitest';
import { cdp, server } from 'vitest/browser';
import { get, mount } from '../../../test/helpers.js';
import { pointAt, pointControls, textMatches } from './list.js';

interface AXNode {
  role?: { value: string };
  name?: { value: string };
  backendDOMNodeId?: number;
  properties?: { name: string; value: { relatedNodes?: { backendDOMNodeId: number }[] } }[];
}

type Session = { send<T = unknown>(method: string, params?: object): Promise<T> };

/** The names of what the combobox's `relation` points at, in Chromium's accessibility tree. */
async function related(relation: 'activedescendant' | 'controls'): Promise<string[]> {
  const session = cdp() as unknown as Session;
  type Frame = { frame: { id: string; url: string }; childFrames?: Frame[] };
  const { frameTree } = await session.send<{ frameTree: Frame }>('Page.getFrameTree');
  const frames: string[] = [];
  const visit = (node: Frame) => {
    frames.push(node.frame.id);
    node.childFrames?.forEach(visit);
  };
  visit(frameTree);
  for (const frameId of frames) {
    const { nodes } = await session.send<{ nodes: AXNode[] }>('Accessibility.getFullAXTree', { frameId });
    const combobox = nodes.find((node) => node.role?.value === 'combobox' && node.name?.value === 'Search fruit');
    if (!combobox) continue;
    const targets = combobox.properties?.find((property) => property.name === relation)?.value.relatedNodes ?? [];
    return targets.map(
      (target) => nodes.find((node) => node.backendDOMNodeId === target.backendDOMNodeId)?.name?.value ?? '?',
    );
  }
  throw new Error('No combobox in the accessibility tree.');
}

async function fixture() {
  const page = await mount(`
    <div role="listbox" aria-label="Fruit">
      <div role="option" id="apple">Apple</div>
      <div role="option" id="pear">Pear</div>
    </div>
    <div class="host"></div>
  `);
  const root = get(page, '.host').attachShadow({ mode: 'open' });
  root.innerHTML = '<input role="combobox" aria-label="Search fruit" aria-expanded="true"><div id="inner">Inner</div>';
  const input = root.querySelector('input')!;
  input.focus();
  return { page, input, root };
}

describe('a control in a shadow root and options outside it', () => {
  test('the control can name an option and the listbox', async () => {
    const { page, input } = await fixture();

    expect(pointAt(input, get(page, '#pear'))).toBe(true);
    pointControls(input, get(page, '[role="listbox"]'));

    const element = input as HTMLInputElement & { ariaActiveDescendantElement: Element | null };
    expect(element.ariaActiveDescendantElement).toBe(get(page, '#pear'));

    expect(pointAt(input, null)).toBe(true);
    expect(element.ariaActiveDescendantElement).toBe(null);
  });

  test.runIf(server.browser === 'chromium')('the accessibility tree has both links', async () => {
    const { page, input } = await fixture();

    pointAt(input, get(page, '#pear'));
    pointControls(input, get(page, '[role="listbox"]'));

    await expect.poll(() => related('activedescendant')).toEqual(['Pear']);
    expect(await related('controls')).toEqual(['Fruit']);

    pointAt(input, get(page, '#apple'));
    await expect.poll(() => related('activedescendant')).toEqual(['Apple']);
  });

  test('a link into another shadow root is refused, and says so', async () => {
    const { page, root } = await fixture();
    const outside = document.createElement('input');
    page.append(outside);

    expect(pointAt(outside, root.querySelector('#inner'))).toBe(false);
  });
});

test('text matches without case or accents', () => {
  expect(textMatches('São Paulo', 'sao p')).toBe(true);
  expect(textMatches('Zurich', 'zü')).toBe(true);
  expect(textMatches('Zurich', 'ch z')).toBe(false);
});
