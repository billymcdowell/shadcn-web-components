/** What the browser puts back in a form when the page is reloaded. */
import { expect, test, vi } from 'vitest';
import { server } from 'vitest/browser';

test('a reload gives no control the value of another', async () => {
  const frame = document.createElement('iframe');
  frame.src = '/test/pages/form-state.html';
  document.body.append(frame);
  const ready = () =>
    vi.waitFor(() => expect(frame.contentDocument?.body?.dataset.ready).toBe(''), { timeout: 20_000 });
  const form = () => frame.contentDocument!.querySelector('form')!;
  const control = <T>(tag: string) => form().querySelector(tag) as T;
  const data = () => Object.fromEntries(new FormData(form()));

  await ready();
  control<{ value: string }>('shadcn-input').value = 'Ann';
  control<{ checked: boolean }>('shadcn-checkbox').checked = true;
  control<{ value: string }>('shadcn-radio-group').value = 'l';
  const filled = { name: 'Ann', agree: 'on', size: 'l' };
  await vi.waitFor(() => expect(data()).toEqual(filled));

  delete frame.contentDocument!.body.dataset.ready;
  frame.contentWindow!.location.reload();
  await ready();
  // Only Firefox keeps what was filled in over a reload.
  await vi.waitFor(() => expect(data()).toEqual(server.browser === 'firefox' ? filled : { name: '' }));
  expect(form().getAttribute('name')).toBe('page');
  frame.remove();
});
