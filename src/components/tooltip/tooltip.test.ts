import { describe, expect, test, vi } from 'vitest';
import { accessibleNodes, get, mount, press, settle } from '../../../test/helpers.js';
import '../button/index.js';
import './index.js';
import type { Tooltip } from './index.js';

async function descriptionOfFocusedButton(trigger: string): Promise<string | undefined> {
  const page = await mount(`
    <shadcn-tooltip delay="0">
      <shadcn-tooltip-trigger>${trigger}</shadcn-tooltip-trigger>
      <shadcn-tooltip-content>Adds an item to the list</shadcn-tooltip-content>
    </shadcn-tooltip>
  `);

  await press('{Tab}');
  await vi.waitFor(() => expect(get<Tooltip>(page, 'shadcn-tooltip').open).toBe(true));
  await settle();

  return (await accessibleNodes(page)).find((node) => node.role === 'button')?.description;
}

describe('shadcn-tooltip', () => {
  test.fails('describes a native button that triggers it', async () => {
    expect(await descriptionOfFocusedButton('<button>Add</button>')).toBe('Adds an item to the list');
  });

  test.fails('describes a shadcn-button that triggers it', async () => {
    expect(await descriptionOfFocusedButton('<shadcn-button>Add</shadcn-button>')).toBe('Adds an item to the list');
  });
});
