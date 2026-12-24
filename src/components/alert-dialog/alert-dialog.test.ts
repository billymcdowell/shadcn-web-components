import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  accessibleNames,
  accessibleNodes,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  press,
  settle,
} from '../../../test/helpers.js';
import '../button/index.js';
import type { OpenChangeDetail } from '../dialog/index.js';
import './index.js';
import type { AlertDialog } from './index.js';

const markup = `
  <shadcn-alert-dialog>
    <shadcn-alert-dialog-trigger><shadcn-button>Delete</shadcn-button></shadcn-alert-dialog-trigger>
    <shadcn-alert-dialog-content>
      <shadcn-alert-dialog-title>Delete account?</shadcn-alert-dialog-title>
      <shadcn-alert-dialog-description>This cannot be undone.</shadcn-alert-dialog-description>
      <shadcn-alert-dialog-footer>
        <shadcn-alert-dialog-cancel><button>Cancel</button></shadcn-alert-dialog-cancel>
        <shadcn-alert-dialog-action><button>Continue</button></shadcn-alert-dialog-action>
      </shadcn-alert-dialog-footer>
    </shadcn-alert-dialog-content>
  </shadcn-alert-dialog>
`;

const root = (page: ParentNode) => get<AlertDialog>(page, 'shadcn-alert-dialog');
const content = (page: ParentNode) => get(page, 'shadcn-alert-dialog-content');
const trigger = (page: ParentNode) => get(page, 'shadcn-alert-dialog-trigger shadcn-button');
const native = (page: ParentNode) => get<HTMLDialogElement>(content(page).shadowRoot!, 'dialog');

async function opened() {
  const page = await mount(markup);
  await click(trigger(page));
  return page;
}

function reasons(page: ParentNode): OpenChangeDetail[] {
  const details: OpenChangeDetail[] = [];
  root(page).addEventListener('alert-dialog-open-change', (event) =>
    details.push((event as CustomEvent<OpenChangeDetail>).detail),
  );
  return details;
}

describe('shadcn-alert-dialog', () => {
  test('is an alert dialog named by its title and described by its description', async () => {
    const page = await opened();

    expect(await accessibleNames(page, 'alertdialog')).toEqual(['Delete account?']);
    const [dialog] = (await accessibleNodes(page)).filter((node) => node.role === 'alertdialog');
    expect(dialog.description).toBe('This cannot be undone.');
  });

  test('takes focus, and Escape closes it and returns focus to the trigger', async () => {
    const page = await mount(markup);
    const details = reasons(page);
    await click(trigger(page));
    expect(deepActiveElement()?.textContent).toBe('Cancel');

    await press('{Escape}');

    expect(details).toEqual([
      { open: true, reason: 'trigger-press' },
      { open: false, reason: 'escape-key' },
    ]);
    await vi.waitFor(() => expect(hasFocusWithin(trigger(page))).toBe(true));
    expect(native(page).open).toBe(false);
  });

  test('a press outside does not close it', async () => {
    const page = await opened();

    await userEvent.click(native(page), { position: { x: 5, y: 5 } });
    await settle();

    expect(root(page).open).toBe(true);
  });

  test('cancelling the event keeps it open', async () => {
    const page = await opened();
    root(page).addEventListener('alert-dialog-open-change', (event) => event.preventDefault());

    await click(get(page, 'shadcn-alert-dialog-action button'));
    await press('{Escape}');

    expect(root(page).open).toBe(true);
    expect(native(page).open).toBe(true);
  });

  test('a script closing it fires nothing', async () => {
    const page = await opened();
    const details = reasons(page);

    root(page).open = false;
    await settle();

    expect(details).toEqual([]);
  });
});
