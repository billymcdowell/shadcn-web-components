import { afterEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNodes,
  axeViolations,
  deepActiveElement,
  elementAt,
  get,
  holdPointer,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { ResizableHandle, ResizablePanel, ResizablePanelGroup } from './index.js';

const panel = (attributes = '', body = '') => `<shadcn-resizable-panel ${attributes}>${body}</shadcn-resizable-panel>`;
const handle = (attributes = '') => `<shadcn-resizable-handle ${attributes}></shadcn-resizable-handle>`;

const group = (panels: string[], attributes = '', width = 401, height = 100) => `
  <div style="width: ${width}px; height: ${height}px">
    <shadcn-resizable-panel-group ${attributes}>${panels.map((each) => panel(each)).join(handle())}</shadcn-resizable-panel-group>
  </div>`;

const root = (page: ParentNode) => get<ResizablePanelGroup>(page, 'shadcn-resizable-panel-group');
const panels = (page: ParentNode) => [...page.querySelectorAll<ResizablePanel>('shadcn-resizable-panel')];
const handles = (page: ParentNode) => [...page.querySelectorAll<ResizableHandle>('shadcn-resizable-handle')];
const widths = (page: ParentNode) => panels(page).map((each) => Math.round(each.getBoundingClientRect().width));
const heights = (page: ParentNode) => panels(page).map((each) => Math.round(each.getBoundingClientRect().height));
const layout = (page: ParentNode) => root(page).getLayout().map((size) => Math.round(size * 10) / 10);
const value = (element: Element) =>
  ['aria-valuemin', 'aria-valuenow', 'aria-valuemax'].map((name) => Number(element.getAttribute(name)));

function heard(page: Element) {
  const events: [string, number[]][] = [];
  for (const name of ['resizable-value-change', 'resizable-change', 'resizable-commit']) {
    page.addEventListener(name, (event) =>
      events.push([name, (event as CustomEvent<{ sizes: number[] }>).detail.sizes.map((size) => Math.round(size))]),
    );
  }
  return events;
}

const names = (events: [string, number[]][]) => events.map(([name]) => name);

/** Holds the pointer down on the handle's middle. */
async function grab(target: Element): Promise<{ to: (dx: number, dy?: number) => Promise<void>; drop: () => Promise<void> }> {
  const box = target.getBoundingClientRect();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await movePointer(x, y);
  await holdPointer(true);
  return {
    to: async (dx, dy = 0) => {
      await movePointer(x + dx, y + dy);
      await settle();
    },
    drop: async () => {
      await holdPointer(false);
      await settle();
    },
  };
}

// A test that fails mid-drag must not leave the button down for the next one.
afterEach(() => holdPointer(false));

describe('shadcn-resizable layout', () => {
  test('panels share the room by their default sizes, and the rest equally', async () => {
    const page = await mount(group(['default-size="50"', '', '']));

    expect(layout(page)).toEqual([50, 25, 25]);
    expect(widths(page)).toEqual([200, 100, 100]);
  });

  test('a vertical group stacks them', async () => {
    const page = await mount(group(['default-size="25"', ''], 'orientation="vertical"', 400, 201));

    expect(heights(page)).toEqual([50, 150]);
    expect(handles(page)[0].getAttribute('aria-orientation')).toBe('horizontal');
  });

  test.each([
    ['default-size="100px"', 100],
    ['default-size="25%"', 100],
    ['default-size="25"', 100],
    ['default-size="5rem"', 80],
  ])('%s', async (attributes, expected) => {
    const page = await mount(group([attributes, '']));

    expect(widths(page)).toEqual([expected, 400 - expected]);
  });

  test('limits in pixels hold', async () => {
    const page = await mount(group(['default-size="50" min-size="120px" max-size="240px"', '']));

    root(page).setLayout([1, 99]);
    expect(widths(page)).toEqual([120, 280]);
    root(page).setLayout([99, 1]);
    expect(widths(page)).toEqual([240, 160]);
  });

  test('a size written as a bare number reads as a number, and taken away is the usual one again', async () => {
    const page = await mount(group(['min-size="30" max-size="200px"', '']));
    const [first] = panels(page);

    expect([first.minSize, first.maxSize]).toEqual([30, '200px']);

    first.removeAttribute('min-size');
    await settle();
    root(page).setLayout([1, 99]);
    expect(first.minSize).toBe(10);
    expect(layout(page)).toEqual([10, 90]);
  });

  test('keeps the shares as the group is resized, and the limits', async () => {
    const page = await mount(group(['default-size="25" min-size="100px"', '']));
    const box = get(page, 'div');
    const events = heard(page);

    box.style.width = '801px';
    await vi.waitFor(() => expect(widths(page)).toEqual([200, 600]));
    box.style.width = '201px';
    await vi.waitFor(() => expect(widths(page)).toEqual([100, 100]));
    box.style.width = '801px';
    await vi.waitFor(() => expect(widths(page)).toEqual([200, 600]));
    expect(events).toEqual([]);
  });

  test('a default in pixels waits for the group to have a size', async () => {
    const page = await mount(`<div style="display: none">${group(['default-size="100px"', ''])}</div>`);

    (page.firstElementChild as HTMLElement).style.display = 'block';

    await vi.waitFor(() => expect(widths(page)).toEqual([100, 300]));
  });

  test('setLayout brings the numbers to 100 and within the limits, and fires nothing', async () => {
    const page = await mount(group(['', 'min-size="30"']));
    const events = heard(page);

    root(page).setLayout([3, 1]);
    expect(layout(page)).toEqual([70, 30]);
    root(page).setLayout([1, 3]);
    expect(layout(page)).toEqual([25, 75]);
    expect(() => root(page).setLayout([1])).toThrow(TypeError);
    expect(() => root(page).setLayout([0, 0])).toThrow(TypeError);
    expect(() => root(page).setLayout([-1, 2])).toThrow(TypeError);
    expect(events).toEqual([]);
  });

  test('a script sizes one panel and its neighbour makes room', async () => {
    // 402 leaves the panels 400px beside the two handles.
    const page = await mount(group(['', '', ''], '', 402));
    const [first, , last] = panels(page);
    const events = heard(page);

    first.resize(50);
    expect(layout(page)).toEqual([50, 16.7, 33.3]);
    last.size = 10;
    expect(layout(page)).toEqual([50, 40, 10]);
    first.resize('100px');
    expect(layout(page)).toEqual([25, 65, 10]);
    expect(events).toEqual([]);
  });

  test('a script collapses and expands a panel', async () => {
    const page = await mount(group(['default-size="30" min-size="20" collapsible', '']));
    const [first] = panels(page);

    first.collapse();
    await settle();
    expect(layout(page)).toEqual([0, 100]);
    expect(first.collapsed).toBe(true);
    expect(first.hasAttribute('data-collapsed')).toBe(true);

    first.expand();
    await settle();
    expect(layout(page)).toEqual([30, 70]);
    expect(first.collapsed).toBe(false);
  });

  test('a panel closed to nothing takes no focus', async () => {
    const page = await mount(`<button>Before</button>${group(['collapsible', ''])}`);
    panels(page)[0].insertAdjacentHTML('beforeend', '<button>Inside</button>');
    panels(page)[0].collapse();
    await settle();

    get(page, 'button').focus();
    await press('{Tab}');

    expect(deepActiveElement()).toBe(handles(page)[0]);
  });

  test('a collapsed size keeps what is inside reachable', async () => {
    const page = await mount(group(['collapsible collapsed-size="40px" min-size="30"', ''], 'style="--x: 0"'));

    panels(page)[0].collapse();
    await settle();

    expect(widths(page)[0]).toBe(40);
    expect(part(panels(page)[0], 'panel').inert).toBe(false);
  });

  test('a panel that starts at 0 and can collapse starts closed', async () => {
    const page = await mount(group(['default-size="0" collapsible', '']));

    expect(layout(page)).toEqual([0, 100]);
  });

  test('panels added, removed and reordered later are laid out', async () => {
    const page = await mount(group(['default-size="50"', 'default-size="50"']));
    const element = root(page);

    element.insertAdjacentHTML('beforeend', handle() + panel('default-size="20"'));
    await settle();
    expect(layout(page)).toEqual([40, 40, 20]);
    expect(handles(page).map((each) => each.getAttribute('aria-valuenow'))).toEqual(['40', '40']);

    element.prepend(panels(page)[2]);
    element.insertBefore(handles(page)[1], panels(page)[1]);
    await settle();
    expect(layout(page)).toEqual([20, 40, 40]);

    handles(page)[1].remove();
    panels(page)[2].remove();
    await settle();
    expect(layout(page)).toEqual([33.3, 66.7]);
  });

  test('nested groups size their own panels', async () => {
    const page = await mount(`
      <div style="width: 401px; height: 201px">
        <shadcn-resizable-panel-group>
          ${panel('default-size="50"')}${handle()}
          <shadcn-resizable-panel default-size="50">
            <shadcn-resizable-panel-group id="inner" orientation="vertical">
              ${panel('default-size="25"')}${handle()}${panel()}
            </shadcn-resizable-panel-group>
          </shadcn-resizable-panel>
        </shadcn-resizable-panel-group>
      </div>`);
    const inner = get<ResizablePanelGroup>(page, '#inner');
    const events = heard(page);
    const from: string[] = [];
    page.addEventListener('resizable-commit', (event) => from.push((event.target as Element).id));

    expect(inner.getLayout()).toEqual([25, 75]);
    get(inner, 'shadcn-resizable-handle').focus();
    await press('{ArrowDown}');

    expect(inner.getLayout()).toEqual([26, 74]);
    expect(root(page).getLayout()).toEqual([50, 50]);
    expect(from).toEqual(['inner']);
    expect(names(events)).toEqual(['resizable-value-change', 'resizable-change', 'resizable-commit']);
  });
});

describe('shadcn-resizable handle', () => {
  test('is a focusable separator with a name, a value and what it controls', async () => {
    const page = await mount(group(['default-size="30" min-size="20" max-size="70"', 'min-size="40"']));
    const [bar] = handles(page);
    const nodes = await accessibleNodes(page);

    expect(bar.getAttribute('role')).toBe('separator');
    expect(bar.getAttribute('aria-orientation')).toBe('vertical');
    expect(nodes.find((node) => node.role === 'separator' || node.role === 'splitter')?.name).toBe('Resize panels');
    expect(value(bar)).toEqual([20, 30, 60]);
    expect(bar.getAttribute('aria-controls')).toBe(panels(page)[0].id);
    expect(panels(page)[0].id).not.toBe('');
  });

  test('takes the page’s name over its own', async () => {
    const page = await mount(`
      <div style="width: 200px; height: 50px"><shadcn-resizable-panel-group>
        ${panel()}${handle('aria-label="Sidebar width"')}${panel()}${handle('label="Breite"')}${panel()}
      </shadcn-resizable-panel-group></div>`);

    expect(handles(page).map((each) => each.getAttribute('aria-label'))).toEqual(['Sidebar width', 'Breite']);
  });

  test('arrows move it by 1, with Shift by 10, and Home and End to the limits', async () => {
    const page = await mount(group(['min-size="20" max-size="70"', '']));
    const events = heard(page);
    handles(page)[0].focus();

    await press('{ArrowRight}');
    expect(layout(page)).toEqual([51, 49]);
    await press('{ArrowLeft}');
    await press('{ArrowLeft}');
    expect(layout(page)).toEqual([49, 51]);
    await press('{Shift>}{ArrowRight}{/Shift}');
    expect(layout(page)).toEqual([59, 41]);
    await press('{Home}');
    expect(layout(page)).toEqual([20, 80]);
    await press('{End}');
    expect(layout(page)).toEqual([70, 30]);
    await press('{ArrowUp}');
    expect(layout(page)).toEqual([70, 30]);
    events.length = 0;
    await press('{ArrowRight}');
    expect(events).toEqual([]);
    await press('{ArrowLeft}');
    expect(events).toEqual([
      ['resizable-value-change', [69, 31]],
      ['resizable-change', [69, 31]],
      ['resizable-commit', [69, 31]],
    ]);
  });

  test('up and down move the handle of a vertical group', async () => {
    const page = await mount(group(['', ''], 'orientation="vertical"', 200, 201));
    handles(page)[0].focus();

    await press('{ArrowDown}');
    expect(layout(page)).toEqual([51, 49]);
    await press('{ArrowUp}');
    await press('{ArrowUp}');
    expect(layout(page)).toEqual([49, 51]);
    await press('{ArrowLeft}');
    expect(layout(page)).toEqual([49, 51]);
  });

  test('right to left, the first panel is on the right and the arrows follow what is seen', async () => {
    const page = await mount(`<div dir="rtl">${group(['default-size="25"', ''])}</div>`);
    const [first, second] = panels(page);
    expect(first.getBoundingClientRect().left).toBeGreaterThan(second.getBoundingClientRect().left);
    handles(page)[0].focus();

    await press('{ArrowLeft}');
    expect(layout(page)).toEqual([26, 74]);

    const drag = await grab(handles(page)[0]);
    await drag.to(-40);
    await drag.drop();
    expect(layout(page)).toEqual([36, 64]);
  });

  test('a drag moves it, and says when it is over', async () => {
    const page = await mount(group(['', '']));
    const events = heard(page);

    const drag = await grab(handles(page)[0]);
    expect(handles(page)[0].getAttribute('data-separator')).toBe('active');
    await drag.to(40);
    expect(widths(page)).toEqual([240, 160]);
    await drag.to(-80);
    expect(widths(page)).toEqual([120, 280]);
    expect(names(events)).not.toContain('resizable-commit');
    await drag.drop();

    expect(handles(page)[0].getAttribute('data-separator')).toBe('inactive');
    expect(events[events.length - 1]).toEqual(['resizable-commit', [30, 70]]);
    expect(events[0]).toEqual(['resizable-value-change', [60, 40]]);
    expect(deepActiveElement()).toBe(handles(page)[0]);
  });

  test('a drag that ends where it began commits nothing', async () => {
    const page = await mount(group(['', '']));
    const events = heard(page);

    const drag = await grab(handles(page)[0]);
    await drag.to(40);
    await drag.to(0);
    await drag.drop();

    expect(names(events)).not.toContain('resizable-commit');
  });

  test('preventDefault on resizable-value-change refuses the change', async () => {
    const page = await mount(group(['', '']));
    page.addEventListener('resizable-value-change', (event) => event.preventDefault());
    const events = heard(page);

    handles(page)[0].focus();
    await press('{ArrowRight}');
    const drag = await grab(handles(page)[0]);
    await drag.to(40);
    await drag.drop();

    expect(layout(page)).toEqual([50, 50]);
    expect(new Set(names(events))).toEqual(new Set(['resizable-value-change']));
  });

  test('past a panel at its smallest, the next one gives way', async () => {
    const page = await mount(group(['default-size="40"', 'default-size="30"', 'default-size="30"'], '', 402));

    const drag = await grab(handles(page)[0]);
    await drag.to(160);
    expect(layout(page)).toEqual([80, 10, 10]);
    await drag.to(40);
    expect(layout(page)).toEqual([50, 20, 30]);
    await drag.drop();
  });

  test('dragging well past the smallest size closes a collapsible panel, and back opens it', async () => {
    const page = await mount(group(['default-size="50" min-size="30" collapsible', '']));
    const [first] = panels(page);

    const drag = await grab(handles(page)[0]);
    await drag.to(-100);
    expect(layout(page)).toEqual([30, 70]);
    await drag.to(-150);
    expect(layout(page)).toEqual([0, 100]);
    expect(first.collapsed).toBe(true);
    await drag.to(-160);
    expect(layout(page)).toEqual([0, 100]);
    await drag.to(-100);
    expect(layout(page)).toEqual([30, 70]);
    await drag.drop();
  });

  test('a closed panel opens only once dragged past halfway', async () => {
    const page = await mount(group(['min-size="30" collapsible default-size="0"', '']));

    const drag = await grab(handles(page)[0]);
    await drag.to(40);
    expect(layout(page)).toEqual([0, 100]);
    await drag.to(80);
    expect(layout(page)).toEqual([30, 70]);
    await drag.drop();
  });

  test('by keyboard, Enter closes and opens a collapsible panel, and an arrow at the edge does too', async () => {
    const page = await mount(group(['default-size="40" min-size="30" collapsible', '']));
    const [bar] = handles(page);
    bar.focus();

    await press('{Enter}');
    expect(layout(page)).toEqual([0, 100]);
    expect(value(bar)[0]).toBe(0);
    await press('{Enter}');
    expect(layout(page)).toEqual([40, 60]);

    await press('{Home}');
    expect(layout(page)).toEqual([0, 100]);
    await press('{ArrowRight}');
    expect(layout(page)).toEqual([30, 70]);
    await press('{ArrowLeft}');
    expect(layout(page)).toEqual([0, 100]);
  });

  test('Enter does nothing between panels that do not collapse', async () => {
    const page = await mount(group(['', '']));
    const events = heard(page);
    handles(page)[0].focus();

    await press('{Enter}');

    expect(events).toEqual([]);
  });

  test('a double click goes back to the default sizes', async () => {
    const page = await mount(group(['default-size="30"', 'default-size="70"']));
    root(page).setLayout([60, 40]);
    const events = heard(page);

    await userEvent.dblClick(handles(page)[0]);
    await settle();

    expect(layout(page)).toEqual([30, 70]);
    expect(names(events)).toEqual(['resizable-value-change', 'resizable-change', 'resizable-commit']);
  });

  test('is easy to hit beside the line', async () => {
    const page = await mount(group(['', '']));
    const [bar] = handles(page);
    const box = bar.getBoundingClientRect();

    expect(box.width).toBe(1);
    expect(elementAt(box.x - 3, box.y + 20)).toBe(bar);
    expect(elementAt(box.right + 3, box.y + 20)).toBe(bar);
  });

  test('the grip is shown when asked for, and lies along the line', async () => {
    const page = await mount(`
      <div style="width: 200px; height: 100px"><shadcn-resizable-panel-group>
        ${panel()}${handle('with-handle')}${panel()}
      </shadcn-resizable-panel-group></div>
      <div style="width: 200px; height: 100px"><shadcn-resizable-panel-group orientation="vertical">
        ${panel()}${handle('with-handle')}${panel()}
      </shadcn-resizable-panel-group></div>`);
    const boxes = handles(page).map((each) => part(each, 'grip').getBoundingClientRect());

    expect(boxes.map((box) => [box.width, box.height])).toEqual([
      [4, 24],
      [24, 4],
    ]);
    // The grip is wider than the line, which stays as it was.
    const [upright, lying] = handles(page).map((each) => each.getBoundingClientRect());
    expect([upright.width, lying.height]).toEqual([1, 1]);
  });

  test.each([
    ['its own', 'disabled', ''],
    ['the group’s', '', 'disabled'],
  ])('disabled by %s attribute, it cannot be moved', async (_name, own, grouped) => {
    const page = await mount(`
      <div style="width: 201px; height: 100px"><shadcn-resizable-panel-group ${grouped}>
        ${panel()}${handle(own)}${panel()}
      </shadcn-resizable-panel-group></div><button>After</button>`);
    const [bar] = handles(page);
    const events = heard(page);

    expect(bar.getAttribute('aria-disabled')).toBe('true');
    expect(bar.tabIndex).toBe(-1);
    bar.focus();
    await press('{ArrowRight}');
    const drag = await grab(bar);
    await drag.to(30);
    await drag.drop();

    expect(layout(page)).toEqual([50, 50]);
    expect(events).toEqual([]);
  });

  test('has no axe violations in light or dark', async () => {
    const page = await mount(group(['default-size="30"', '', 'collapsible']));

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-resizable saved layout', () => {
  const name = 'test-layout';
  afterEach(() => localStorage.removeItem(`shadcn-resizable:${name}`));

  test('is restored the next time, when the page asks', async () => {
    const markup = group(['default-size="30"', ''], `auto-save-id="${name}"`);
    const first = await mount(markup);
    handles(first)[0].focus();
    await press('{Shift>}{ArrowRight}{/Shift}');
    expect(layout(first)).toEqual([40, 60]);
    first.remove();

    const second = await mount(markup);

    expect(layout(second)).toEqual([40, 60]);
    handles(second)[0].focus();
    await userEvent.dblClick(handles(second)[0]);
    await settle();
    expect(layout(second)).toEqual([30, 70]);
  });

  test('is not kept unless asked for', async () => {
    const before = localStorage.length;
    const page = await mount(group(['', '']));

    root(page).setLayout([20, 80]);

    expect(localStorage.length).toBe(before);
  });

  test.each(['nonsense', '[1]', '["a", "b"]', '[0, 0]'])('what cannot be used (%s) is ignored', async (stored) => {
    localStorage.setItem(`shadcn-resizable:${name}`, stored);

    const page = await mount(group(['default-size="30"', ''], `auto-save-id="${name}"`));

    expect(layout(page)).toEqual([30, 70]);
  });
});
