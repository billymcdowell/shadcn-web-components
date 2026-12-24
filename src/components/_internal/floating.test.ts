/** What later components use and no component does yet: points, arrows, logical sides, submenus. */
import { ContextConsumer, createContext, ContextProvider } from '@lit/context';
import { css, html, nothing, type PropertyValues } from 'lit';
import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { click, get, mount, part, press, settle } from '../../../test/helpers.js';
import { FloatingContent } from './floating-content.js';
import { floatingStyles, type Point } from './floating.js';
import { OverlayRoot } from './overlay-root.js';

const context = createContext<{ root: TestRoot; open: boolean }>('test-floating');

/** A menu in miniature: a root in a shadow tree, and content that takes no focus. */
class TestRoot extends OverlayRoot {
  protected readonly openChangeEvent = 'test-open-change';
  private readonly provider = new ContextProvider(this, { context });

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.provider.setValue({ root: this, open: this.open });
  }

  override render() {
    return html`<slot></slot>`;
  }
}

class TestTip extends FloatingContent {
  static override styles = [
    floatingStyles,
    css`
      .surface {
        width: 100px;
        height: 40px;
        background: var(--popover);
      }

      .arrow {
        width: 10px;
        height: 10px;
      }
    `,
  ];

  point?: Point;
  private readonly context = new ContextConsumer(this, { context, subscribe: true });

  protected get root() {
    return this.context.value?.root;
  }

  /** A point, else the element before this one, else what the base picks. */
  protected override get anchor() {
    return this.point ?? this.previousElementSibling ?? super.anchor;
  }

  protected override renderSurface() {
    return html`<slot></slot>${this.hasAttribute('arrow') ? html`<div class="arrow"></div>` : nothing}`;
  }
}

/** A submenu whose root and content sit inside another shadow root. */
class TestNested extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <test-root><test-tip side="right"><button>Deeper</button></test-tip></test-root>`;
  }
}

customElements.define('test-root', TestRoot);
customElements.define('test-tip', TestTip);
customElements.define('test-nested', TestNested);

const surface = (element: Element) => part(element, 'content');
const box = (element: Element) => element.getBoundingClientRect();

async function arrived(element: Element): Promise<DOMRect> {
  const floating = surface(element);
  await vi.waitFor(() => {
    expect(floating.hasAttribute('data-positioned')).toBe(true);
    expect(floating.getAnimations()).toHaveLength(0);
  });
  return box(floating);
}

const anchored = (attributes: string, direction = 'ltr') => `
  <div dir="${direction}" style="padding: 100px 150px; width: max-content">
    <test-root open><button id="anchor" style="width: 60px">Anchor</button><test-tip ${attributes}>Tip</test-tip></test-root>
  </div>
`;

const tip = (page: ParentNode) => get<TestTip>(page, 'test-tip');

const withoutAnchor = `
  <div style="padding: 100px 150px 0; width: max-content">
    <test-root open><test-tip side="bottom" side-offset="0">Tip</test-tip></test-root>
  </div>
`;

describe('floating base', () => {
  test.each([
    ['ltr', 'inline-start', 'left'],
    ['ltr', 'inline-end', 'right'],
    ['rtl', 'inline-start', 'right'],
    ['rtl', 'inline-end', 'left'],
  ])('in %s, side="%s" is the %s side and is reported as asked', async (direction, side, physical) => {
    const page = await mount(anchored(`side="${side}"`, direction));

    const floating = await arrived(tip(page));

    const anchor = box(get(page, '#anchor'));
    if (physical === 'left') expect(floating.right).toBeLessThanOrEqual(anchor.left);
    else expect(floating.left).toBeGreaterThanOrEqual(anchor.right);
    expect(surface(tip(page)).dataset.side).toBe(side);
    expect(tip(page).dataset.side).toBe(side);
  });

  test('without a trigger element it is placed against what surrounds the root', async () => {
    const page = await mount(withoutAnchor);

    const floating = await arrived(tip(page));

    expect(floating.top).toBeCloseTo(box(get(page, 'div')).bottom, 0);
  });

  test('anchors to a point', async () => {
    const page = await mount('<test-root><test-tip align="start" side-offset="0">Menu</test-tip></test-root>');
    tip(page).point = { x: 120, y: 90 };

    get<TestRoot>(page, 'test-root').open = true;
    await settle();
    const floating = await arrived(tip(page));

    expect([floating.left, floating.top]).toEqual([120, 90]);
  });

  test('takes no focus unless it asks to', async () => {
    const page = await mount('<button>Before</button><test-root><test-tip>Tip</test-tip></test-root>');
    get(page, 'button').focus();

    get<TestRoot>(page, 'test-root').open = true;
    await arrived(tip(page));

    expect(document.activeElement).toBe(get(page, 'button'));
  });

  test.each([
    ['top', 'bottom'],
    ['bottom', 'top'],
  ])('with side="%s", the arrow sits on the %s edge and points at the anchor', async (side, edge) => {
    const page = await mount(anchored(`side="${side}" side-offset="8" arrow`));

    const floating = await arrived(tip(page));

    const arrow = box(get(tip(page).shadowRoot!, '.arrow'));
    const anchor = box(get(page, '#anchor'));
    const middle = edge === 'bottom' ? floating.bottom : floating.top;
    expect(arrow.y + arrow.height / 2).toBeCloseTo(middle, 0);
    expect(arrow.x + arrow.width / 2).toBeCloseTo(anchor.x + anchor.width / 2, 0);
  });

  const submenus = `
    <button id="outside" style="position: fixed; bottom: 0">Outside</button>
    <div style="padding: 100px">
      <test-root id="menu" open>
        <test-tip id="first"><button id="item">Item</button><test-nested></test-nested></test-tip>
      </test-root>
    </div>
  `;

  async function opened() {
    const page = await mount(submenus);
    const menu = get<TestRoot>(page, '#menu');
    const shadow = get(page, 'test-nested').shadowRoot!;
    const submenu = get<TestRoot>(shadow, 'test-root');
    await arrived(tip(page));
    submenu.open = true;
    await settle();
    const deeper = get(shadow, 'button');
    await arrived(get(shadow, 'test-tip'));
    return { page, menu, submenu, deeper };
  }

  test('a layer opened inside another, through a shadow root, is its child: presses in it keep both', async () => {
    const { menu, submenu, deeper } = await opened();

    await click(deeper);

    expect([menu.open, submenu.open]).toEqual([true, true]);
  });

  test('a press in the parent closes the child only, and Escape closes one at a time', async () => {
    const { page, menu, submenu } = await opened();

    await userEvent.click(get(page, '#item'));
    await settle();
    expect([menu.open, submenu.open]).toEqual([true, false]);

    submenu.open = true;
    await settle();
    await press('{Escape}');
    expect([menu.open, submenu.open]).toEqual([true, false]);
    await press('{Escape}');
    expect(menu.open).toBe(false);
  });

  test('a press outside closes parent and child, the child first', async () => {
    const { page, menu, submenu } = await opened();
    const order: string[] = [];
    page.addEventListener('test-open-change', () => order.push('menu'));
    submenu.addEventListener('test-open-change', () => order.push('submenu'));

    await click(get(page, '#outside'));

    expect([menu.open, submenu.open]).toEqual([false, false]);
    expect(order[0]).toBe('submenu');
  });

  test('closing the parent closes the child', async () => {
    const { menu, submenu } = await opened();

    menu.open = false;
    await settle();

    expect(submenu.open).toBe(false);
  });
});
