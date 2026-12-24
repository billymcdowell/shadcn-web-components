import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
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
import '../button/index.js';
import type { OpenChangeDetail } from '../dialog/index.js';
import './index.js';
import type { AlertDialog, AlertDialogAction } from './index.js';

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

const short = (contentAttributes = '', footer = '') => `
  <shadcn-alert-dialog>
    <shadcn-alert-dialog-trigger><shadcn-button>Delete</shadcn-button></shadcn-alert-dialog-trigger>
    <shadcn-alert-dialog-content ${contentAttributes}>
      <shadcn-alert-dialog-header>
        <shadcn-alert-dialog-media><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /></svg></shadcn-alert-dialog-media>
        <shadcn-alert-dialog-title>Delete chat?</shadcn-alert-dialog-title>
        <shadcn-alert-dialog-description>This cannot be <a href="#undone">undone</a>.</shadcn-alert-dialog-description>
      </shadcn-alert-dialog-header>
      <shadcn-alert-dialog-footer>
        ${
          footer ||
          `<shadcn-alert-dialog-cancel>Keep it</shadcn-alert-dialog-cancel>
           <shadcn-alert-dialog-action variant="destructive">Delete it</shadcn-alert-dialog-action>`
        }
      </shadcn-alert-dialog-footer>
    </shadcn-alert-dialog-content>
  </shadcn-alert-dialog>
`;

const cancel = (page: ParentNode) => get(page, 'shadcn-alert-dialog-cancel');
const action = (page: ParentNode) => get<AlertDialogAction>(page, 'shadcn-alert-dialog-action');
const inner = (answer: Element) => part(part(answer, 'button'), 'button');

async function openShort(contentAttributes = '', footer = '') {
  const page = await mount(short(contentAttributes, footer));
  await click(trigger(page));
  const panel = part(content(page), 'content');
  await Promise.all(panel.getAnimations().map((animation) => animation.finished));
  return page;
}

describe('shadcn-alert-dialog answers', () => {
  test('a label alone becomes a button, one Tab stop, with its variant', async () => {
    const page = await openShort();

    expect(await accessibleNames(get(page, 'shadcn-alert-dialog-footer'), 'button')).toEqual(['Keep it', 'Delete it']);
    expect(deepActiveElement()).toBe(inner(cancel(page)));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(inner(action(page)));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, 'a'));
    expect(part(cancel(page), 'button').getAttribute('variant')).toBe('outline');
    expect(part(action(page), 'button').getAttribute('variant')).toBe('destructive');
  });

  test.each([
    ['the cancel', cancel],
    ['the action', action],
  ])('pressing %s closes it, by pointer and by keyboard', async (_, answer) => {
    const page = await openShort();
    const details = reasons(page);

    await click(answer(page));
    expect(root(page).open).toBe(false);
    await vi.waitFor(() => expect(native(page).open).toBe(false));
    root(page).open = true;
    await settle();
    answer(page).shadowRoot!.querySelector<HTMLElement>('shadcn-button')!.focus();
    await press('{Enter}');

    expect(root(page).open).toBe(false);
    expect(details.map((detail) => detail.reason)).toEqual(['close-press', 'close-press']);
  });

  test('preventDefault on the action click keeps it open', async () => {
    const page = await openShort();
    action(page).addEventListener('click', (event) => event.preventDefault());

    await click(action(page));
    inner(action(page)).focus();
    await press('{Enter}');

    expect(root(page).open).toBe(true);
  });

  test('so does preventDefault on your own button inside', async () => {
    const page = await opened();
    const button = get(page, 'shadcn-alert-dialog-action button');
    button.addEventListener('click', (event) => event.preventDefault());

    await click(button);

    expect(root(page).open).toBe(true);
  });

  test('focus starts on the cancel wherever it is written', async () => {
    const page = await openShort(
      '',
      `<shadcn-alert-dialog-action>Delete it</shadcn-alert-dialog-action>
       <shadcn-alert-dialog-cancel>Keep it</shadcn-alert-dialog-cancel>`,
    );

    expect(deepActiveElement()).toBe(inner(cancel(page)));
  });

  test('unless something asks for it with autofocus', async () => {
    const page = await openShort(
      '',
      `<shadcn-alert-dialog-cancel>Keep it</shadcn-alert-dialog-cancel>
       <shadcn-alert-dialog-action><button autofocus>Delete it</button></shadcn-alert-dialog-action>`,
    );

    expect(deepActiveElement()).toBe(get(page, 'button[autofocus]'));
  });

  test('a disabled action cannot be pressed, and aria-label names the button', async () => {
    const page = await openShort(
      '',
      `<shadcn-alert-dialog-cancel>Keep it</shadcn-alert-dialog-cancel>
       <shadcn-alert-dialog-action disabled aria-label="Delete the chat">Delete</shadcn-alert-dialog-action>`,
    );

    expect(await accessibleNames(get(page, 'shadcn-alert-dialog-footer'), 'button')).toEqual(['Keep it', 'Delete the chat']);
    await userEvent.click(action(page), { force: true });
    await settle();

    expect(root(page).open).toBe(true);
  });

  test('a control added later replaces the drawn button', async () => {
    const page = await openShort();

    cancel(page).innerHTML = '<button type="button">No</button>';
    await settle();

    expect(cancel(page).shadowRoot!.querySelector('shadcn-button')).toBeNull();
    expect(await accessibleNames(get(page, 'shadcn-alert-dialog-footer'), 'button')).toEqual(['No', 'Delete it']);
    await click(get(page, 'shadcn-alert-dialog-cancel button'));
    expect(root(page).open).toBe(false);
  });
});

describe('shadcn-alert-dialog layout', () => {
  const box = (element: Element) => element.getBoundingClientRect();
  const media = (page: ParentNode) => part(get(page, 'shadcn-alert-dialog-media'), 'media');
  const title = (page: ParentNode) => get(page, 'shadcn-alert-dialog-title');

  test('on a narrow screen the media is above the title, centred', async () => {
    const page = await openShort();
    const panel = box(part(content(page), 'content'));

    expect(innerWidth).toBeLessThan(640);
    expect(box(media(page)).bottom).toBeLessThanOrEqual(box(title(page)).top);
    expect(Math.abs(box(media(page)).left + 20 - (panel.left + panel.width / 2))).toBeLessThanOrEqual(1);
  });

  test('size="sm" has its answers side by side', async () => {
    const page = await openShort('size="sm"');
    const [no, yes] = [box(cancel(page)), box(action(page))];

    expect(no.top).toBe(yes.top);
    expect(Math.abs(no.width - yes.width)).toBeLessThanOrEqual(1);
    expect(box(inner(cancel(page))).width).toBe(no.width);
  });

  test('has no axe violations, light or dark', async () => {
    const page = await openShort();

    expect(await axeViolations(page)).toEqual([]);
  });
});
