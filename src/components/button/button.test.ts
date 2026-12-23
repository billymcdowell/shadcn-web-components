import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, click, get, mount, part } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-button', () => {
  test.fails('type="submit" submits its form', async () => {
    const page = await mount('<form><shadcn-button type="submit">Save</shadcn-button></form>');
    const submit = vi.fn((event: Event) => event.preventDefault());
    get(page, 'form').addEventListener('submit', submit);

    await click(part(get(page, 'shadcn-button'), 'button'));

    expect(submit).toHaveBeenCalledOnce();
  });

  test.fails('an aria-label on an icon button names the button', async () => {
    const page = await mount('<shadcn-button size="icon" aria-label="Add item">+</shadcn-button>');

    expect(await accessibleNames(page, 'button')).toEqual(['Add item']);
  });
});
