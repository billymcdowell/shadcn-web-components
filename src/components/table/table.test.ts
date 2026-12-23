import { describe, expect, test } from 'vitest';
import { get, mount } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-table', () => {
  test.fails('right to left, aligns column headings to the right', async () => {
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
});
