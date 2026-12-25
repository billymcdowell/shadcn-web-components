import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  press,
  settle,
} from '../../../test/helpers.js';
import '../../components/button/button.js';
import './index.js';
import type {
  AiFileTree,
  AiFileTreeOpenChangeDetail,
  AiFileTreeSelectedChangeDetail,
  AiFileTreeNode,
} from './index.js';

const file = (path: string): AiFileTreeNode => ({ type: 'file', name: path.split('/').pop()!, path });
const folder = (path: string, children: AiFileTreeNode[], open?: boolean): AiFileTreeNode => ({
  type: 'folder',
  name: path.split('/').pop()!,
  path,
  children,
  open,
});

const files = (): AiFileTreeNode[] => [
  folder('app', [file('app/layout.tsx'), file('app/page.tsx')]),
  folder('components', [folder('components/ui', [file('components/ui/button.tsx')]), file('components/login-form.tsx')]),
  file('package.json'),
];

async function render(value: AiFileTreeNode[] = files(), attributes = '', wrapper = '') {
  const page = await mount(
    `<div style="width: 320px" ${wrapper}><shadcn-ai-file-tree ${attributes}></shadcn-ai-file-tree></div>`,
  );
  const element = get<AiFileTree>(page, 'shadcn-ai-file-tree');
  element.files = value;
  await settle();
  return { page, element };
}

const rows = (element: AiFileTree) => [...element.shadowRoot!.querySelectorAll<HTMLElement>('[role="treeitem"]')];
const shown = (element: AiFileTree) =>
  rows(element)
    .filter((row) => !row.hasAttribute('hidden'))
    .map((row) => row.dataset.path);
const row = (element: AiFileTree, path: string) => get(element.shadowRoot!, `[data-path="${path}"]`);
const focused = () => (deepActiveElement() as HTMLElement).dataset.path;
const events = (page: Element) => {
  const heard: (AiFileTreeOpenChangeDetail | AiFileTreeSelectedChangeDetail)[] = [];
  for (const name of ['ai-file-tree-open-change', 'ai-file-tree-selected-change']) {
    page.addEventListener(name, (event) => heard.push((event as CustomEvent<AiFileTreeOpenChangeDetail>).detail));
  }
  return heard;
};

describe('shadcn-ai-file-tree', () => {
  test('is a named tree of rows with their place in it', async () => {
    const { page, element } = await render(files(), 'selected="components/ui/button.tsx"');

    expect(await accessibleNames(page, 'tree')).toEqual(['Files']);
    expect(await accessibleNames(page, 'treeitem')).toEqual([
      'app',
      'layout.tsx',
      'page.tsx',
      'components',
      'ui',
      'button.tsx',
      'login-form.tsx',
      'package.json',
    ]);
    const button = row(element, 'components/ui/button.tsx');
    expect(button.getAttribute('aria-level')).toBe('3');
    expect(button.getAttribute('aria-posinset')).toBe('1');
    expect(button.getAttribute('aria-setsize')).toBe('1');
    expect(button.getAttribute('aria-selected')).toBe('true');
    expect(row(element, 'app').getAttribute('aria-expanded')).toBe('true');
    expect(row(element, 'app').hasAttribute('aria-selected')).toBe(false);
    expect(rows(element).filter((each) => each.tabIndex === 0).map((each) => each.dataset.path)).toEqual([
      'components/ui/button.tsx',
    ]);
  });

  test('looks like a small ghost button, indented by level', async () => {
    const { page, element } = await render(files(), 'selected="package.json"');
    const reference = document.createElement('shadcn-button');
    reference.setAttribute('variant', 'ghost');
    reference.setAttribute('size', 'sm');
    reference.textContent = 'app';
    page.append(reference);
    await settle();
    const button = reference.shadowRoot!.querySelector('button')!;
    const style = (node: Element) => {
      const { height, fontSize, borderTopLeftRadius, paddingLeft, columnGap } = getComputedStyle(node);
      return { height, fontSize, borderTopLeftRadius, paddingLeft, columnGap };
    };

    expect(style(row(element, 'app'))).toEqual(style(button));
    expect(getComputedStyle(row(element, 'app')).fontWeight).toBe('400');
    const left = (path: string) => row(element, path).getBoundingClientRect().left;
    expect(left('app/page.tsx') - left('app')).toBe(16);
    expect(left('components/ui/button.tsx') - left('app')).toBe(32);
    expect(row(element, 'app').getBoundingClientRect().width).toBe(320);
    // The open folder is not filled; the selected file is.
    expect(getComputedStyle(row(element, 'app')).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(row(element, 'package.json')).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('has one Tab stop', async () => {
    const { page, element } = await render();
    page.insertAdjacentHTML('beforeend', '<button>after</button>');

    await press('{Tab}');
    expect(focused()).toBe('app');
    await press('{ArrowDown}');
    await press('{Tab}');
    expect(deepActiveElement()!.textContent).toBe('after');
    await userEvent.tab({ shift: true });
    expect(focused()).toBe('app/layout.tsx');
    expect(element.shadowRoot!.activeElement).toBe(row(element, 'app/layout.tsx'));
  });

  test('moves with the arrows, Home and End, and opens and closes folders', async () => {
    const { element } = await render();
    element.focus();

    await press('{ArrowDown}');
    await press('{ArrowDown}');
    expect(focused()).toBe('app/page.tsx');
    await press('{ArrowUp}');
    expect(focused()).toBe('app/layout.tsx');
    await press('{ArrowLeft}');
    expect(focused()).toBe('app');
    await press('{ArrowLeft}');
    expect(shown(element)).not.toContain('app/layout.tsx');
    await press('{ArrowDown}');
    expect(focused()).toBe('components');
    await press('{ArrowUp}');
    await press('{ArrowRight}');
    expect(shown(element)).toContain('app/layout.tsx');
    expect(focused()).toBe('app');
    await press('{ArrowRight}');
    expect(focused()).toBe('app/layout.tsx');
    await press('{ArrowRight}');
    expect(focused()).toBe('app/layout.tsx');
    await press('{End}');
    expect(focused()).toBe('package.json');
    await press('{ArrowDown}');
    expect(focused()).toBe('package.json');
    await press('{Home}');
    expect(focused()).toBe('app');
    await press('{ArrowUp}');
    expect(focused()).toBe('app');
  });

  test('swaps Left and Right right to left, and keeps names left to right', async () => {
    const { element } = await render(files(), '', 'dir="rtl"');
    element.focus();

    await press('{ArrowRight}');
    expect(shown(element)).not.toContain('app/layout.tsx');
    await press('{ArrowLeft}');
    await press('{ArrowLeft}');
    expect(focused()).toBe('app/layout.tsx');

    const right = (path: string) => row(element, path).getBoundingClientRect().right;
    expect(right('app') - right('app/layout.tsx')).toBe(16);
    expect(getComputedStyle(row(element, 'app').querySelector('bdi')!).direction).toBe('ltr');
    await vi.waitFor(() =>
      expect(getComputedStyle(row(element, 'app').querySelector('.chevron')!).rotate).toBe('-90deg'),
    );
  });

  test('goes to a name as it is typed, and * opens the sibling folders', async () => {
    const { element } = await render([
      folder('src', [file('src/a.ts')], false),
      folder('test', [file('test/b.ts')], false),
      file('package.json'),
      file('pnpm-lock.yaml'),
    ]);
    element.focus();

    // In one command, so that no load on the machine puts a pause between them.
    await userEvent.keyboard('pn');
    expect(focused()).toBe('pnpm-lock.yaml');
    await press('{Home}');
    await new Promise((resolve) => setTimeout(resolve, 800));
    await press('t');
    expect(focused()).toBe('test');
    await userEvent.keyboard('*');
    await settle();
    expect(shown(element)).toEqual(['src', 'src/a.ts', 'test', 'test/b.ts', 'package.json', 'pnpm-lock.yaml']);
  });

  test('selects with a click, Enter and Space, once, and can be refused', async () => {
    const { page, element } = await render();
    const heard = events(page);

    await click(row(element, 'app/page.tsx'));
    expect(element.selected).toBe('app/page.tsx');
    expect(focused()).toBe('app/page.tsx');
    await click(row(element, 'app/page.tsx'));
    await press('{ArrowUp}');
    await press('{Enter}');
    await press('{ArrowDown}');
    await press(' ');
    expect(heard).toEqual([{ path: 'app/page.tsx' }, { path: 'app/layout.tsx' }, { path: 'app/page.tsx' }]);

    element.selected = 'package.json';
    element.setOpen('app', false);
    await settle();
    expect(heard).toHaveLength(3);

    page.addEventListener('ai-file-tree-selected-change', (event) => event.preventDefault());
    await click(row(element, 'components/login-form.tsx'));
    expect(element.selected).toBe('package.json');
  });

  test('toggles a folder with a click or a key, says so, and can be refused', async () => {
    const { page, element } = await render();
    const heard = events(page);

    await click(row(element, 'components'));
    expect(element.isOpen('components')).toBe(false);
    expect(shown(element)).toEqual(['app', 'app/layout.tsx', 'app/page.tsx', 'components', 'package.json']);
    await press('{Enter}');
    expect(element.isOpen('components')).toBe(true);
    expect(heard).toEqual([
      { path: 'components', open: false, reason: 'trigger-press' },
      { path: 'components', open: true, reason: 'trigger-press' },
    ]);
    expect(element.selected).toBe('');

    page.addEventListener('ai-file-tree-open-change', (event) => event.preventDefault());
    await click(row(element, 'components'));
    expect(element.isOpen('components')).toBe(true);
  });

  test('keeps what the reader did when files arrive one by one', async () => {
    const { element } = await render([folder('src', [file('src/0.ts')]), folder('docs', [file('docs/a.md')])]);
    await click(row(element, 'docs'));
    await click(row(element, 'src/0.ts'));
    const first = row(element, 'src/0.ts');

    for (let count = 2; count <= 300; count += 1) {
      element.files = [
        folder('src', Array.from({ length: count }, (_, index) => file(`src/${index}.ts`))),
        folder('docs', [file('docs/a.md')]),
      ];
      await element.updateComplete;
    }

    expect(element.isOpen('docs')).toBe(false);
    expect(element.selected).toBe('src/0.ts');
    expect(row(element, 'src/0.ts')).toBe(first);
    expect(focused()).toBe('src/0.ts');
    expect(shown(element)).toHaveLength(303 - 1);
    expect(row(element, 'src/299.ts').getAttribute('aria-setsize')).toBe('300');
  });

  test('keeps focus when rows move, close or go', async () => {
    const { element } = await render();
    element.focus();
    await press('{End}');

    element.files = [file('package.json'), ...files().slice(0, 2)];
    await settle();
    expect(focused()).toBe('package.json');

    await click(row(element, 'components/ui/button.tsx'));
    element.setOpen('components', false);
    await settle();
    expect(focused()).toBe('components');

    element.files = [file('package.json'), folder('app', [])];
    await settle();
    expect(focused()).toBe('app');

    element.files = [];
    await settle();
    expect(rows(element)).toHaveLength(0);
  });

  test('does not take focus it does not have', async () => {
    const { page, element } = await render();
    page.insertAdjacentHTML('afterbegin', '<button>before</button>');
    get(page, 'button').focus();

    element.files = [...files()].reverse();
    element.setOpen('app', false);
    await settle();

    expect(deepActiveElement()!.textContent).toBe('before');
  });

  test('leaves out a second row with the same path', async () => {
    const { element } = await render([file('a'), file('a'), file('b')]);

    expect(shown(element)).toEqual(['a', 'b']);
    expect(row(element, 'b').getAttribute('aria-setsize')).toBe('2');
  });

  test('keeps untrusted names as text', async () => {
    const { element } = await render([
      { type: 'file', name: '<img src=x onerror=alert(1)>', path: '"]<script>' },
    ]);

    expect(element.shadowRoot!.querySelector('img, script')).toBeNull();
    element.focus();
    await press('{Home}');
    expect(focused()).toBe('"]<script>');
  });

  test.skipIf(!('onbeforematch' in HTMLElement.prototype))(
    'opens the folders that find in page matches in',
    async () => {
      const { page, element } = await render([folder('a', [folder('a/b', [file('a/b/c')], false)], false)]);
      const heard = events(page);
      const target = row(element, 'a/b/c');
      expect(target.getAttribute('hidden')).toBe('until-found');
      expect(target.getBoundingClientRect().height).toBe(0);

      target.removeAttribute('hidden');
      target.dispatchEvent(new Event('beforematch', { bubbles: true }));
      await settle();

      expect(shown(element)).toEqual(['a', 'a/b', 'a/b/c']);
      expect(heard.map((change) => change.path)).toEqual(['a', 'a/b']);
    },
  );

  test('takes a name from the page', async () => {
    const { page } = await render(files(), 'label="Geänderte Dateien"');
    expect(await accessibleNames(page, 'tree')).toEqual(['Geänderte Dateien']);

    const { page: other } = await render(files(), 'aria-label="Diff"');
    expect(await accessibleNames(other, 'tree')).toEqual(['Diff']);
  });

  test('has nothing for axe to report', async () => {
    const { page, element } = await render(files(), 'selected="package.json"');
    element.setOpen('app', false);
    await settle();
    expect(await axeViolations(page)).toEqual([]);

    element.files = [];
    await settle();
    expect(await axeViolations(page)).toEqual([]);
  });

  test('shows 1,000 files without a delay to speak of', async () => {
    const many = Array.from({ length: 50 }, (_, f) =>
      folder(
        `dir-${f}`,
        Array.from({ length: 20 }, (_, index) => file(`dir-${f}/file-${index}.ts`)),
      ),
    );
    const { element } = await render([]);
    const timed = async (work: () => void) => {
      const start = performance.now();
      work();
      await element.updateComplete;
      // Forces style and layout, which the next frame would do.
      void element.offsetHeight;
      return Math.round(performance.now() - start);
    };

    const show = await timed(() => (element.files = many));
    element.focus();
    const key = await timed(() => element.shadowRoot!.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    ));
    const close = await timed(() => element.setOpen('dir-0', false));
    const update = await timed(() => (element.files = [...many, file('new.ts')]));

    expect(rows(element)).toHaveLength(1051);
    await vi.waitFor(() => expect(focused()).toBe('dir-49/file-19.ts'));
    // Generous: a loaded CI machine is several times slower than a laptop.
    expect(Math.max(show, key, close, update)).toBeLessThan(2000);
  });
});
