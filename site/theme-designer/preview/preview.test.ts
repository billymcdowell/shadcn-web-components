import { render } from 'lit';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { axeViolations, click, get, part, settle, userEvent } from '../../../test/helpers.ts';
import { previewTabs, renderPreview, type PreviewTab } from './index.ts';

const boxes: HTMLElement[] = [];

/** A box as the designer makes one: it holds the theme's tokens, and the preview inherits them. */
async function show(tab: PreviewTab, width = 1100, tokens = ''): Promise<HTMLElement> {
  const box = document.createElement('div');
  box.dataset.theme = 'light';
  box.setAttribute('style', `width: ${width}px; height: 800px; overflow: auto; background: var(--background); ${tokens}`);
  document.body.append(box);
  boxes.push(box);
  render(renderPreview(tab), box);
  await settle();
  return box;
}

afterEach(() => {
  boxes.splice(0).forEach((box) => {
    render(null, box);
    box.remove();
  });
});

describe('every tab', () => {
  test.each(previewTabs.map((tab) => tab.id))('%s renders without errors', async (tab) => {
    const errors: unknown[] = [];
    const record = (event: ErrorEvent) => errors.push(event.message);
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));
    window.addEventListener('error', record);
    try {
      const box = await show(tab);
      expect(box.querySelector('.pv')).not.toBeNull();
      expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    } finally {
      window.removeEventListener('error', record);
      consoleError.mockRestore();
    }
    expect(errors).toEqual([]);
  });

  test('the tabs are the four of the contract', () => {
    expect(previewTabs.map((tab) => tab.id)).toEqual(['cards', 'dashboard', 'chat', 'components']);
  });
});

describe('cards', () => {
  test('a menu opens inside the box and takes the tokens of the box', async () => {
    const box = await show('cards', 1100, '--popover: rgb(10, 20, 30); --popover-foreground: rgb(250, 240, 230);');
    const trigger = [...box.querySelectorAll('shadcn-dropdown-menu-trigger shadcn-button')].find(
      (button) => button.textContent?.trim() === 'Options',
    )!;
    await click(trigger);
    const content = get(box, 'shadcn-dropdown-menu-content');
    expect(box.contains(content)).toBe(true);
    const surface = part(content, 'content');
    await vi.waitFor(() => expect(surface.matches(':popover-open')).toBe(true));
    expect(getComputedStyle(surface).backgroundColor).toBe('rgb(10, 20, 30)');
  });

  test('the dialog opens and the slider moves its readout', async () => {
    const box = await show('cards');
    const output = get(box, 'output');
    const slider = get<HTMLElement & { value: number }>(box, '#pv-budget');
    slider.value = 40;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    expect(output.textContent).toBe('$4,000');
    const invite = [...box.querySelectorAll('shadcn-dialog-trigger shadcn-button')][0]!;
    await click(invite);
    await vi.waitFor(() => expect(get(box, 'shadcn-dialog-title').checkVisibility()).toBe(true));
  });

  test('uses no color of its own', async () => {
    const box = await show('cards');
    const css = [...box.querySelectorAll('style')].map((style) => style.textContent).join('');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i);
  });
});

describe('chat', () => {
  test('a message that is typed and sent is added to the thread', async () => {
    const box = await show('chat');
    const before = box.querySelectorAll('shadcn-ai-message[from="user"]').length;
    const prompt = get(box, 'shadcn-ai-prompt-input');
    const field = part<HTMLTextAreaElement>(get(prompt.shadowRoot!, 'shadcn-input-group-textarea'), 'textarea');
    await userEvent.click(field);
    await userEvent.type(field, 'Run the tests too');
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => {
      const users = box.querySelectorAll('shadcn-ai-message[from="user"]');
      expect(users.length).toBe(before + 1);
      expect(users[users.length - 1]?.textContent).toContain('Run the tests too');
    });
  });

  test('a suggestion sends itself', async () => {
    const box = await show('chat');
    const before = box.querySelectorAll('shadcn-ai-message[from="user"]').length;
    box.querySelector('shadcn-ai-suggestion')!.dispatchEvent(
      new CustomEvent('ai-suggestion-select', { bubbles: true, composed: true, detail: { value: 'Apply the change' } }),
    );
    expect(box.querySelectorAll('shadcn-ai-message[from="user"]').length).toBe(before + 1);
  });
});

describe('dashboard', () => {
  test('the sidebar stays inside the box and is a rail in a narrow one', async () => {
    const box = await show('dashboard', 390);
    const provider = get<HTMLElement & { open: boolean }>(box, 'shadcn-sidebar-provider');
    await vi.waitFor(() => expect(provider.open).toBe(false));
    const rect = provider.getBoundingClientRect();
    expect(rect.right).toBeLessThanOrEqual(box.getBoundingClientRect().right + 1);
    expect(getComputedStyle(provider).position).toBe('relative');
  });
});

describe('dashboard orders', () => {
  test('the table has its rows and a selected one', async () => {
    const box = await show('dashboard');
    const table = get(box, 'shadcn-data-table');
    await vi.waitFor(() => expect(table.shadowRoot!.querySelectorAll('shadcn-table-row').length).toBe(6));
    expect(table.shadowRoot!.textContent).toContain('1 of 8 row(s) selected');
  });
});

describe('components', () => {
  test('find filters the demos and says how many are left', async () => {
    const box = await show('components');
    const total = box.querySelectorAll('.pv-slot').length;
    expect(total).toBeGreaterThan(80);
    const input = get(box, 'shadcn-input[type="search"]');
    const field = get<HTMLInputElement>(input.shadowRoot!, 'input');
    await userEvent.click(field);
    await userEvent.type(field, 'accordion');
    await vi.waitFor(() => {
      const shown = [...box.querySelectorAll<HTMLElement>('.pv-slot')].filter((slot) => !slot.hidden);
      expect(shown.map((slot) => slot.dataset.name)).toEqual(['accordion']);
    });
    expect(get(box, '.pv-find-count').textContent).toBe(`1 of ${total}`);
    await userEvent.clear(field);
    await userEvent.type(field, 'zzzz');
    await vi.waitFor(() => expect(get(box, '.pv-components-empty').hidden).toBe(false));
  });

  test('a demo is drawn when it is near and runs its script', async () => {
    const box = await show('components');
    await vi.waitFor(() => expect(box.querySelectorAll('.pv-slot[data-mounted]').length).toBeGreaterThan(0));
    expect(box.querySelectorAll('.pv-slot[data-mounted]').length).toBeLessThan(box.querySelectorAll('.pv-slot').length);
    const slot = get(box, '.pv-slot[data-name="accordion"]');
    slot.scrollIntoView();
    await vi.waitFor(() => expect(slot.querySelector('shadcn-accordion')).not.toBeNull());
  });
});

describe('accessibility', () => {
  test.each(['cards', 'dashboard', 'chat'] as const)('%s has no axe violations', async (tab) => {
    const box = await show(tab);
    await settle();
    expect(await axeViolations(box)).toEqual([]);
  });
});
