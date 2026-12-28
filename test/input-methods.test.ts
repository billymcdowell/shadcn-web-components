import { describe, expect, test, vi } from 'vitest';
import type { Combobox } from '../src/components/combobox/index.ts';
import type { Questionnaire } from '../src/components/questionnaire/index.ts';
import { deepActiveElement, get, mount, press, settle, userEvent } from './helpers.ts';

import.meta.glob('../src/components/*/index.ts', { eager: true });

/**
 * The Enter that accepts a word in an input method, for Japanese, Chinese or
 * Korean. Safari ends the composition first, and tells it apart from a real
 * Enter only by its old key code.
 */
const accept = [
  ['while composing', { isComposing: true }],
  ['as Safari reports it', { keyCode: 229 }],
] as const;

const enter = (init: KeyboardEventInit) =>
  deepActiveElement()!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, cancelable: true, ...init }),
  );

/** A form is submitted once the event is over. */
const later = () => new Promise((resolve) => setTimeout(resolve, 50));

describe.each(accept)('the Enter of an input method, %s,', (_name, init) => {
  test.each([
    ['an input', '<shadcn-input name="q"></shadcn-input>'],
    ['a one-time code', '<shadcn-input-otp name="q" length="4"></shadcn-input-otp>'],
    ['a date field', '<shadcn-date-picker name="q" editable></shadcn-date-picker>'],
  ])('does not submit the form of %s', async (_field, field) => {
    const page = await mount(`<form>${field}<button type="submit">Go</button></form>`);
    const submit = vi.fn((event: SubmitEvent) => event.preventDefault());
    get<HTMLFormElement>(page, 'form').addEventListener('submit', submit);
    await userEvent.keyboard('{Tab}');

    enter(init);
    await later();
    expect(submit).not.toHaveBeenCalled();

    await press('{Enter}');
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
  });

  test('does not run a command', async () => {
    const page = await mount(
      '<shadcn-command><shadcn-command-input></shadcn-command-input><shadcn-command-list><shadcn-command-item>Calendar</shadcn-command-item></shadcn-command-list></shadcn-command>',
    );
    const select = vi.fn();
    page.addEventListener('command-select', select);
    await userEvent.keyboard('{Tab}');

    enter(init);
    expect(select).not.toHaveBeenCalled();

    await press('{Enter}');
    expect(select).toHaveBeenCalledOnce();
  });

  test('does not choose from a combobox', async () => {
    const page = await mount(
      '<shadcn-combobox><shadcn-combobox-input></shadcn-combobox-input><shadcn-combobox-content><shadcn-combobox-list><shadcn-combobox-item value="tokyo">Tokyo</shadcn-combobox-item></shadcn-combobox-list></shadcn-combobox-content></shadcn-combobox>',
    );
    const combobox = get<Combobox>(page, 'shadcn-combobox');
    await userEvent.keyboard('{Tab}');
    await press('{ArrowDown}');

    enter(init);
    await settle();
    expect(combobox.value).toBe('');

    await press('{Enter}');
    expect(combobox.value).toBe('tokyo');
  });

  test('does not leave the question of a questionnaire', async () => {
    const page = await mount(`<shadcn-questionnaire>
      <shadcn-questionnaire-item name="a"><shadcn-questionnaire-title>A</shadcn-questionnaire-title><shadcn-questionnaire-input value="nihon"></shadcn-questionnaire-input></shadcn-questionnaire-item>
      <shadcn-questionnaire-item name="b"><shadcn-questionnaire-title>B</shadcn-questionnaire-title><shadcn-questionnaire-input></shadcn-questionnaire-input></shadcn-questionnaire-item>
      <shadcn-questionnaire-next></shadcn-questionnaire-next>
    </shadcn-questionnaire>`);
    const questionnaire = get<Questionnaire>(page, 'shadcn-questionnaire');
    const first = questionnaire.item;
    get(get(page, 'shadcn-questionnaire-input').shadowRoot!, 'input').focus();

    enter(init);
    await settle();

    expect(questionnaire.item).toBe(first);
  });
});
