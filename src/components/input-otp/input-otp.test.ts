import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../field/index.js';
import '../label/index.js';
import './index.js';
import type { InputOTP } from './input-otp.js';

const host = (page: Element) => get<InputOTP>(page, 'shadcn-input-otp');
const input = (page: Element) => part<HTMLInputElement>(host(page), 'input');
/** The slots, whether the page wrote them or the component did. */
const slots = (page: Element) => {
  const otp = host(page);
  const written = [...otp.querySelectorAll('shadcn-input-otp-slot')];
  return written.length ? written : [...otp.shadowRoot!.querySelectorAll('shadcn-input-otp-slot')];
};
const boxes = (page: Element) => slots(page).map((slot) => part(slot, 'slot'));
const shown = (page: Element) => boxes(page).map((box) => box.textContent!.trim());
/** The slots drawn with a focus ring, once their transitions are over. */
const ringed = (page: Element) =>
  boxes(page).flatMap((box, index) => {
    getComputedStyle(box).boxShadow;
    for (const animation of box.getAnimations()) animation.finish();
    return getComputedStyle(box).boxShadow === 'none' ? [] : [index];
  });
const data = (page: Element) => new FormData(get<HTMLFormElement>(page, 'form')).getAll('code');

async function type(page: Element, keys: string): Promise<void> {
  if (deepActiveElement() !== input(page)) {
    input(page).focus();
    await settle();
  }
  await press(keys);
}

async function paste(page: Element, text: string): Promise<void> {
  const source = document.createElement('input');
  source.value = text;
  document.body.append(source);
  source.select();
  await userEvent.copy();
  source.remove();
  input(page).focus();
  await userEvent.paste();
  await settle();
}

const inForm = (attributes = '') =>
  mount(`<form><shadcn-input-otp name="code" ${attributes}></shadcn-input-otp><button>Verify</button></form>`);

const composed = `
  <shadcn-input-otp aria-label="Code">
    <shadcn-input-otp-group>
      <shadcn-input-otp-slot index="0"></shadcn-input-otp-slot>
      <shadcn-input-otp-slot index="1"></shadcn-input-otp-slot>
    </shadcn-input-otp-group>
    <shadcn-input-otp-separator></shadcn-input-otp-separator>
    <shadcn-input-otp-group>
      <shadcn-input-otp-slot index="2"></shadcn-input-otp-slot>
      <shadcn-input-otp-slot index="3"></shadcn-input-otp-slot>
    </shadcn-input-otp-group>
  </shadcn-input-otp>
`;

describe('shadcn-input-otp typing', () => {
  test('the slots show what is typed into one real input', async () => {
    const page = await mount('<shadcn-input-otp></shadcn-input-otp>');

    await type(page, '123');

    expect(shown(page)).toEqual(['1', '2', '3', '', '', '']);
    expect(host(page).value).toBe('123');
    expect(input(page).value).toBe('123');
    expect(host(page).shadowRoot!.querySelectorAll('input')).toHaveLength(1);
    expect(input(page).getAttribute('autocomplete')).toBe('one-time-code');
    expect(input(page).inputMode).toBe('numeric');
  });

  test('clicking it focuses the input, and the caret is at the end', async () => {
    const page = await mount('<shadcn-input-otp value="12"></shadcn-input-otp>');

    await click(host(page));

    expect(deepActiveElement()).toBe(input(page));
    await press('3');
    expect(host(page).value).toBe('123');
    expect(ringed(page)).toEqual([3]);
  });

  test('draws a ring and a caret only while focused', async () => {
    const page = await mount('<shadcn-input-otp></shadcn-input-otp><button>next</button>');
    expect(ringed(page)).toEqual([]);

    await type(page, '1');
    expect(ringed(page)).toEqual([1]);
    expect(boxes(page)[1]!.querySelector('[part="caret"]')).not.toBeNull();

    await press('{Tab}');
    expect(ringed(page)).toEqual([]);
    expect(boxes(page)[1]!.querySelector('[part="caret"]')).toBeNull();
  });

  test('takes no more than its length', async () => {
    const page = await mount('<shadcn-input-otp length="4"></shadcn-input-otp>');

    await type(page, '12345');

    // The last slot is selected once full, so typing replaces it.
    expect(host(page).value).toBe('1235');
    expect(ringed(page)).toEqual([3]);
  });

  test('refuses other characters without losing what is selected', async () => {
    const page = await mount('<shadcn-input-otp length="4" value="1234"></shadcn-input-otp>');

    await type(page, 'a');

    expect(host(page).value).toBe('1234');
    expect(shown(page)).toEqual(['1', '2', '3', '4']);
  });

  test('takes letters in text mode', async () => {
    const page = await mount('<shadcn-input-otp mode="text"></shadcn-input-otp>');

    await type(page, 'a1B');

    expect(host(page).value).toBe('a1B');
    expect(input(page).inputMode).toBe('text');
  });

  test.each([
    ['^[A-Z]+$', 'aB1C', 'BC', 'text'],
    ['^\\d+$', 'a1b2', '12', 'numeric'],
    ['[a-z0-9]*', 'a-1', 'a1', 'text'],
  ])('pattern %s limits the characters', async (pattern, typed, expected, keyboard) => {
    const page = await mount(`<shadcn-input-otp pattern="${pattern}"></shadcn-input-otp>`);

    await type(page, typed);

    expect(host(page).value).toBe(expected);
    expect(input(page).inputMode).toBe(keyboard);
  });

  test('pasting a code drops what does not belong in it', async () => {
    const page = await mount('<shadcn-input-otp></shadcn-input-otp>');

    await paste(page, '123-456');

    expect(host(page).value).toBe('123456');
    expect(shown(page)).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  test('pasting a whole code replaces a partial one', async () => {
    const page = await mount('<shadcn-input-otp length="4" value="99"></shadcn-input-otp>');

    await paste(page, '1234');

    expect(host(page).value).toBe('1234');
  });

  test('a whole code set on the input, as autofill does, fills the slots', async () => {
    const page = await mount('<shadcn-input-otp></shadcn-input-otp>');
    const complete = vi.fn();
    host(page).addEventListener('input-otp-complete', complete);

    input(page).value = '１２３ ４５６';
    input(page).dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    await settle();

    expect(shown(page)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(input(page).value).toBe('123456');
    expect(complete).toHaveBeenCalledOnce();
  });

  test('leaves text alone while an input method composes it', async () => {
    const page = await mount('<shadcn-input-otp></shadcn-input-otp>');
    const complete = vi.fn();
    host(page).addEventListener('input-otp-complete', complete);
    const send = (event: Event) => input(page).dispatchEvent(event);

    input(page).focus();
    send(new CompositionEvent('compositionstart'));
    input(page).value = '１２３４５６';
    send(new InputEvent('input', { bubbles: true, composed: true, isComposing: true }));
    await settle();
    expect(input(page).value).toBe('１２３４５６');
    expect(complete).not.toHaveBeenCalled();

    send(new CompositionEvent('compositionend'));
    await settle();

    expect(input(page).value).toBe('123456');
    expect(host(page).value).toBe('123456');
    expect(complete).toHaveBeenCalledOnce();
  });

  test('arrow keys, Home and End choose a slot to overwrite', async () => {
    const page = await mount('<shadcn-input-otp value="1234"></shadcn-input-otp>');

    await type(page, '{ArrowLeft}');
    expect(ringed(page)).toEqual([3]);
    await press('{ArrowLeft}');
    expect(ringed(page)).toEqual([2]);
    await press('9');
    expect(host(page).value).toBe('1294');

    await press('{Home}7');
    expect(host(page).value).toBe('7294');
    await press('{End}');
    expect(ringed(page)).toEqual([4]);
    await press('{ArrowRight}');
    expect(ringed(page)).toEqual([4]);
  });

  test('clicking a slot selects it', async () => {
    const page = await mount('<shadcn-input-otp value="1234"></shadcn-input-otp>');
    const box = boxes(page)[1]!.getBoundingClientRect();
    const all = host(page).getBoundingClientRect();

    await userEvent.click(input(page), { position: { x: box.x - all.x + box.width / 2, y: box.height / 2 } });
    await settle();

    expect(ringed(page)).toEqual([1]);
    await press('8');
    expect(host(page).value).toBe('1834');
  });

  test('Backspace removes from the end, and select() marks every slot', async () => {
    const page = await mount('<shadcn-input-otp length="4" value="1234"></shadcn-input-otp>');

    await type(page, '{Backspace}{Backspace}');
    expect(host(page).value).toBe('12');

    host(page).select();
    await settle();
    expect(ringed(page)).toEqual([0, 1]);
  });

  test('a read-only input cannot be changed', async () => {
    const page = await mount('<shadcn-input-otp readonly value="12"></shadcn-input-otp>');

    await type(page, '3{Backspace}');

    expect(host(page).value).toBe('12');
  });
});

describe('shadcn-input-otp events', () => {
  test('fires input, change and the deprecated input-otp-change', async () => {
    const page = await mount('<shadcn-input-otp></shadcn-input-otp><button>next</button>');
    const events: string[] = [];
    for (const name of ['input', 'change', 'input-otp-change']) {
      host(page).addEventListener(name, () => events.push(name));
    }

    await type(page, '1{Tab}');

    expect(events.sort()).toEqual(['change', 'input', 'input-otp-change']);
  });

  test('input-otp-complete fires once for each completion', async () => {
    const page = await mount('<shadcn-input-otp length="3"></shadcn-input-otp>');
    const complete = vi.fn((event: Event) => (event as CustomEvent).detail.value);
    host(page).addEventListener('input-otp-complete', complete);

    await type(page, '123');
    expect(complete).toHaveBeenCalledTimes(1);
    await press('3');
    expect(complete).toHaveBeenCalledTimes(1);
    await press('4');
    expect(complete).toHaveBeenCalledTimes(2);
    await press('{Backspace}4');
    expect(complete).toHaveBeenCalledTimes(3);
    expect(complete.mock.results.map((result) => result.value)).toEqual(['123', '124', '124']);
  });

  test('a script setting the value fires nothing', async () => {
    const page = await mount('<shadcn-input-otp length="3"></shadcn-input-otp>');
    const heard = vi.fn();
    for (const name of ['input', 'change', 'input-otp-change', 'input-otp-complete']) {
      host(page).addEventListener(name, heard);
    }

    host(page).value = '123';
    await settle();

    expect(shown(page)).toEqual(['1', '2', '3']);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('shadcn-input-otp in a form', () => {
  test('submits its value and resets to its value attribute', async () => {
    const page = await inForm('value="12"');
    expect(data(page)).toEqual(['12']);

    await type(page, '34');
    expect(data(page)).toEqual(['1234']);

    get<HTMLFormElement>(page, 'form').reset();
    await settle();
    expect(data(page)).toEqual(['12']);
    expect(shown(page)).toEqual(['1', '2', '', '', '', '']);
  });

  test('required means complete', async () => {
    const page = await inForm('required length="4"');
    const form = get<HTMLFormElement>(page, 'form');
    expect(form.checkValidity()).toBe(false);
    expect(host(page).validity.valueMissing).toBe(true);
    expect(host(page).validationMessage).toBe('Enter all 4 characters.');
    expect(host(page).hasAttribute('aria-invalid')).toBe(false);

    await type(page, '12{Tab}');
    expect(host(page).validity.tooShort).toBe(true);
    expect(input(page).getAttribute('aria-invalid')).toBe('true');

    await type(page, '34');
    expect(form.checkValidity()).toBe(true);
    expect(input(page).hasAttribute('aria-invalid')).toBe(false);
  });

  test('the invalid attribute blocks the form and colours the slots', async () => {
    const page = await inForm('invalid value="1"');
    const border = getComputedStyle(boxes(page)[0]!).borderTopColor;
    expect(get<HTMLFormElement>(page, 'form').checkValidity()).toBe(false);

    host(page).removeAttribute('invalid');
    await settle();

    expect(get<HTMLFormElement>(page, 'form').checkValidity()).toBe(true);
    await expect.poll(() => getComputedStyle(boxes(page)[0]!).borderTopColor).not.toBe(border);
  });

  test('takes its message from an attribute', async () => {
    const page = await inForm('required incomplete-message="Six digits, please."');

    expect(host(page).validationMessage).toBe('Six digits, please.');
  });

  test('Enter submits the form', async () => {
    const page = await inForm('value="12"');
    const submit = vi.fn((event: Event) => event.preventDefault());
    get(page, 'form').addEventListener('submit', submit);

    await type(page, '{Enter}');

    await expect.poll(() => submit.mock.calls.length).toBe(1);
  });

  test('a disabled fieldset disables it and leaves it out', async () => {
    const page = await mount(
      '<form><fieldset disabled><shadcn-input-otp name="code" value="12"></shadcn-input-otp></fieldset></form>',
    );

    expect(input(page).disabled).toBe(true);
    expect(data(page)).toEqual([]);
    expect(getComputedStyle(host(page)).opacity).toBe('1');
    expect(getComputedStyle(part(host(page), 'root')).opacity).toBe('0.5');
  });
});

describe('shadcn-input-otp parts', () => {
  test('groups, slots and a separator written by the page work, and set the length', async () => {
    const page = await mount(composed);

    await type(page, '12345');

    expect(shown(page)).toEqual(['1', '2', '3', '5']);
    expect(part(get(page, 'shadcn-input-otp-separator'), 'separator').checkVisibility()).toBe(true);
    const lefts = boxes(page).map((box) => box.getBoundingClientRect().left);
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  });

  test('slots without an index are numbered in order, also when added later', async () => {
    const page = await mount(`
      <shadcn-input-otp value="123">
        <shadcn-input-otp-group>
          <shadcn-input-otp-slot></shadcn-input-otp-slot>
          <shadcn-input-otp-slot></shadcn-input-otp-slot>
        </shadcn-input-otp-group>
      </shadcn-input-otp>
    `);
    expect(shown(page)).toEqual(['1', '2']);

    get(page, 'shadcn-input-otp-group').append(document.createElement('shadcn-input-otp-slot'));
    host(page).value = '123';
    await settle();

    expect(shown(page)).toEqual(['1', '2', '3']);
  });

  test('a code reads left to right on a right-to-left page', async () => {
    const page = await mount(`<div dir="rtl">${composed}</div><div dir="rtl"><shadcn-input-otp></shadcn-input-otp></div>`);

    for (const otp of page.querySelectorAll('shadcn-input-otp')) {
      const written = [...otp.querySelectorAll('shadcn-input-otp-slot')];
      const all = written.length ? written : [...otp.shadowRoot!.querySelectorAll('shadcn-input-otp-slot')];
      const lefts = all.map((slot) => part(slot, 'slot').getBoundingClientRect().left);
      expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
      expect(getComputedStyle(part(otp, 'input')).direction).toBe('ltr');
    }
  });

  test('keeps its size property and its 0.2.1 parts', async () => {
    const page = await mount('<shadcn-input-otp style="--input-otp-slot-size: 3rem"></shadcn-input-otp>');
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('shadcn-input-otp::part(slot) { outline: 1px solid rgb(255, 0, 0) } shadcn-input-otp::part(group) { padding-block: 0 }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

    const box = boxes(page)[0]!;
    expect(box.getBoundingClientRect().width).toBe(48);
    expect(getComputedStyle(box).outlineColor).toBe('rgb(255, 0, 0)');
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((each) => each !== sheet);
  });
});

describe('shadcn-input-otp names', () => {
  test('is one textbox, named "One-time password" until the page names it', async () => {
    const page = await mount(composed.replace(' aria-label="Code"', ''));

    expect(await accessibleNames(page, 'textbox')).toEqual(['One-time password']);
    expect(await accessibleNames(page, 'separator')).toEqual([]);
  });

  test.each([
    ['aria-label', '<shadcn-input-otp aria-label="Code"></shadcn-input-otp>'],
    ['a shadcn-label', '<shadcn-label for="o">Code</shadcn-label><shadcn-input-otp id="o"></shadcn-input-otp>'],
    [
      'a field',
      '<shadcn-field><shadcn-field-label>Code</shadcn-field-label><shadcn-input-otp></shadcn-input-otp></shadcn-field>',
    ],
  ])('is named by %s', async (_case, markup) => {
    const page = await mount(markup);

    expect(await accessibleNames(page, 'textbox')).toEqual(['Code']);
  });

  test('has no accessibility violations', async () => {
    const page = await mount(`
      ${composed}
      <shadcn-input-otp aria-label="Plain" value="123456"></shadcn-input-otp>
      <shadcn-input-otp aria-label="Off" disabled></shadcn-input-otp>
      <shadcn-input-otp aria-label="Wrong" aria-invalid="true"></shadcn-input-otp>
    `);

    expect(await axeViolations(page)).toEqual([]);
  });
});
