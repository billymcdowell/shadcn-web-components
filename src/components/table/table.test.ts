import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  deepActiveElement,
  get,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { TableRow } from './table.js';

const row = (cells: string[], tag = 'cell', attributes = '') =>
  `<shadcn-table-row ${attributes}>${cells.map((cell) => `<shadcn-table-${tag}>${cell}</shadcn-table-${tag}>`).join('')}</shadcn-table-row>`;
const invoices = (attributes = '', caption = '<shadcn-table-caption>Recent invoices</shadcn-table-caption>') => `
  <shadcn-table ${attributes}>
    ${caption}
    <shadcn-table-header>${row(['Invoice', 'Status', 'Method', 'Amount'], 'head')}</shadcn-table-header>
    <shadcn-table-body>
      ${row(['INV001', 'Paid', 'Card', '$250.00'])}
      ${row(['INV002', 'Pending', 'Transfer', '$150.00'])}
    </shadcn-table-body>
  </shadcn-table>`;
const table = (page: Element) => get(page, 'shadcn-table');
const rect = (element: Element) => element.getBoundingClientRect();
const all = (page: Element, selector: string) => [...page.querySelectorAll<HTMLElement>(selector)];
const nodes = async (page: Element, role: string) => (await accessibleNodes(page)).filter((node) => node.role === role);
const container = (page: Element) => part(table(page), 'container');
const background = (element: Element) => {
  for (const animation of element.getAnimations()) animation.finish();
  return getComputedStyle(element).backgroundColor;
};
const clear = 'rgba(0, 0, 0, 0)';

describe('shadcn-table', () => {
  test('is a table with rows, column headers and cells, named by its caption', async () => {
    const page = await mount(invoices());

    expect(await accessibleNames(page, 'table')).toEqual(['Recent invoices']);
    expect(await nodes(page, 'row')).toHaveLength(3);
    expect(await nodes(page, 'columnheader')).toHaveLength(4);
    expect(await nodes(page, 'cell')).toHaveLength(8);
  });

  test('takes another name from aria-label', async () => {
    const page = await mount(invoices('aria-label="Invoices 2026"'));

    expect(await accessibleNames(page, 'table')).toEqual(['Invoices 2026']);
  });

  test('a head with scope="row" is a row header', async () => {
    const page = await mount(
      '<shadcn-table><shadcn-table-body><shadcn-table-row><shadcn-table-head scope="row">Ada</shadcn-table-head><shadcn-table-cell>1</shadcn-table-cell></shadcn-table-row></shadcn-table-body></shadcn-table>',
    );

    expect(await accessibleNames(page, 'rowheader')).toEqual(['Ada']);
  });

  test('has the sizes and caption of the current look, under a page reset', async () => {
    const page = await mount(`<div style="width: 500px">${invoices()}</div>`);
    const [head] = all(page, 'shadcn-table-head');
    const [cell] = all(page, 'shadcn-table-cell');
    const caption = get(page, 'shadcn-table-caption');
    const rows = all(page, 'shadcn-table-row');

    expect(rect(head).height).toBeCloseTo(40, 0);
    expect(getComputedStyle(part(head, 'head')).paddingInlineStart).toBe('8px');
    expect(getComputedStyle(part(cell, 'cell')).paddingTop).toBe('8px');
    expect(rect(cell).height).toBeCloseTo(37, 0);
    expect(rect(caption).top).toBeGreaterThanOrEqual(rect(rows[rows.length - 1]).bottom);
    expect(getComputedStyle(caption).textAlign).toBe('center');
    expect(getComputedStyle(head).color).toBe(getComputedStyle(cell).color);
  });

  test('the last body row has no line under it, and the footer is a shaded band', async () => {
    const page = await mount(
      invoices().replace('</shadcn-table>', `<shadcn-table-footer>${row(['Total', '', '', '$400.00'])}</shadcn-table-footer></shadcn-table>`),
    );
    const widths = all(page, 'shadcn-table-row').map((each) => getComputedStyle(each).borderBottomWidth);
    const footer = get(page, 'shadcn-table-footer');

    expect(widths).toEqual(['1px', '1px', '0px', '0px']);
    expect(getComputedStyle(footer).borderTopWidth).toBe('1px');
    expect(background(footer)).not.toBe(clear);
  });

  test('a hovered and a selected row are shaded', async () => {
    const page = await mount(invoices());
    const [, first, second] = all(page, 'shadcn-table-row') as TableRow[];
    expect(background(first)).toBe(clear);

    const at = rect(first);
    await movePointer(at.x + 10, at.y + 10);
    await settle();
    expect(background(first)).not.toBe(clear);

    second.selected = true;
    await settle();
    expect(background(second)).not.toBe(clear);
    expect(second.dataset.state).toBe('selected');
    expect(second.getAttribute('aria-selected')).toBe('true');

    second.selected = false;
    await settle();
    expect(background(second)).toBe(clear);
    expect(second.hasAttribute('data-state')).toBe(false);
  });

  test('shades a row the page marks with data-state="selected"', async () => {
    const page = await mount(invoices().replace('<shadcn-table-row >', '<shadcn-table-row data-state="selected">'));

    expect(background(get(page, '[data-state="selected"]'))).not.toBe(clear);
  });

  test.each(['ltr', 'rtl'])('%s: a cell with colspan spans that many columns', async (dir) => {
    const footer = `<shadcn-table-footer><shadcn-table-row><shadcn-table-cell colspan="3">Total</shadcn-table-cell><shadcn-table-cell>$400.00</shadcn-table-cell></shadcn-table-row></shadcn-table-footer>`;
    const page = await mount(`<div dir="${dir}" style="width: 500px">${invoices().replace('</shadcn-table>', `${footer}</shadcn-table>`)}</div>`);
    const heads = all(page, 'shadcn-table-head').map(rect);
    const [total, sum] = all(page, 'shadcn-table-footer shadcn-table-cell');

    expect(rect(total).width).toBeCloseTo(heads[0].width + heads[1].width + heads[2].width, 0);
    expect(rect(sum).left).toBeCloseTo(heads[3].left, 0);
    expect(rect(sum).width).toBeCloseTo(heads[3].width, 0);
    expect(total.getAttribute('aria-colspan')).toBe('3');
    for (const cells of all(page, 'shadcn-table-body shadcn-table-row')) {
      expect([...cells.children].map((cell) => Math.round(rect(cell).left))).toEqual(heads.map((head) => Math.round(head.left)));
    }
    expect(rect(get(page, 'shadcn-table-caption')).top).toBeGreaterThanOrEqual(rect(total).bottom);
    expect(await nodes(page, 'row')).toHaveLength(4);
  });

  test('lays out a spanning cell that arrives later', async () => {
    const page = await mount(`<div style="width: 500px">${invoices()}</div>`);

    get(page, 'shadcn-table-body').insertAdjacentHTML(
      'beforeend',
      '<shadcn-table-row><shadcn-table-cell colspan="4">No more</shadcn-table-cell></shadcn-table-row>',
    );
    await settle();

    const cell = get(page, 'shadcn-table-cell[colspan]');
    expect(rect(cell).width).toBeCloseTo(500, 0);
  });

  test('a checkbox cell has no space after the checkbox', async () => {
    const page = await mount(
      '<shadcn-table><shadcn-table-body><shadcn-table-row><shadcn-table-cell><input type="checkbox" aria-label="Pick"></shadcn-table-cell></shadcn-table-row></shadcn-table-body></shadcn-table>',
    );

    expect(getComputedStyle(part(get(page, 'shadcn-table-cell'), 'cell')).paddingInlineEnd).toBe('0px');
  });

  test('right to left, aligns column headings to the right', async () => {
    const page = await mount(`
      <div dir="rtl" style="width: 400px">
        <shadcn-table>
          <shadcn-table-header>
            <shadcn-table-row><shadcn-table-head>Name</shadcn-table-head></shadcn-table-row>
          </shadcn-table-header>
        </shadcn-table>
      </div>
    `);
    const head = get(page, 'shadcn-table-head');
    const text = document.createRange();
    text.selectNodeContents(head);

    const cell = head.getBoundingClientRect();
    const label = text.getBoundingClientRect();

    expect(cell.right - label.right).toBeLessThan(label.left - cell.left);
  });

  test('one that fits is not a tab stop or a region', async () => {
    const page = await mount(`<div style="width: 600px">${invoices()}</div>`);

    await press('{Tab}');

    expect(deepActiveElement()).toBe(document.body);
    expect(await nodes(page, 'region')).toEqual([]);
    expect(container(page).hasAttribute('aria-label')).toBe(false);
  });

  test.each([
    ['its caption', '', 'Recent invoices'],
    ['aria-label', 'aria-label="Invoices"', 'Invoices'],
  ])('one that is too wide scrolls by keyboard, as a region named by %s', async (_, attributes, name) => {
    const page = await mount(`<div style="width: 180px">${invoices(attributes)}</div>`);
    await vi.waitFor(() => expect(container(page).tabIndex).toBe(0));
    await settle();

    expect(await accessibleNames(page, 'region')).toEqual([name]);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(container(page));
    expect(getComputedStyle(container(page)).outlineStyle).toBe('solid');

    await press('{ArrowRight}');
    await vi.waitFor(() => expect(container(page).scrollLeft).toBeGreaterThan(0));
  });

  test('a region without a caption has a name that can be changed', async () => {
    const page = await mount(`<div style="width: 180px">${invoices('', '')}${invoices('scroll-label="Figures"', '')}</div>`);
    await settle();
    await settle();

    expect(await accessibleNames(page, 'region')).toEqual(['Table', 'Figures']);
  });

  test('becomes and stops being a region as its content changes', async () => {
    const page = await mount(`<div style="width: 600px">${invoices()}</div>`);
    const [cell] = all(page, 'shadcn-table-cell');

    cell.textContent = 'x'.repeat(200);
    await vi.waitFor(() => expect(container(page).tabIndex).toBe(0));

    cell.textContent = 'INV001';
    await vi.waitFor(() => expect(container(page).hasAttribute('tabindex')).toBe(false));
    expect(container(page).hasAttribute('role')).toBe(false);
  });

  test('passes axe in light and dark, with a selected row and a footer', async () => {
    const page = await mount(
      invoices()
        .replace('<shadcn-table-row >', '<shadcn-table-row data-state="selected">')
        .replace('</shadcn-table>', `<shadcn-table-footer>${row(['Total', '', '', '$400.00'])}</shadcn-table-footer></shadcn-table>`),
    );

    expect(await axeViolations(page)).toEqual([]);
  });

  test('one that is too wide does not widen the grid it is in', async () => {
    const page = await mount(`<div style="display: grid; width: 180px">${invoices()}</div>`);

    expect(rect(table(page)).width).toBe(180);
  });

  test('passes axe in light and dark while it scrolls', async () => {
    const page = await mount(`<div style="width: 180px">${invoices()}</div>`);
    await vi.waitFor(() => expect(container(page).tabIndex).toBe(0));

    expect(await axeViolations(page)).toEqual([]);
  });
});
