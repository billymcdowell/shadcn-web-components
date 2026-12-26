import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  copyInto,
  deepActiveElement,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { CodeBlockContent, CodeBlockCopyButton, CodeBlockCopyDetail } from './index.js';

const block = (content: string, attributes = '') => `
  <div style="width: 320px">
    <shadcn-code-block ${attributes}>
      ${content}
    </shadcn-code-block>
  </div>`;
const code = (attributes = '', body = '') => `<shadcn-code-block-content ${attributes}>${body}</shadcn-code-block-content>`;
const header = (title = 'app/route.ts') => `
  <shadcn-code-block-header>
    <shadcn-code-block-title>${title}</shadcn-code-block-title>
    <shadcn-code-block-actions>
      <shadcn-code-block-copy-button></shadcn-code-block-copy-button>
    </shadcn-code-block-actions>
  </shadcn-code-block-header>`;
const source = 'const a = 1;\n\nif (a) {\n  run();\n}';

const box = (element: Element) => element.getBoundingClientRect();
const css = (element: Element, property: string, pseudo?: string) =>
  getComputedStyle(element, pseudo).getPropertyValue(property);
const content = (page: ParentNode) => get<CodeBlockContent>(page, 'shadcn-code-block-content');
const pre = (page: ParentNode) => part<HTMLPreElement>(content(page), 'content');
const codeOf = (page: ParentNode) => part(content(page), 'code');
const lines = (page: ParentNode) => [...content(page).shadowRoot!.querySelectorAll<HTMLElement>('[part~="line"]')];
const shown = (page: ParentNode) => codeOf(page).textContent;
const copyButton = (page: ParentNode) => get<CodeBlockCopyButton>(page, 'shadcn-code-block-copy-button');
const nativeButton = (page: ParentNode) => part(part(copyButton(page), 'copy-button'), 'button');

/** Selects all the code as a reader would by hand, copies it and returns what a paste gives. */
async function selectAndCopy(page: ParentNode): Promise<string> {
  const target = document.createElement('textarea');
  (page as HTMLElement).append(target);
  const rows = lines(page);
  const end = rows[rows.length - 1];
  // Not `addRange()`, which WebKit ignores for a range inside a shadow root.
  getSelection()!.setBaseAndExtent(rows[0], 0, end, end.childNodes.length);
  await copyInto(target);
  return target.value;
}

describe('where the code comes from', () => {
  // More than fit in the arguments of one call.
  test('takes any number of lines from the page', () => {
    const element = document.createElement('shadcn-code-block-content');
    element.textContent = `\n${'    line\n'.repeat(150_000)}`;
    expect(element.code.slice(0, 10)).toBe('line\nline\n');
  });

  test.each([
    ['the property', code()],
    ['the attribute', code('code="const a = 1;&#10;&#10;if (a) {&#10;  run();&#10;}"')],
    ['a script', code('', `<script type="text/plain">\n      const a = 1;\n\n      if (a) {\n        run();\n      }\n    </script>`)],
    ['a pre', code('', `<pre>${source}</pre>`)],
    ['text in the page', code('', `\n      const a = 1;\n\n      if (a) {\n        run();\n      }\n    `)],
    ['line elements', code('', source.split('\n').map((line) => `<shadcn-code-block-line>${line}</shadcn-code-block-line>`).join('\n  '))],
  ])('is %s', async (from, markup) => {
    const page = await mount(block(markup));
    if (from === 'the property') content(page).code = `${source}\n`;
    await settle();

    expect(shown(page)).toBe(source);
    expect(content(page).text).toBe(source);
    expect(lines(page)).toHaveLength(5);
    expect(box(pre(page)).height).toBeGreaterThan(100);
  });

  test('is shown as text, whatever is in it', async () => {
    const attack = '<img src="x" onerror="window.ran = true"><script>window.ran = true</script>';
    const page = await mount(block(code()));
    content(page).code = attack;
    content(page).language = 'html';
    await settle();

    expect(shown(page)).toBe(attack);
    expect(content(page).shadowRoot!.querySelector('img, script')).toBeNull();
    expect((window as { ran?: boolean }).ran).toBeUndefined();
  });

  test('follows the page as it changes', async () => {
    const page = await mount(block(code('', '<pre>one</pre>')));
    get(page, 'pre').append('\ntwo');
    await settle();
    expect(shown(page)).toBe('one\ntwo');

    content(page).code = 'from a script';
    await settle();
    expect(shown(page)).toBe('from a script');
    content(page).code = undefined;
    await settle();
    expect(shown(page)).toBe('one\ntwo');
  });

  test('appends without drawing the lines before again', async () => {
    const page = await mount(block(code()));
    content(page).code = 'one\ntw';
    await settle();
    const [first, second] = lines(page);
    const text = first.firstElementChild!.firstChild;

    content(page).code = 'one\ntwo\nthree';
    await settle();

    expect(lines(page)).toHaveLength(3);
    expect(lines(page)[0]).toBe(first);
    expect(lines(page)[1]).toBe(second);
    expect(first.firstElementChild!.firstChild).toBe(text);
    expect(second.textContent).toBe('two');

    content(page).code = 'one';
    await settle();
    expect(shown(page)).toBe('one');
  });
});

describe('line numbers and marked lines', () => {
  const numbers = (page: ParentNode) => lines(page).map((line) => line.dataset.line);
  const variants = (page: ParentNode) => lines(page).map((line) => line.dataset.variant);

  test('numbers the lines from the first one asked for, in a gutter wide enough', async () => {
    const page = await mount(block(code('line-numbers start-line="995"')));
    content(page).code = 'a\n'.repeat(10);
    await settle();

    expect(numbers(page)).toEqual(['995', '996', '997', '998', '999', '1000', '1001', '1002', '1003', '1004']);
    const line = lines(page)[0];
    expect(css(line, 'content', '::before')).toContain('995');
    const gutter = parseFloat(css(line, 'width', '::before'));
    const text = line.firstElementChild!;
    expect(box(text).left - box(line).left).toBeGreaterThanOrEqual(gutter + 20);
    expect(gutter).toBeGreaterThanOrEqual(24);

    content(page).startLine = 10_000_000;
    await settle();
    expect(parseFloat(css(line, 'width', '::before'))).toBeGreaterThan(gutter);
  });

  test('marks lines by number, counted as the gutter counts them', async () => {
    const page = await mount(
      block(code('line-numbers start-line="10" highlighted-lines="10-11" added-lines="13" removed-lines="14"')),
    );
    content(page).code = 'a\nb\nc\nd\ne';
    await settle();

    expect(variants(page)).toEqual(['highlighted', 'highlighted', 'default', 'added', 'removed']);
    const [highlighted, , plain, added, removed] = lines(page);
    expect(css(highlighted, 'background-color')).not.toBe(css(plain, 'background-color'));
    expect(css(added, 'content', '::after')).toBe('"+"');
    expect(css(removed, 'content', '::after')).toBe('"−"');
    expect(highlighted.matches('[part~="line-highlighted"]')).toBe(true);
    // The marked line reaches both sides of the block.
    expect(box(highlighted).width).toBeCloseTo(pre(page).clientWidth, 0);
  });

  test('takes the state and part names of line elements', async () => {
    const page = await mount(
      `<style>shadcn-code-block-content::part(hunk) { color: rgb(1, 2, 3) }</style>${block(
        code(
          '',
          `<shadcn-code-block-line part="hunk">@@ -1 +1 @@</shadcn-code-block-line>
           <shadcn-code-block-line variant="removed">old</shadcn-code-block-line>
           <shadcn-code-block-line variant="added">new</shadcn-code-block-line>`,
        ),
      )}`,
    );

    expect(variants(page)).toEqual(['default', 'removed', 'added']);
    expect(css(lines(page)[0], 'color')).toBe('rgb(1, 2, 3)');
    expect(shown(page)).toBe('@@ -1 +1 @@\nold\nnew');

    get(page, 'shadcn-code-block-line[variant="added"]').setAttribute('variant', 'highlighted');
    await settle();
    expect(variants(page)).toEqual(['default', 'removed', 'highlighted']);
  });

  test('keeps every line one line high, blank ones too', async () => {
    const page = await mount(block(code('line-numbers')));
    content(page).code = 'a\n\nb';
    await settle();
    const [first, blank, last] = lines(page);

    expect(box(blank).height).toBe(box(first).height);
    expect(box(blank).top).toBeCloseTo(box(first).bottom, 0);
    expect(box(last).top).toBeCloseTo(box(blank).bottom, 0);
    expect(box(codeOf(page)).height).toBeCloseTo(box(first).height * 3, 0);
  });

  test.each(['', 'line-numbers', 'line-numbers wrap added-lines="1"'])(
    'copies by hand as the code is, without numbers or markers (%s)',
    async (attributes) => {
      const page = await mount(block(code(attributes)));
      content(page).code = source;
      await settle();

      expect(await selectAndCopy(page)).toBe(source);
    },
  );
});

describe('scrolling', () => {
  const long = `const message = "${'very long '.repeat(20)}";`;

  test('scrolls a long line, or wraps it', async () => {
    const page = await mount(block(code()));
    content(page).code = long;
    await settle();
    const height = box(pre(page)).height;

    expect(pre(page).scrollWidth).toBeGreaterThan(pre(page).clientWidth);
    content(page).wrap = true;
    await settle();
    expect(pre(page).scrollWidth).toBeLessThanOrEqual(pre(page).clientWidth);
    expect(box(pre(page)).height).toBeGreaterThan(height * 2);
  });

  test('stops at the height set on the element and scrolls inside', async () => {
    const page = await mount(block(code('style="max-height: 6rem"')));
    content(page).code = 'line\n'.repeat(40);
    await settle();

    expect(box(pre(page)).height).toBeLessThanOrEqual(96);
    expect(pre(page).scrollHeight).toBeGreaterThan(pre(page).clientHeight);
  });

  test('is reached by Tab, scrolled by the arrows and rings the block', async () => {
    const page = await mount(block(code()));
    content(page).code = long;
    await settle();
    await press('{Tab}');

    expect(deepActiveElement()).toBe(pre(page));
    const frame = part(get(page, 'shadcn-code-block'), 'code-block');
    await expect.poll(() => css(frame, 'box-shadow')).not.toBe('none');
    await press('{ArrowRight}');
    await expect.poll(() => pre(page).scrollLeft).toBeGreaterThan(0);
  });

  test('rings itself outside a block', async () => {
    const page = await mount(code('code="ls"'));
    await press('{Tab}');

    expect(css(pre(page), 'outline-style')).toBe('solid');
  });

  test.each(['title', 'label', 'nothing'])('is a group named by %s', async (by) => {
    const page = await mount(
      block(`${by === 'title' ? header('lint.log') : ''}${code(by === 'label' ? 'aria-label="Build output"' : '')}`),
    );
    content(page).code = 'ok';
    await settle();

    const names = await accessibleNames(page, 'group');
    expect(names).toContain(by === 'title' ? 'lint.log' : by === 'label' ? 'Build output' : 'Code');
  });

  test('reads left to right on a right-to-left page, under a header that does not', async () => {
    const page = await mount(`<div dir="rtl">${block(`${header('مسوف')}${code('line-numbers code="a b"')}`)}</div>`);

    expect(css(pre(page), 'direction')).toBe('ltr');
    const line = lines(page)[0];
    expect(box(line.firstElementChild!).left - box(line).left).toBeLessThan(60);
    // The title starts on the right, the actions end on the left.
    expect(box(get(page, 'shadcn-code-block-title')).right).toBeGreaterThan(box(copyButton(page)).right);
  });
});

describe('the block', () => {
  test('has a tighter small size and a destructive look', async () => {
    const page = await mount(
      block(`${header()}${code('code="a"')}`) + block(`${header()}${code('code="a"')}`, 'size="sm" variant="destructive"'),
    );
    const [plain, small] = [...page.querySelectorAll('shadcn-code-block')].map((each) => part(each, 'code-block'));

    expect(css(plain, 'font-size')).toBe('14px');
    expect(css(small, 'font-size')).toBe('12px');
    expect(css(small, 'color')).not.toBe(css(plain, 'color'));
    const [first, second] = [...page.querySelectorAll<CodeBlockContent>('shadcn-code-block-content')];
    expect(box(part(second, 'content')).height).toBeLessThan(box(part(first, 'content')).height);
    expect(css(part(second, 'content'), 'font-size')).toBe('12px');
  });

  test('pads the code less under a header', async () => {
    const page = await mount(block(code('code="a"')) + block(`${header()}${code('code="a"')}`));
    const [alone, headed] = [...page.querySelectorAll<CodeBlockContent>('shadcn-code-block-content')];

    expect(css(part(alone, 'content'), 'padding-top')).toBe('12px');
    expect(css(part(headed, 'content'), 'padding-top')).toBe('8px');
  });

  test('cuts a long title off and keeps the buttons in view', async () => {
    const page = await mount(block(`${header('components/settings/notification-preferences-form.tsx')}${code('code="a"')}`));
    const title = part(get(page, 'shadcn-code-block-title'), 'title');

    expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    expect(box(copyButton(page)).right).toBeLessThanOrEqual(box(get(page, 'shadcn-code-block')).right);
  });

  test('floats actions with no header, and shows them on hover and focus', async () => {
    const page = await mount(
      block(`<shadcn-code-block-actions><shadcn-code-block-copy-button></shadcn-code-block-copy-button></shadcn-code-block-actions>
        ${code('code="a"')}`),
    );
    const actions = get(page, 'shadcn-code-block-actions');
    const frame = box(get(page, 'shadcn-code-block'));

    expect(css(actions, 'position')).toBe('absolute');
    expect(box(actions).right).toBeLessThanOrEqual(frame.right);
    expect(box(actions).top).toBeGreaterThanOrEqual(frame.top);
    expect(css(actions, 'opacity')).toBe('0');

    await movePointer(frame.left + 20, frame.top + frame.height / 2);
    await expect.poll(() => css(actions, 'opacity')).toBe('1');
    await movePointer(500, 500);
    await expect.poll(() => css(actions, 'opacity')).toBe('0');
    copyButton(page).focus();
    await expect.poll(() => css(actions, 'opacity')).toBe('1');
  });
});

describe('the copy button', () => {
  const page = () => mount(block(`${header()}${code('line-numbers code="a&#10;b&#10;"')}`));

  test('copies the code without numbers and says so', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const root = await page();
    expect(await accessibleNames(root, 'button')).toEqual(['Copy']);

    await click(nativeButton(root));

    expect(write).toHaveBeenCalledWith('a\nb');
    expect(await accessibleNames(root, 'button')).toEqual(['Copied']);
    const status = (await accessibleNodes(root)).filter((node) => node.role === 'status');
    expect(status).toHaveLength(1);
    expect(copyButton(root).shadowRoot!.querySelector('[role="status"]')!.textContent).toBe('Copied');
    await expect.poll(() => accessibleNames(root, 'button'), { timeout: 4000 }).toEqual(['Copy']);
    write.mockRestore();
  });

  test('copies its own value when it has one', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const root = await page();
    copyButton(root).value = 'something else';
    await settle();
    await click(nativeButton(root));

    expect(write).toHaveBeenCalledWith('something else');
    write.mockRestore();
  });

  test('says when copying fails', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    const root = await page();
    const failed = vi.fn();
    root.addEventListener('code-block-copy-error', failed);
    await click(nativeButton(root));

    expect(failed).toHaveBeenCalledTimes(1);
    expect(await accessibleNames(root, 'button')).toEqual(['Copy failed']);
    write.mockRestore();
  });

  test('can be refused', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const root = await page();
    root.addEventListener('code-block-copy', (event) => {
      expect((event as CustomEvent<CodeBlockCopyDetail>).detail.value).toBe('a\nb');
      event.preventDefault();
    });
    await click(nativeButton(root));

    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });

  test('takes a name of its own and can be disabled', async () => {
    const root = await mount('<shadcn-code-block-copy-button label="Copy command" value="ls"></shadcn-code-block-copy-button>');
    expect(await accessibleNames(root, 'button')).toEqual(['Copy command']);
    copyButton(root).disabled = true;
    await settle();
    expect((nativeButton(root) as HTMLButtonElement).disabled).toBe(true);
  });
});

test('has no accessibility violations', async () => {
  const page = await mount(
    block(`${header()}${code('line-numbers highlighted-lines="1" added-lines="3" removed-lines="4"')}
      <shadcn-code-block-footer><shadcn-button size="xs" variant="ghost">Show more</shadcn-button></shadcn-code-block-footer>`) +
      block(`<shadcn-code-block-actions><shadcn-code-block-copy-button></shadcn-code-block-copy-button></shadcn-code-block-actions>
        ${code('wrap code="Error: no"')}`, 'variant="destructive"'),
  );
  content(page).code = source;
  await settle();

  expect(await axeViolations(page)).toEqual([]);
});
