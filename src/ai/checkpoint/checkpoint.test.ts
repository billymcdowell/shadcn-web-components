import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, axeViolations, click, deepActiveElement, get, mount, part, press, settle } from '../../../test/helpers.js';
import './index.js';
import type { AiCheckpoint } from './index.js';

const checkpoint = (attributes = '', label = 'Button renamed') =>
  `<div style="width: 400px"><shadcn-ai-checkpoint ${attributes}>${label}</shadcn-ai-checkpoint></div>`;

const element = (page: ParentNode) => get<AiCheckpoint>(page, 'shadcn-ai-checkpoint');
const buttonHost = (page: ParentNode) => element(page).shadowRoot!.querySelector('shadcn-button');
const button = (page: ParentNode) => part(buttonHost(page)!, 'button');
const restored = (page: Element) => {
  const heard: string[] = [];
  page.addEventListener('ai-checkpoint-restore', (event) => heard.push((event as CustomEvent).detail.value));
  return heard;
};

describe('shadcn-ai-checkpoint', () => {
  test('is a separator with the label and a Restore button named after it', async () => {
    const page = await mount(checkpoint());
    const marker = element(page).shadowRoot!.querySelector('shadcn-marker')!;

    expect(marker.getAttribute('variant')).toBe('separator');
    expect(buttonHost(page)!.textContent!.trim()).toBe('Restore');
    expect(await accessibleNames(page, 'button')).toEqual(['Restore to Button renamed']);
    expect(button(page).getBoundingClientRect().height).toBe(24);
  });

  test('says which point to restore, once for one press', async () => {
    const page = await mount(checkpoint('value="m4"'));
    const heard = restored(page);

    await click(buttonHost(page)!);
    expect(heard).toEqual(['m4']);

    await press('{Enter}');
    expect(heard).toEqual(['m4', 'm4']);
  });

  test('follows a label that changes', async () => {
    const page = await mount(checkpoint());
    element(page).textContent = 'Docs updated';
    await settle();

    expect(await accessibleNames(page, 'button')).toEqual(['Restore to Docs updated']);
  });

  test('takes other words', async () => {
    const page = await mount(checkpoint('restore-label="Zurück" restore-to-label="Zurück zu {label}"', 'Umbenannt'));

    expect(await accessibleNames(page, 'button')).toEqual(['Zurück zu Umbenannt']);
  });

  test('puts a label with a dollar sign in the name as it is', async () => {
    const page = await mount(checkpoint('', 'Set $& to $1'));

    expect(await accessibleNames(page, 'button')).toEqual(['Restore to Set $& to $1']);
  });

  test('has no button with restorable="false", and keeps focus when it goes', async () => {
    const page = await mount(checkpoint('restorable="false"'));
    expect(buttonHost(page)).toBeNull();

    element(page).restorable = true;
    await settle();
    button(page).focus();
    element(page).restorable = false;
    await settle();

    expect(buttonHost(page)).toBeNull();
    expect(deepActiveElement()).toBe(element(page));
  });

  test('shows a tooltip on the button when given one', async () => {
    const page = await mount(checkpoint('tooltip="Drops later messages"'));
    await press('{Tab}');
    const tooltip = get(element(page).shadowRoot!, 'shadcn-tooltip-content');

    await vi.waitFor(() => expect(tooltip.getAttribute('data-state')).toBe('open'));
    expect(await accessibleNames(page, 'button')).toEqual(['Restore to Button renamed']);
  });

  test('shows an icon that is given, and none otherwise', async () => {
    const page = await mount(checkpoint());
    expect(element(page).shadowRoot!.querySelector('shadcn-marker-icon')).toBeNull();

    element(page).insertAdjacentHTML('afterbegin', '<svg slot="icon" viewBox="0 0 24 24"></svg>');
    await settle();

    expect(get(element(page), 'svg').getBoundingClientRect().width).toBe(16);
    expect(await accessibleNames(page, 'button')).toEqual(['Restore to Button renamed']);
  });

  test('mirrors right to left', async () => {
    const page = await mount(`<div dir="rtl">${checkpoint('', 'تمت')}</div>`);
    const label = document.createRange();
    label.selectNodeContents(element(page));

    expect(button(page).getBoundingClientRect().right).toBeLessThan(label.getBoundingClientRect().left + 1);
  });

  test('has nothing for axe to report, in light and dark', async () => {
    const page = await mount(checkpoint());

    expect(await axeViolations(page)).toEqual([]);
  });
});
