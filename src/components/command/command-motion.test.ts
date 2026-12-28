/**
 * Its own file: WebKit does not apply a preference changed after a stylesheet
 * is in use, so it has to be set before the first dialog renders.
 */
import { beforeEach, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, press, settle } from '../../../test/helpers.js';
import './index.js';
import type { CommandDialog } from './index.js';

beforeEach(() => commands.emulateMedia({ reducedMotion: 'reduce' }));

test('the dialog opens and closes with no animation under reduced motion', async () => {
  const page = await mount(`
    <shadcn-command-dialog>
      <shadcn-command>
        <shadcn-command-input></shadcn-command-input>
        <shadcn-command-list><shadcn-command-item>New file</shadcn-command-item></shadcn-command-list>
      </shadcn-command>
    </shadcn-command-dialog>
  `);
  const host = get<CommandDialog>(page, 'shadcn-command-dialog');
  const content = () => host.shadowRoot!.querySelector('shadcn-dialog-content')!.shadowRoot!;

  host.open = true;
  await settle();
  expect(content().querySelector('.panel')!.getAnimations()).toHaveLength(0);
  expect(content().querySelector('dialog')!.open).toBe(true);

  await press('{Escape}');

  await expect.poll(() => content().querySelector('dialog')!.open).toBe(false);
});
