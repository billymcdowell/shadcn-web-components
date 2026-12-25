// A file of its own: WebKit does not apply a preference changed halfway through one.
import { afterEach, beforeAll, expect, test } from 'vitest';
import { commands } from 'vitest/browser';
import { get, mount, settle } from '../../../test/helpers.js';
import './index.js';
import { toast, type Toaster } from './index.js';

beforeAll(async () => {
  await commands.emulateMedia({ reducedMotion: 'reduce' });
});

afterEach(async () => {
  toast.dismiss();
  await settle();
  await commands.emulateMedia({ reducedMotion: 'reduce' });
});

test('appears, stacks and goes without moving', async () => {
  const page = await mount('<shadcn-toaster></shadcn-toaster>');
  const toaster = get<Toaster>(page, 'shadcn-toaster');
  const id = toast.loading('Still');
  await settle();
  const card = toaster.shadowRoot!.querySelector('shadcn-toast')!;

  await expect.poll(() => card.hasAttribute('data-starting')).toBe(false);
  expect(card.getAnimations({ subtree: true })).toEqual([]);

  toast.dismiss(id);
  await expect.poll(() => toaster.shadowRoot!.querySelector('shadcn-toast'), { interval: 10 }).toBeNull();
});
