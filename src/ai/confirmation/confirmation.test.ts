import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import './index.js';
import type { AiConfirmation, AiConfirmationApprovalDetail } from './index.js';

const question = (attributes = '', extra = '') => `<div style="width: 420px">
  <shadcn-ai-confirmation ${attributes}>
    <span slot="title">Run <code dir="ltr">rm -rf dist</code>?</span>
    The command runs in this project.${extra}
  </shadcn-ai-confirmation>
</div>`;

const element = (page: ParentNode) => get<AiConfirmation>(page, 'shadcn-ai-confirmation');
const host = (page: ParentNode, name: 'approve' | 'deny') => element(page).shadowRoot!.querySelector(`.${name}`)!;
const button = (page: ParentNode, name: 'approve' | 'deny') => part(host(page, name), 'button');
const buttons = (page: ParentNode) => element(page).shadowRoot!.querySelectorAll('shadcn-button');
const result = (page: ParentNode) => element(page).shadowRoot!.querySelector('.result');
const status = (page: ParentNode) => get(element(page).shadowRoot!, '[role="status"]').textContent!.trim();

const answers = (page: Element) => {
  const heard: AiConfirmationApprovalDetail[] = [];
  page.addEventListener('ai-confirmation-approval', (event) =>
    heard.push((event as CustomEvent<AiConfirmationApprovalDetail>).detail),
  );
  return heard;
};

describe('shadcn-ai-confirmation', () => {
  test('is a group named by its question, with Deny before Approve', async () => {
    const page = await mount(question());

    expect(await accessibleNames(page, 'group')).toEqual(['Run rm -rf dist?']);
    expect(await accessibleNames(page, 'button')).toEqual(['Deny', 'Approve']);
    expect(element(page).textContent).toContain('The command runs in this project.');
    expect(element(page).approval).toBe('requested');
  });

  test('shows all of a long command and of what it does', async () => {
    const page = await mount(`<div style="width: 420px">
      <shadcn-ai-confirmation>
        <span slot="title">Run <code dir="ltr">npm run build && rm -rf node_modules dist && git push --force origin main</code>?</span>
        <span id="effect">${'It runs in this project and may change files outside of it. '.repeat(4)}</span>
      </shadcn-ai-confirmation>
    </div>`);
    const box = element(page).getBoundingClientRect();
    const [title, description] = ['item-title', 'item-description'].map(
      (name) => element(page).shadowRoot!.querySelector(`shadcn-${name}`)!,
    );
    const text = part(description, 'description');

    expect(title.scrollHeight).toBe(title.clientHeight);
    expect(text.scrollHeight).toBe(text.clientHeight);
    expect(get(page, '#effect').getBoundingClientRect().bottom).toBeLessThan(box.bottom);
  });

  test('takes no focus when it appears, not even with autofocus', async () => {
    const before = await mount('<button>Other</button>');
    get(before, 'button').focus();

    const page = await mount(question('autofocus'));

    expect(deepActiveElement()).toBe(get(before, 'button'));
    await press('{Enter}');
    expect(element(page).approval).toBe('requested');
  });

  test.each([
    ['approve', true, 'Approved'],
    ['deny', false, 'Denied'],
  ] as const)('%s answers once, says so and announces it', async (name, approved, words) => {
    const page = await mount(question('value="approval-1"'));
    const heard = answers(page);
    const approveHost = host(page, name);

    await click(approveHost);
    (approveHost as HTMLElement).click();
    await settle();

    expect(heard).toEqual([{ approved, value: 'approval-1' }]);
    expect(element(page).approval).toBe(words.toLowerCase());
    expect(buttons(page)).toHaveLength(0);
    expect(result(page)!.textContent!.trim()).toBe(words);
    expect(status(page)).toBe(words);
  });

  test('keeps focus on the result, and never moves it to Approve', async () => {
    const page = await mount(question());
    await press('{Tab}');
    expect(deepActiveElement()).toBe(button(page, 'deny'));

    await press('{Enter}');

    expect(deepActiveElement()).toBe(result(page));
    element(page).approval = 'requested';
    await settle();
    expect(hasFocusWithin(element(page))).toBe(false);
  });

  test('does not answer on the second press of a double click that started elsewhere', async () => {
    const page = await mount(question());
    const heard = answers(page);

    button(page, 'approve').dispatchEvent(new MouseEvent('click', { detail: 2, bubbles: true, composed: true }));
    await settle();

    expect(heard).toEqual([]);
    expect(element(page).approval).toBe('requested');
  });

  test('stays open when the answer is refused', async () => {
    const page = await mount(question());
    const heard = vi.fn((event: Event) => event.preventDefault());
    page.addEventListener('ai-confirmation-approval', heard);

    await click(host(page, 'approve'));
    await click(host(page, 'approve'));

    expect(heard).toHaveBeenCalledTimes(2);
    expect(element(page).approval).toBe('requested');
    expect(buttons(page)).toHaveLength(2);
  });

  test('fires nothing when a script answers, and announces news but not history', async () => {
    const page = await mount(question());
    const heard = answers(page);

    element(page).approval = 'denied';
    await settle();

    expect(heard).toEqual([]);
    expect(status(page)).toBe('Denied');

    const old = await mount(question('approval="approved"'));
    expect(status(old)).toBe('');
    expect(result(old)!.textContent!.trim()).toBe('Approved');
  });

  test('shows and announces your own result, and takes other words', async () => {
    const page = await mount(
      question('approve-label="Oui" deny-label="Non"', '<span slot="approved">Commande lancée</span>'),
    );
    expect(await accessibleNames(page, 'button')).toEqual(['Non', 'Oui']);

    await click(host(page, 'approve'));

    expect(status(page)).toBe('Commande lancée');
  });

  test('cannot be answered while disabled', async () => {
    const page = await mount(question('disabled'));
    const heard = answers(page);

    (host(page, 'approve') as HTMLElement).click();
    await settle();

    expect(heard).toEqual([]);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'button').every((node) => node.disabled)).toBe(true);
  });

  test('mirrors right to left, with the command left to right', async () => {
    const page = await mount(`<div dir="rtl">${question()}</div>`);

    expect(button(page, 'approve').getBoundingClientRect().left).toBeLessThan(
      button(page, 'deny').getBoundingClientRect().left,
    );
    expect(getComputedStyle(get(page, 'code')).direction).toBe('ltr');
  });

  test.each(['', 'approval="approved"', 'approval="denied"'])('has nothing for axe to report (%s)', async (attributes) => {
    const page = await mount(question(attributes));

    expect(await axeViolations(page)).toEqual([]);
  });
});
