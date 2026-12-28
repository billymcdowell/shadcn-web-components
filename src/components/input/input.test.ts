import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../label/index.js';
import './index.js';
import type { Input } from './input.js';

const host = (page: Element, selector = 'shadcn-input') => get<Input>(page, selector);
const native = (page: Element, selector = 'shadcn-input') => part<HTMLInputElement>(host(page, selector), 'input');
const formOf = (page: Element) => get<HTMLFormElement>(page, 'form');
const data = (page: Element) => [...new FormData(formOf(page))];

/** Counts submissions and keeps the page where it is. */
function watchSubmit(page: Element) {
  const submit = vi.fn((event: Event) => event.preventDefault());
  formOf(page).addEventListener('submit', submit);
  return submit;
}

async function type(page: Element, text: string, selector = 'shadcn-input') {
  await click(native(page, selector));
  await press(text);
}

describe('shadcn-input form data', () => {
  test('its value is part of the form data', async () => {
    const page = await mount('<form><shadcn-input name="email" value="ada@example.com"></shadcn-input></form>');

    expect(new FormData(formOf(page)).getAll('email')).toEqual(['ada@example.com']);
  });

  test('typed text and a value set from code are submitted at once', async () => {
    const page = await mount('<form><shadcn-input name="q"></shadcn-input></form>');

    await type(page, 'shoes');
    expect(data(page)).toEqual([['q', 'shoes']]);

    host(page).value = 'boots';
    expect(data(page)).toEqual([['q', 'boots']]);
    expect(native(page).value).toBe('boots');
  });

  test('a name set from code is used at once, and no name means no entry', async () => {
    const page = await mount('<form><shadcn-input value="x"></shadcn-input></form>');
    expect(data(page)).toEqual([]);

    host(page).name = 'later';
    expect(data(page)).toEqual([['later', 'x']]);
  });

  test('a disabled input is left out', async () => {
    const page = await mount('<form><shadcn-input name="q" value="x" disabled></shadcn-input></form>');
    expect(data(page)).toEqual([]);

    host(page).disabled = false;
    await settle();
    expect(data(page)).toEqual([['q', 'x']]);
    expect(native(page).disabled).toBe(false);
  });

  test('a disabled fieldset disables it without touching its own disabled attribute', async () => {
    const page = await mount(
      '<form><fieldset disabled><shadcn-input name="q" value="x" required></shadcn-input></fieldset></form>',
    );

    expect(native(page).disabled).toBe(true);
    expect(host(page).hasAttribute('disabled')).toBe(false);
    expect(host(page).disabled).toBe(false);
    expect(data(page)).toEqual([]);
    expect(host(page).willValidate).toBe(false);

    get<HTMLFieldSetElement>(page, 'fieldset').disabled = false;
    await settle();

    expect(native(page).disabled).toBe(false);
    expect(data(page)).toEqual([['q', 'x']]);
  });

  test('the form attribute joins it to a form elsewhere', async () => {
    const page = await mount('<form id="search"></form><shadcn-input form="search" name="q" value="x"></shadcn-input>');

    expect(host(page).form).toBe(formOf(page));
    expect(data(page)).toEqual([['q', 'x']]);
  });

  test('a file input submits its files', async () => {
    const page = await mount('<form><shadcn-input type="file" name="doc"></shadcn-input></form>');
    const empty = new FormData(formOf(page)).get('doc') as File;
    expect([empty.name, empty.size]).toEqual(['', 0]);

    await userEvent.upload(native(page), new File(['hello'], 'note.txt', { type: 'text/plain' }));
    await settle();

    expect((new FormData(formOf(page)).get('doc') as File).name).toBe('note.txt');
    expect(host(page).files?.length).toBe(1);

    formOf(page).reset();
    expect(host(page).value).toBe('');
    expect((new FormData(formOf(page)).get('doc') as File).name).toBe('');
  });
});

describe('shadcn-input reset and restore', () => {
  test('a form reset goes back to the value attribute', async () => {
    const page = await mount(
      '<form><shadcn-input name="a" value="start"></shadcn-input><shadcn-input name="b"></shadcn-input></form>',
    );
    await type(page, '!', '[name=a]');
    await type(page, 'typed', '[name=b]');

    formOf(page).reset();

    expect(data(page)).toEqual([
      ['a', 'start'],
      ['b', ''],
    ]);
    expect(native(page, '[name=a]').value).toBe('start');
    expect(native(page, '[name=b]').value).toBe('');
  });

  test('defaultValue is the value a form reset goes back to, as on a native input', async () => {
    const page = await mount('<form><shadcn-input name="a" value="start"></shadcn-input></form>');
    const input = get<Input>(page, 'shadcn-input');
    expect(input.defaultValue).toBe('start');

    input.defaultValue = 'new';
    await settle();
    await type(page, '!', '[name=a]');
    expect(input.value).toBe('new!');
    formOf(page).reset();

    expect(data(page)).toEqual([['a', 'new']]);
  });

  test('a form reset clears text a number input cannot hold', async () => {
    const page = await mount('<form><shadcn-input type="number" name="n"></shadcn-input></form>');
    await type(page, 'e');
    expect(host(page).validity.badInput).toBe(true);

    formOf(page).reset();

    expect(host(page).validity.badInput).toBe(false);
  });

  test('takes back the state the browser saved', async () => {
    const page = await mount('<form><shadcn-input name="q"></shadcn-input></form>');

    (host(page) as Input & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('restored');

    expect(data(page)).toEqual([['q', 'restored']]);
    expect(native(page).value).toBe('restored');
  });
});

describe('shadcn-input validation', () => {
  test('an empty required input makes the form invalid', async () => {
    const page = await mount('<form><shadcn-input name="email" required></shadcn-input></form>');

    expect(formOf(page).checkValidity()).toBe(false);
    expect(host(page).validity.valueMissing).toBe(true);
    expect(host(page).validationMessage).toBe(native(page).validationMessage);
    expect(host(page).validationMessage).not.toBe('');
  });

  test('typed text is valid when no pattern is set', async () => {
    const page = await mount('<shadcn-input></shadcn-input>');

    await type(page, 'hello');

    expect(native(page).value).toBe('hello');
    expect(host(page).checkValidity()).toBe(true);
  });

  test.each([
    ['type="email"', 'nope', 'typeMismatch'],
    ['type="url"', 'nope', 'typeMismatch'],
    ['pattern="[0-9]+"', 'abc', 'patternMismatch'],
    ['minlength="5"', 'ab', 'tooShort'],
    ['type="number" min="10"', '2', 'rangeUnderflow'],
    ['type="number" max="10"', '20', 'rangeOverflow'],
    ['type="number" step="5"', '7', 'stepMismatch'],
    ['type="number"', 'e', 'badInput'],
  ] as const)('%s with %s reports %s', async (attributes, text, flag) => {
    const page = await mount(`<form><shadcn-input name="v" ${attributes}></shadcn-input></form>`);

    await type(page, text);

    expect(host(page).validity[flag]).toBe(true);
    expect(formOf(page).checkValidity()).toBe(false);
  });

  test('a required file input is missing a file', async () => {
    const page = await mount('<form><shadcn-input type="file" name="doc" required></shadcn-input></form>');
    expect(host(page).validity.valueMissing).toBe(true);

    await userEvent.upload(native(page), new File(['x'], 'a.txt'));
    await settle();

    expect(host(page).checkValidity()).toBe(true);
  });

  test('a change to the rules applies without waiting for a render', async () => {
    const page = await mount('<shadcn-input></shadcn-input>');

    host(page).required = true;

    expect(host(page).checkValidity()).toBe(false);
  });

  test('a read-only or disabled input is not validated', async () => {
    const page = await mount('<shadcn-input required readonly></shadcn-input><shadcn-input required disabled></shadcn-input>');

    for (const input of page.querySelectorAll<Input>('shadcn-input')) {
      expect(input.willValidate).toBe(false);
      expect(input.checkValidity()).toBe(true);
    }
  });

  test('setCustomValidity blocks the form until it is cleared', async () => {
    const page = await mount('<form><shadcn-input name="user" value="ada"></shadcn-input></form>');

    host(page).setCustomValidity('That name is taken');
    expect(host(page).validity.customError).toBe(true);
    expect(host(page).validationMessage).toBe('That name is taken');
    expect(formOf(page).checkValidity()).toBe(false);

    host(page).setCustomValidity('');
    expect(formOf(page).checkValidity()).toBe(true);
  });

  test('a submit attempt stops at the input and moves focus to it', async () => {
    const page = await mount(
      '<form><shadcn-input name="q" required></shadcn-input><shadcn-button type="submit">Go</shadcn-button></form>',
    );
    const submit = watchSubmit(page);

    await click(part(get(page, 'shadcn-button'), 'button'));

    expect(submit).not.toHaveBeenCalled();
    expect(deepActiveElement()).toBe(native(page));
  });
});

describe('shadcn-input invalid state', () => {
  const invalid = (page: Element) => [
    host(page).getAttribute('aria-invalid'),
    host(page).hasAttribute('data-invalid'),
    native(page).getAttribute('aria-invalid'),
  ];
  const none = [null, false, null];
  const all = ['true', true, 'true'];

  test('is not shown on load, or by checking from code', async () => {
    const page = await mount('<form><shadcn-input required></shadcn-input></form><button>Elsewhere</button>');

    // Soon after a click, as a script that checks on its own timer would be.
    await click(get(page, 'button'));
    host(page).checkValidity();
    formOf(page).checkValidity();

    expect(invalid(page)).toEqual(none);
  });

  test('is shown once the user has changed the value and left', async () => {
    const page = await mount('<shadcn-input type="email"></shadcn-input><button>Next</button>');
    const plain = getComputedStyle(native(page)).borderColor;

    await type(page, 'ada');
    expect(invalid(page)).toEqual(none);
    await press('{Tab}');

    expect(invalid(page)).toEqual(all);
    for (const animation of native(page).getAnimations()) animation.finish();
    expect(getComputedStyle(native(page)).borderColor).not.toBe(plain);
  });

  test('is not shown for tabbing through', async () => {
    const page = await mount('<shadcn-input required></shadcn-input><button>Next</button>');

    await click(native(page));
    await press('{Tab}');

    expect(invalid(page)).toEqual(none);
  });

  test('is shown after a submit attempt, and clears as the user fixes the value', async () => {
    const page = await mount(
      '<form><shadcn-input name="q" required></shadcn-input><shadcn-button type="submit">Go</shadcn-button></form>',
    );
    watchSubmit(page);

    await click(part(get(page, 'shadcn-button'), 'button'));
    expect(invalid(page)).toEqual(all);

    await type(page, 'a');
    expect(invalid(page)).toEqual(none);
  });

  test.each(['{Enter}', '{Control>}{Enter}{/Control}'])(
    'is shown when "%s" makes a script submit',
    async (keys) => {
      const page = await mount('<form><shadcn-input name="q" required></shadcn-input><input id="other"></form>');
      formOf(page).addEventListener('keydown', (event) => {
        if (event.key === 'Enter') formOf(page).requestSubmit();
      });

      await click(get(page, '#other'));
      await press(keys);

      expect(invalid(page)).toEqual(all);
    },
  );

  test('is shown when Enter submits a form with no button', async () => {
    const page = await mount('<form><shadcn-input required></shadcn-input></form>');

    await type(page, '{Enter}');

    expect(invalid(page)).toEqual(all);
  });

  test('is shown by reportValidity and cleared by a reset', async () => {
    const page = await mount('<form><shadcn-input required></shadcn-input></form>');

    host(page).reportValidity();
    expect(invalid(page)).toEqual(all);

    formOf(page).reset();
    expect(invalid(page)).toEqual(none);
  });

  test('follows aria-invalid when the page sets it', async () => {
    const page = await mount('<shadcn-input aria-invalid="true"></shadcn-input>');
    expect(invalid(page)).toEqual(all);

    host(page).setAttribute('aria-invalid', 'false');
    await settle();
    host(page).required = true;
    host(page).reportValidity();
    expect(invalid(page)).toEqual(['false', false, 'false']);

    host(page).removeAttribute('aria-invalid');
    host(page).reportValidity();
    expect(invalid(page)).toEqual(all);
  });

  test('the deprecated error property still shows it', async () => {
    const page = await mount('<shadcn-input error></shadcn-input>');
    expect(invalid(page)).toEqual(all);

    host(page).error = false;
    await settle();
    expect(invalid(page)).toEqual(none);
  });
});

describe('shadcn-input Enter', () => {
  test('submits the form', async () => {
    const page = await mount(
      '<form><shadcn-input name="q"></shadcn-input><button type="submit">Search</button></form>',
    );
    const submit = watchSubmit(page);

    await type(page, 'shoes{Enter}');

    expect(submit).toHaveBeenCalledOnce();
    expect((submit.mock.calls[0][0] as SubmitEvent).submitter).toBe(get(page, 'button'));
  });

  test('presses a shadcn-button that is the only submit button', async () => {
    const page = await mount(
      `<form><shadcn-input name="q"></shadcn-input><shadcn-input name="r"></shadcn-input>
       <shadcn-button type="submit" name="go" value="1">Search</shadcn-button></form>`,
    );
    const clicks = vi.fn();
    get(page, 'shadcn-button').addEventListener('click', clicks);
    const submit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
      return [...new FormData(formOf(page), event.submitter)];
    });
    formOf(page).addEventListener('submit', submit);

    await type(page, 'x{Enter}', '[name=q]');

    expect(clicks).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledOnce();
    expect(submit.mock.results[0].value).toContainEqual(['go', '1']);
  });

  test('fires change before the form is submitted', async () => {
    const page = await mount('<form><shadcn-input name="q"></shadcn-input></form>');
    const order: string[] = [];
    formOf(page).addEventListener('change', () => order.push('change'));
    formOf(page).addEventListener('submit', (event) => {
      event.preventDefault();
      order.push('submit');
    });

    await type(page, 'x{Enter}');

    expect(order).toEqual(['change', 'submit']);
  });

  test('submits a lone field with no button, but not one of two', async () => {
    const alone = await mount('<form><shadcn-input></shadcn-input></form>');
    const two = await mount('<form><shadcn-input></shadcn-input><input></form>');
    const submitAlone = watchSubmit(alone);
    const submitTwo = watchSubmit(two);

    await type(alone, '{Enter}');
    await type(two, '{Enter}');

    expect(submitAlone).toHaveBeenCalledOnce();
    expect(submitTwo).not.toHaveBeenCalled();
  });

  test.each([
    '<shadcn-button type="submit" disabled>Go</shadcn-button>',
    '<button type="submit" disabled>Go</button>',
  ])('does nothing when the default button is %s', async (button) => {
    const page = await mount(`<form><shadcn-input></shadcn-input>${button}<shadcn-button type="submit">No</shadcn-button></form>`);
    const submit = watchSubmit(page);

    await type(page, '{Enter}');

    expect(submit).not.toHaveBeenCalled();
  });

  test('can be cancelled by a listener further out', async () => {
    const page = await mount('<form><shadcn-input></shadcn-input></form>');
    const submit = watchSubmit(page);
    page.addEventListener('keydown', (event) => event.preventDefault());

    await click(native(page));
    await userEvent.keyboard('{Enter}');
    await settle();

    expect(submit).not.toHaveBeenCalled();
  });

  test('from a native field presses a shadcn-button once', async () => {
    for (const fields of ['<input id="a">', '<input id="a"><input>']) {
      const page = await mount(`<form>${fields}<shadcn-button type="submit">Go</shadcn-button></form>`);
      const submit = watchSubmit(page);

      await click(get(page, '#a'));
      await press('x{Enter}');

      expect(submit, fields).toHaveBeenCalledOnce();
      page.remove();
    }
  });
});

describe('shadcn-input labels and focus', () => {
  test.each([
    ['a native label', '<label for="a">Email</label><shadcn-input id="a"></shadcn-input>', 'label'],
    ['a wrapping label', '<label><span>Email</span><shadcn-input></shadcn-input></label>', 'span'],
    ['a shadcn-label', '<shadcn-label for="a">Email</shadcn-label><shadcn-input id="a"></shadcn-input>', 'shadcn-label'],
    ['a wrapping shadcn-label', '<shadcn-label><span>Email</span><shadcn-input></shadcn-input></shadcn-label>', 'span'],
  ])('clicking %s focuses the input and clicks it once', async (_, markup, target) => {
    const page = await mount(markup);
    const clicks = vi.fn();
    host(page).addEventListener('click', clicks);

    await click(get(page, target));

    expect(deepActiveElement()).toBe(native(page));
    expect(clicks).toHaveBeenCalledOnce();
  });

  test('clicking the label of a disabled input does nothing', async () => {
    const page = await mount('<label for="a">Email</label><shadcn-input id="a" disabled></shadcn-input>');
    const clicks = vi.fn();
    host(page).addEventListener('click', clicks);

    await click(get(page, 'label'));

    expect(hasFocusWithin(host(page))).toBe(false);
    expect(clicks).not.toHaveBeenCalled();
  });

  test('focus() and blur() work on the element', async () => {
    const page = await mount('<shadcn-input></shadcn-input>');

    host(page).focus();
    expect(deepActiveElement()).toBe(native(page));
    expect(host(page).matches(':focus')).toBe(true);

    host(page).blur();
    expect(deepActiveElement()).toBe(document.body);
  });

  test('autofocus takes focus when nothing has it', async () => {
    const page = await mount('<shadcn-input autofocus></shadcn-input>');

    expect(deepActiveElement()).toBe(native(page));
  });

  test('is one tab stop, and none when disabled or given tabindex -1', async () => {
    const page = await mount(
      `<input id="first"><shadcn-input></shadcn-input><shadcn-input disabled></shadcn-input>
       <shadcn-input tabindex="-1"></shadcn-input><input id="last">`,
    );

    get(page, '#first').focus();
    await press('{Tab}');
    expect(deepActiveElement()).toBe(native(page));
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#last'));
  });

  test('gives access to the selection', async () => {
    const page = await mount('<shadcn-input value="selection"></shadcn-input>');
    const input = host(page);

    input.select();
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 9]);

    input.setSelectionRange(1, 3);
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3]);

    input.selectionStart = 2;
    input.selectionEnd = 4;
    expect([native(page).selectionStart, native(page).selectionEnd]).toEqual([2, 4]);
  });
});

describe('shadcn-input events', () => {
  test('native input and change are heard outside, with the new value', async () => {
    const page = await mount('<shadcn-input></shadcn-input><button>Next</button>');
    const heard: string[] = [];
    for (const name of ['input', 'change']) {
      page.addEventListener(name, (event) => heard.push(`${name}:${(event.target as Input).value}`));
    }

    await type(page, 'ab');
    await press('{Tab}');

    expect(heard).toEqual(['input:a', 'input:ab', 'change:ab']);
  });

  test('the deprecated events still fire', async () => {
    const page = await mount('<shadcn-input></shadcn-input><button>Next</button>');
    const heard: string[] = [];
    page.addEventListener('input-focus', () => heard.push('focus'));
    page.addEventListener('input-change', (event) => heard.push((event as CustomEvent<{ value: string }>).detail.value));
    page.addEventListener('input-blur', () => heard.push('blur'));

    await type(page, 'a');
    await press('{Tab}');

    expect(heard).toEqual(['focus', 'a', 'blur']);
  });
});

describe('shadcn-input attributes', () => {
  const optional = [
    'name',
    'placeholder',
    'autocomplete',
    'minlength',
    'maxlength',
    'pattern',
    'min',
    'max',
    'step',
    'accept',
    'list',
    'inputmode',
    'enterkeyhint',
    'spellcheck',
    'autocapitalize',
    'multiple',
    'readonly',
    'required',
    'title',
  ];

  test('absent attributes stay absent on the native input', async () => {
    const page = await mount('<shadcn-input></shadcn-input>');

    expect(optional.filter((name) => native(page).hasAttribute(name))).toEqual([]);
  });

  test('present attributes reach it, and leave with them', async () => {
    const values: Record<string, string> = {
      name: 'n',
      placeholder: 'p',
      autocomplete: 'email',
      minlength: '1',
      maxlength: '9',
      pattern: 'a+',
      min: '1',
      max: '9',
      step: '2',
      accept: '.txt',
      inputmode: 'numeric',
      enterkeyhint: 'search',
      spellcheck: 'false',
      autocapitalize: 'off',
      title: 't',
    };
    const page = await mount('<shadcn-input></shadcn-input>');
    for (const [name, value] of Object.entries(values)) host(page).setAttribute(name, value);
    await settle();

    for (const [name, value] of Object.entries(values)) expect(native(page).getAttribute(name), name).toBe(value);

    for (const name of Object.keys(values)) host(page).removeAttribute(name);
    await settle();

    expect(optional.filter((name) => native(page).hasAttribute(name))).toEqual([]);
  });

  test('list offers the options of a datalist on the page, also ones added later', async () => {
    const page = await mount(
      '<shadcn-input list="fruit"></shadcn-input><datalist id="fruit"><option value="Apple"></option></datalist>',
    );
    const offered = () => [...(native(page).list?.querySelectorAll('option') ?? [])].map((option) => option.value);
    expect(offered()).toEqual(['Apple']);

    get(page, 'datalist').insertAdjacentHTML('beforeend', '<option value="Pear"></option>');
    await settle();

    expect(offered()).toEqual(['Apple', 'Pear']);
  });

  test('keeps what was set before it was in the page', async () => {
    const page = await mount('<form></form>');
    const input = document.createElement('shadcn-input');
    input.name = 'early';
    input.value = 'bird';

    get(page, 'form').append(input);

    expect(data(page)).toEqual([['early', 'bird']]);
    await settle();
    expect(part<HTMLInputElement>(input, 'input').value).toBe('bird');
  });

  test('a value set as the type changes is kept', async () => {
    const page = await mount('<shadcn-input type="number" value="1"></shadcn-input>');

    host(page).type = 'text';
    host(page).value = 'abc';

    expect(host(page).value).toBe('abc');
  });
});

describe('shadcn-input looks', () => {
  test('is 32px high and stays inside its parent', async () => {
    const page = await mount('<div style="width: 200px"><shadcn-input></shadcn-input></div>');
    const box = native(page).getBoundingClientRect();

    expect([box.width, box.height]).toEqual([200, 32]);
  });

  test('has no accessibility violations', async () => {
    const page = await mount(
      `<label for="a">Name</label><shadcn-input id="a" placeholder="Ada"></shadcn-input>
       <label for="b">Off</label><shadcn-input id="b" value="x" disabled></shadcn-input>
       <label for="c">Wrong</label><shadcn-input id="c" aria-invalid="true" value="x"></shadcn-input>
       <label for="d">File</label><shadcn-input id="d" type="file"></shadcn-input>
       <shadcn-input aria-label="Search" type="search"></shadcn-input>`,
    );

    expect(await axeViolations(page)).toEqual([]);
    expect(await accessibleNames(page, 'textbox')).toEqual(['Name', 'Off', 'Wrong']);
  });
});
