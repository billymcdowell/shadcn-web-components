import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  hasFocusWithin,
  isHittable,
  mount,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../button/index.js';
import '../dialog/index.js';
import '../field/index.js';
import '../label/index.js';
import './index.js';
import type { DatePicker } from './index.js';

/** June 2026: the 10th is "today", a Wednesday. A repeated attribute loses to the first. */
const picker = (attributes = '', content = '') =>
  `<shadcn-date-picker ${attributes} name="date" locale="en-US" today="2026-06-10">${content}</shadcn-date-picker>`;

async function setup(attributes = '', content = '') {
  const page = await mount(`<form>${picker(attributes, content)}<button>Save</button></form>`);
  const host = get<DatePicker>(page, 'shadcn-date-picker');
  const form = get<HTMLFormElement>(page, 'form');
  const submit = vi.fn((event: Event) => event.preventDefault());
  form.addEventListener('submit', submit);
  return { page, host, form, submit, data: () => [...new FormData(form)] };
}

const trigger = (host: Element) => part<HTMLButtonElement>(host, 'trigger');
const field = (host: Element) => part<HTMLInputElement>(host, 'input');
const calendarButton = (host: Element) =>
  host.shadowRoot!.querySelector<HTMLElement>('shadcn-input-group-button')!;
const calendar = (host: Element) => host.shadowRoot!.querySelector('shadcn-calendar')!;
const panel = (host: Element) =>
  host.shadowRoot!.querySelector('shadcn-popover-content')!.shadowRoot!.querySelector<HTMLElement>('[part~="content"]')!;
const isShown = (host: Element) => panel(host).matches(':popover-open');

const fullDate = (date: string) =>
  new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

function day(host: Element, date: string): HTMLButtonElement {
  const name = fullDate(date);
  const found = [...calendar(host).shadowRoot!.querySelectorAll<HTMLButtonElement>('[part~="day"]')].filter((each) =>
    each.ariaLabel?.includes(name),
  );
  const own = found.find((each) => !each.part.contains('day-outside')) ?? found[0];
  if (!own) throw new Error(`${date} is not shown`);
  return own;
}

const focusedName = () => (deepActiveElement() as HTMLElement | null)?.ariaLabel ?? '';
const expectFocused = (date: string) =>
  vi.waitFor(() => expect(focusedName()).toContain(fullDate(date)), { timeout: 3000 });

/** Waits until the popover is placed, has stopped moving and has taken focus. */
async function arrived(host: Element): Promise<void> {
  await vi.waitFor(() => {
    const surface = panel(host);
    expect(surface.matches(':popover-open')).toBe(true);
    expect(surface.hasAttribute('data-positioned')).toBe(true);
    expect(surface.getAnimations()).toHaveLength(0);
    expect(focusedName()).not.toBe('');
  });
}

async function closed(host: Element): Promise<void> {
  await vi.waitFor(() => expect(isShown(host)).toBe(false));
  await settle();
}

async function open(host: Element): Promise<void> {
  await click(trigger(host));
  await arrived(host);
}

async function choose(host: Element, date: string): Promise<void> {
  await click(day(host, date));
}

function record(host: Element, name: string) {
  const events: unknown[] = [];
  host.addEventListener(name, (event) => events.push((event as CustomEvent).detail ?? event.type));
  return events;
}

describe('shadcn-date-picker button', () => {
  test('shows the placeholder, then the date as the locale writes it', async () => {
    const { host } = await setup();
    expect(trigger(host).textContent!.trim()).toBe('Pick a date');

    host.value = '2026-06-21';
    await settle();
    expect(trigger(host).textContent!.trim()).toBe('June 21, 2026');

    host.locale = 'de-DE';
    await settle();
    expect(trigger(host).textContent!.trim()).toBe('21. Juni 2026');
  });

  test('is as wide as its field, and has a width of its own in a line of text', async () => {
    const width = (element: Element) => element.getBoundingClientRect().width;
    for (const size of [600, 200]) {
      const page = await mount(`<div style="width: ${size}px"><shadcn-field label="Day">${picker()}</shadcn-field></div>`);
      const host = get(page, 'shadcn-date-picker');
      expect(width(host), `in ${size}px`).toBe(size);
      expect(width(trigger(host)), `in ${size}px`).toBe(size);
    }

    const line = await mount(`<div style="width: 600px">${picker()}${picker('editable')}</div><div style="width: 200px">${picker()}</div>`);
    expect([...line.querySelectorAll('shadcn-date-picker')].map(width)).toEqual([280, 280, 200]);

    const set = await mount(`<div style="width: 600px">${picker('style="width: 150px"')}</div>`);
    expect(width(trigger(get(set, 'shadcn-date-picker')))).toBe(150);
  });

  test('is a combobox that opens a dialog', async () => {
    const { host, page } = await setup('aria-label="Start date"');

    expect(await accessibleNames(page, 'combobox')).toEqual(['Start date']);
    expect(trigger(host).getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger(host).getAttribute('aria-expanded')).toBe('false');

    await open(host);

    expect(trigger(host).getAttribute('aria-expanded')).toBe('true');
    expect(trigger(host).getAttribute('aria-controls')).toBeTruthy();
    expect(await accessibleNames(page, 'dialog')).toEqual(['Choose date']);
  });

  test('has a name of its own when the page gives none', async () => {
    const { page } = await setup('choose-label="Datum wählen"');

    expect(await accessibleNames(page, 'combobox')).toEqual(['Datum wählen']);
  });

  test('opens on the chosen month with focus on the chosen day', async () => {
    const { host } = await setup('value="2027-02-14"');

    await open(host);

    await expectFocused('2027-02-14');
  });

  test('opens on today with nothing chosen, or on the month it was given', async () => {
    const first = await setup();
    await open(first.host);
    await expectFocused('2026-06-10');
    await press('{Escape}');
    await closed(first.host);

    const second = await setup('month="2026-09"');
    await open(second.host);
    await expectFocused('2026-09-01');
  });

  test('forgets where the keyboard was when it opens again', async () => {
    const { host } = await setup('value="2026-06-15"');
    await open(host);
    await press('{PageDown}');
    await expectFocused('2026-07-15');
    await press('{Escape}');
    await closed(host);

    await open(host);

    await expectFocused('2026-06-15');
  });

  test('choosing a day closes it, returns focus and reports the change', async () => {
    const { host, data } = await setup();
    const events: string[] = [];
    for (const name of ['input', 'change', 'date-picker-change']) {
      host.addEventListener(name, () => events.push(`${name} ${host.value}`));
    }
    const legacy = record(host, 'date-picker-change');
    await open(host);

    await choose(host, '2026-06-16');
    await closed(host);

    expect(host.value).toBe('2026-06-16');
    expect(data()).toEqual([['date', '2026-06-16']]);
    expect(events).toEqual(['input 2026-06-16', 'change 2026-06-16', 'date-picker-change 2026-06-16']);
    expect(legacy).toEqual([{ value: '2026-06-16', date: new Date(2026, 5, 16) }]);
    expect(hasFocusWithin(trigger(host))).toBe(true);
    expect(trigger(host).textContent!.trim()).toBe('June 16, 2026');
  });

  test('works from the keyboard alone', async () => {
    const { host } = await setup();

    await press('{Tab}');
    await press('{ArrowDown}');
    await arrived(host);
    await press('{ArrowRight}');
    await press('{Enter}');
    await closed(host);

    expect(host.value).toBe('2026-06-11');
    expect(hasFocusWithin(trigger(host))).toBe(true);

    await press('{Enter}');
    await arrived(host);
    await expectFocused('2026-06-11');
  });

  test('Escape closes it, changes nothing and returns focus', async () => {
    const { host } = await setup('value="2026-06-15"');
    await open(host);
    await press('{ArrowRight}');

    await press('{Escape}');
    await closed(host);

    expect(host.value).toBe('2026-06-15');
    expect(hasFocusWithin(trigger(host))).toBe(true);
  });

  test('pressing the chosen day clears it, unless a date is required', async () => {
    const free = await setup('value="2026-06-15"');
    await open(free.host);
    await choose(free.host, '2026-06-15');
    await closed(free.host);
    expect(free.host.value).toBe('');

    const required = await setup('value="2026-06-15" required');
    const changes = record(required.host, 'change');
    await open(required.host);
    await choose(required.host, '2026-06-15');
    await closed(required.host);
    expect(required.host.value).toBe('2026-06-15');
    expect(changes).toEqual([]);
  });

  test('a press outside closes it and a second press on the button too', async () => {
    const { host, page } = await setup();
    await open(host);
    await click(trigger(host));
    await closed(host);

    await open(host);
    await userEvent.click(get(page, 'button'), { position: { x: 2, y: 2 } });
    await closed(host);
  });

  test('announces opening and closing first, and preventDefault stops it', async () => {
    const { host } = await setup();
    const events = record(host, 'date-picker-open-change');
    const popoverEvents = record(document.body, 'popover-open-change');
    await open(host);
    await press('{Escape}');
    await closed(host);

    expect(events).toEqual([
      { open: true, reason: 'trigger-press' },
      { open: false, reason: 'escape-key' },
    ]);
    expect(popoverEvents, 'the popover inside is its own business').toEqual([]);

    host.addEventListener('date-picker-open-change', (event) => event.preventDefault());
    await click(trigger(host));
    expect(host.open).toBe(false);
    expect(isShown(host)).toBe(false);
  });

  test('a script opens and closes it silently', async () => {
    const { host } = await setup('value="2026-06-15"');
    const events = record(host, 'date-picker-open-change');

    host.open = true;
    await arrived(host);
    await expectFocused('2026-06-15');
    host.open = false;
    await closed(host);

    expect(events).toEqual([]);
  });

  test('the open attribute opens it from the start', async () => {
    const { host } = await setup('open value="2026-06-15"');

    await arrived(host);

    await expectFocused('2026-06-15');
  });

  test('is not clipped by an ancestor', async () => {
    const page = await mount(`<div style="height: 40px; overflow: hidden">${picker()}</div>`);
    const host = get<DatePicker>(page, 'shadcn-date-picker');

    await open(host);

    expect(isHittable(day(host, '2026-06-30'))).toBe(true);
  });

  test('closes before the dialog around it does', async () => {
    const page = await mount(
      `<shadcn-dialog open><shadcn-dialog-content><shadcn-dialog-title>Book</shadcn-dialog-title>${picker()}</shadcn-dialog-content></shadcn-dialog>`,
    );
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    const dialog = get<HTMLElement & { open: boolean }>(page, 'shadcn-dialog');
    await open(host);

    await press('{Escape}');
    await closed(host);

    expect(dialog.open).toBe(true);
    expect(hasFocusWithin(trigger(host))).toBe(true);
  });

  test('disabled and read-only pickers do not open', async () => {
    for (const attribute of ['disabled', 'readonly']) {
      const { host } = await setup(`${attribute} value="2026-06-15"`);
      await userEvent.click(trigger(host), { force: true });
      await settle();
      expect(isShown(host), attribute).toBe(false);
    }
  });

  test('closes if it is disabled while open', async () => {
    const { host } = await setup();
    await open(host);

    host.disabled = true;

    await closed(host);
    expect(host.open).toBe(false);
  });

  test('can be taken away while open', async () => {
    const { host, page } = await setup();
    await open(host);

    host.remove();
    await settle();
    await press('{Escape}');

    expect(page.querySelector('shadcn-date-picker')).toBeNull();
  });

  test('passes its limits to the calendar', async () => {
    const { host } = await setup('min="2026-06-05" max="2026-06-25" disabled-dates="2026-06-12"');
    host.isDateDisabled = (date) => date === '2026-06-18';
    await open(host);

    for (const date of ['2026-06-04', '2026-06-26', '2026-06-12', '2026-06-18']) {
      expect(day(host, date).getAttribute('aria-disabled'), date).toBe('true');
    }
    expect(day(host, '2026-06-05').hasAttribute('aria-disabled')).toBe(false);
  });

  test('takes presets beside the calendar, and a press on one is a choice', async () => {
    const { host, data } = await setup(
      '',
      '<div slot="presets"><button type="button" data-value="2026-07-04">Holiday</button></div>',
    );
    const changes = record(host, 'change');
    await open(host);
    const preset = get(host, 'button');
    expect(preset.getBoundingClientRect().right).toBeLessThanOrEqual(
      calendar(host).getBoundingClientRect().left + 1,
    );

    await click(preset);
    await closed(host);

    expect(data()).toEqual([['date', '2026-07-04']]);
    expect(changes).toEqual(['change']);
  });

  test('a preset inside a label is chosen and the picker stays closed', async () => {
    const page = await mount(
      `<label>Due ${picker('', '<button slot="presets" type="button" data-value="2026-07-04">Holiday</button>')}</label>`,
    );
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    trigger(host).focus();
    await press('{Enter}');
    await arrived(host);

    await userEvent.click(get(host, 'button'));
    await closed(host);

    expect(host.value).toBe('2026-07-04');
    expect(isShown(host)).toBe(false);
  });

  test.each(['', 'label'])('a link and a submit button in the footer still work %s', async (around) => {
    const content = `<div slot="footer"><a href="#terms">Terms</a><button type="submit">Book</button></div>`;
    const inner = around ? `<label>Stay ${picker('', content)}</label>` : picker('', content);
    const page = await mount(`<form>${inner}</form>`);
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    const submit = vi.fn((event: Event) => event.preventDefault());
    get(page, 'form').addEventListener('submit', submit);
    const followed: boolean[] = [];
    get(page, 'a').addEventListener('click', (event) => {
      // Read once everything on the way has had its say, then keep the test page where it is.
      setTimeout(() => event.preventDefault());
      window.addEventListener('click', () => followed.push(!event.defaultPrevented), { once: true });
    });
    trigger(host).focus();
    await press('{Enter}');
    await arrived(host);

    await userEvent.click(get(host, 'a'));
    await settle();
    expect(followed).toEqual([true]);

    await userEvent.click(get(host, 'button'));
    await settle();
    expect(submit).toHaveBeenCalledOnce();
  });

  test('a preset the page handles itself only has to set the value', async () => {
    const { host } = await setup('', '<button slot="presets" type="button">Soon</button>');
    const button = get(host, 'button');
    button.addEventListener('click', () => (host.value = '2026-08-03'));
    await open(host);

    await click(button);

    expect(isShown(host)).toBe(true);
    await vi.waitFor(() => expect(day(host, '2026-08-03').part.contains('day-selected')).toBe(true));
  });

  test('passes axe closed and open, in light and dark', async () => {
    const { page, host } = await setup('value="2026-06-15" aria-label="Start date"');
    expect(await axeViolations(page)).toEqual([]);

    await open(host);

    expect(await axeViolations(page)).toEqual([]);
  });

  test('follows the reading direction', async () => {
    // Away from the edges, where the popover would turn round to stay in view.
    const page = await mount(`<div dir="rtl" style="padding-inline: 2rem">${picker('value="2026-06-15"')}</div>`);
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    await open(host);

    await press('{ArrowLeft}');

    await expectFocused('2026-06-16');
    const [panelBox, triggerBox] = [panel(host), trigger(host)].map((each) => each.getBoundingClientRect());
    expect(Math.abs(panelBox.right - triggerBox.right)).toBeLessThan(2);
  });
});

describe('shadcn-date-picker range', () => {
  test('stays open until the range is complete, then submits it as an interval', async () => {
    const { host, data, form } = await setup('mode="range"');
    const events: string[] = [];
    for (const name of ['input', 'change']) host.addEventListener(name, () => events.push(`${name} ${host.value}`));
    await open(host);

    await choose(host, '2026-06-08');
    expect(isShown(host)).toBe(true);
    expect(data()).toEqual([['date', '']]);
    expect(events).toEqual(['input 2026-06-08']);
    expect(host.hasAttribute('aria-invalid')).toBe(false);

    await press('{ArrowRight}');
    expect(host.hasAttribute('aria-invalid'), 'not while still choosing').toBe(false);
    await choose(host, '2026-06-12');
    await closed(host);

    expect(data()).toEqual([['date', '2026-06-08/2026-06-12']]);
    expect(events).toEqual([
      'input 2026-06-08',
      'input 2026-06-08/2026-06-12',
      'change 2026-06-08/2026-06-12',
    ]);
    expect(host.range).toEqual({ from: '2026-06-08', to: '2026-06-12' });
    expect(trigger(host).textContent!.trim().replace(/\s+/g, ' ')).toBe('Jun 8 – 12, 2026');
    expect(form.checkValidity()).toBe(true);
    expect(hasFocusWithin(trigger(host))).toBe(true);
  });

  test('a range left half chosen is invalid', async () => {
    const { host, form } = await setup('mode="range"');
    const changes = record(host, 'change');
    await open(host);
    await choose(host, '2026-06-08');

    await press('{Escape}');
    await closed(host);

    expect(changes).toEqual(['change']);
    expect(form.checkValidity()).toBe(false);
    expect(host.validationMessage).toBe('Choose an end date.');
    expect(host.getAttribute('aria-invalid')).toBe('true');
    expect(trigger(host).textContent!.trim()).toBe('Jun 8, 2026');
  });

  test('shows two months', async () => {
    const { host } = await setup('mode="range" value="2026-06-08/2026-06-12"');
    await open(host);

    expect(calendar(host).shadowRoot!.querySelectorAll('[role="grid"]')).toHaveLength(2);
    await expectFocused('2026-06-08');
  });

  test('keeps min-days and max-days, from the calendar and from a script', async () => {
    const { host, form } = await setup('mode="range" min-days="3" max-days="5"');
    host.value = '2026-06-08/2026-06-09';
    await settle();
    expect(form.checkValidity()).toBe(false);
    expect(host.validationMessage).toBe('Choose a range of a different length.');

    host.value = '2026-06-08/2026-06-10';
    expect(form.checkValidity()).toBe(true);
    host.value = '2026-06-12/2026-06-10';
    expect(form.checkValidity(), 'backwards').toBe(false);
  });
});

describe('shadcn-date-picker validation and forms', () => {
  test('required blocks submission until a date is chosen', async () => {
    const { host, page, submit } = await setup('required');
    const native = document.createElement('input');
    native.type = 'date';
    native.required = true;

    await click(get(page, 'button'));
    expect(submit).not.toHaveBeenCalled();
    expect(host.validity.valueMissing).toBe(true);
    expect(host.validationMessage).toBe(native.validationMessage);
    expect(host.getAttribute('aria-invalid')).toBe('true');
    await press('{Escape}');

    await open(host);
    await choose(host, '2026-06-12');
    await closed(host);
    await click(get(page, 'button'));

    expect(submit).toHaveBeenCalledTimes(1);
    expect(host.hasAttribute('aria-invalid')).toBe(false);
  });

  test('min and max are checked as a date field checks them', async () => {
    const { host } = await setup('min="2026-06-10" max="2026-06-20"');

    host.value = '2026-06-09';
    expect(host.validity.rangeUnderflow).toBe(true);
    expect(host.validationMessage).not.toBe('');
    host.value = '2026-06-21';
    expect(host.validity.rangeOverflow).toBe(true);
    expect(host.validationMessage).not.toBe('');
    host.value = '2026-06-20';
    expect(host.validity.valid).toBe(true);
  });

  test('a day that cannot be chosen is not valid either', async () => {
    const { host } = await setup('disabled-days-of-week="0 6"');

    host.value = '2026-06-13';

    expect(host.validity.customError).toBe(true);
    expect(host.validationMessage).toBe('That date is not available.');
  });

  test('a value that is not a date is refused and not submitted', async () => {
    const { host, data } = await setup();

    host.value = '2026-02-30';

    expect(host.validity.badInput).toBe(true);
    expect(data()).toEqual([['date', '']]);
    expect(trigger(host).textContent!.trim()).toBe('Pick a date');
  });

  test('setCustomValidity marks and blocks it', async () => {
    const { host, form } = await setup('value="2026-06-12"');

    host.setCustomValidity('Taken');
    expect(form.checkValidity()).toBe(false);
    expect(host.validationMessage).toBe('Taken');
    host.setCustomValidity('');
    expect(form.checkValidity()).toBe(true);
  });

  test('read-only keeps its value in the form and is not validated', async () => {
    const { host, data, form } = await setup('readonly required min="2027-01-01" value="2026-06-12"');

    expect(data()).toEqual([['date', '2026-06-12']]);
    expect(host.willValidate).toBe(false);
    expect(form.checkValidity()).toBe(true);
  });

  test('disabled, by itself or a fieldset, is left out', async () => {
    const own = await setup('disabled value="2026-06-12"');
    expect(own.data()).toEqual([]);

    const page = await mount(`<form><fieldset disabled>${picker('value="2026-06-12"')}</fieldset></form>`);
    expect([...new FormData(get<HTMLFormElement>(page, 'form'))]).toEqual([]);
    expect(trigger(get(page, 'shadcn-date-picker')).disabled).toBe(true);
    expect(get(page, 'shadcn-date-picker').hasAttribute('disabled')).toBe(false);
  });

  test('a form reset goes back to the value attribute, and the value is not written back', async () => {
    const { host, form, data } = await setup('value="2026-06-12"');
    await open(host);
    await choose(host, '2026-06-16');
    await closed(host);
    expect(host.getAttribute('value')).toBe('2026-06-12');

    form.reset();
    await settle();

    expect(host.value).toBe('2026-06-12');
    expect(data()).toEqual([['date', '2026-06-12']]);
    expect(trigger(host).textContent!.trim()).toBe('June 12, 2026');
  });

  test('takes back the state the browser saved', async () => {
    const { host, data } = await setup();

    (host as DatePicker & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('2026-06-18');

    expect(data()).toEqual([['date', '2026-06-18']]);
  });
});

describe('shadcn-date-picker names', () => {
  test('a shadcn-field names and describes it, and shows its error', async () => {
    const page = await mount(
      `<shadcn-field label="Start date" helper="When you arrive">${picker('value="2026-06-12"')}</shadcn-field>`,
    );
    const host = get<DatePicker>(page, 'shadcn-date-picker');

    const [node] = (await accessibleNodes(page)).filter((each) => each.role === 'combobox');
    expect(node).toMatchObject({ name: 'Start date', description: 'When you arrive' });

    get(page, 'shadcn-field').setAttribute('error', 'Too soon');
    await settle();
    const [after] = (await accessibleNodes(page)).filter((each) => each.role === 'combobox');
    expect(after.description).toBe('Too soon');
    expect(trigger(host).textContent!.trim()).toBe('June 12, 2026');
  });

  test.each([
    ['a label element', '<label for="when">Arrival</label>'],
    ['a shadcn-label', '<shadcn-label for="when">Arrival</shadcn-label>'],
  ])('%s names it, and a press on the label opens it', async (_, label) => {
    const page = await mount(`${label}${picker('id="when"')}`);
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    expect(await accessibleNames(page, 'combobox')).toEqual(['Arrival']);

    await click(page.firstElementChild!);

    await arrived(host);
  });

  test('presses inside the popover do not come back through a label around it', async () => {
    const page = await mount(`<label>Arrival ${picker('mode="range"')}</label>`);
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    // By keyboard: the label and the button share a name, which the click helper cannot tell apart.
    trigger(host).focus();
    await press('{Enter}');
    await arrived(host);

    await choose(host, '2026-06-08');
    expect(isShown(host)).toBe(true);
    await userEvent.click(panel(host), { position: { x: 4, y: 4 } });
    await settle();
    expect(isShown(host)).toBe(true);
    await choose(host, '2026-06-12');
    await closed(host);

    expect(host.value).toBe('2026-06-08/2026-06-12');
  });

  test('a press inside the popover does not reach a shadcn-label around it', async () => {
    const page = await mount(`<shadcn-label>Arrival ${picker()}</shadcn-label>`);
    const host = get<DatePicker>(page, 'shadcn-date-picker');
    await open(host);

    await userEvent.click(panel(host), { position: { x: 4, y: 4 } });
    await settle();

    expect(isShown(host)).toBe(true);
  });
});

describe('shadcn-date-picker with a text field', () => {
  async function type(host: DatePicker, text: string) {
    await click(field(host));
    await press(text);
  }

  test('is a text field named by its label, with a button for the calendar', async () => {
    const page = await mount(`<shadcn-field label="Birthday">${picker('editable')}</shadcn-field>`);

    expect(await accessibleNames(page, 'textbox')).toEqual(['Birthday']);
    expect(await accessibleNames(page, 'button')).toEqual(['Choose date']);
  });

  test('reads what is typed as the locale writes it', async () => {
    const { host, data } = await setup('editable');
    const inputs = record(host, 'input');
    const changes = record(host, 'change');

    await type(host, '7/4/2026');
    expect(host.value).toBe('2026-07-04');
    expect(data()).toEqual([['date', '2026-07-04']]);
    expect(inputs.length).toBeGreaterThan(0);

    await press('{Tab}');
    expect(changes.length).toBe(1);
    expect(field(host).value).toBe('7/4/2026');
  });

  test('refuses what is not a date, says why and keeps the text', async () => {
    const { host, data, form, submit } = await setup('editable');

    await type(host, 'next week');
    await press('{Enter}');

    expect(submit).not.toHaveBeenCalled();
    expect(host.value).toBe('');
    expect(data()).toEqual([['date', '']]);
    expect(host.validity.badInput).toBe(true);
    expect(host.validationMessage).toBe('Enter a date such as 12/31/2026.');
    expect(host.getAttribute('aria-invalid')).toBe('true');
    expect(field(host).value).toBe('next week');
    expect(form.checkValidity()).toBe(false);
  });

  test('its message can be set', async () => {
    const { host } = await setup('editable invalid-message="Ungültig"');

    await type(host, 'x');

    expect(host.validationMessage).toBe('Ungültig');
  });

  test('Enter submits a date, as it does in a field', async () => {
    const { host, submit } = await setup('editable');

    await type(host, 'June 21, 2026');
    await press('{Enter}');

    await vi.waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(host.value).toBe('2026-06-21');
  });

  test('a chosen day is written into the field, and focus returns to the button', async () => {
    const { host } = await setup('editable value="2026-06-12"');
    expect(field(host).value).toBe('June 12, 2026');

    await click(calendarButton(host));
    await arrived(host);
    await expectFocused('2026-06-12');
    await choose(host, '2026-06-16');
    await closed(host);

    expect(field(host).value).toBe('June 16, 2026');
    expect(hasFocusWithin(calendarButton(host))).toBe(true);
  });

  test('the calendar opens on what was typed', async () => {
    const { host } = await setup('editable');
    await type(host, '3/9/2027');

    await click(calendarButton(host));
    await arrived(host);

    await expectFocused('2027-03-09');
  });

  test('ArrowDown opens the calendar, and Escape comes back to the field', async () => {
    const { host } = await setup('editable');
    await type(host, '6/15/2026');

    await press('{ArrowDown}');
    await arrived(host);
    await expectFocused('2026-06-15');
    await press('{Escape}');
    await closed(host);

    expect(hasFocusWithin(field(host))).toBe(true);
    expect(field(host).value).toBe('6/15/2026');
  });

  test('a reset and a script set the text too', async () => {
    const { host, form } = await setup('editable value="2026-06-12"');
    await type(host, 'x');

    form.reset();
    expect(field(host).value).toBe('June 12, 2026');
    host.value = '2026-12-31';
    expect(field(host).value).toBe('December 31, 2026');
    host.value = '';
    expect(field(host).value).toBe('');
  });

  test('keeps refused text for the browser to restore', async () => {
    const { host } = await setup('editable');

    (host as DatePicker & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('12 Nevember');

    expect(field(host).value).toBe('12 Nevember');
    expect(host.value).toBe('');
  });

  test('checks required, min and max', async () => {
    const { host } = await setup('editable required min="2026-06-10"');
    expect(host.validity.valueMissing).toBe(true);

    await type(host, '6/1/2026');
    expect(host.validity.rangeUnderflow).toBe(true);
  });

  test('disabled and read-only disable or lock both parts', async () => {
    const disabled = await setup('editable disabled');
    expect(field(disabled.host).disabled).toBe(true);
    expect(await accessibleNodes(disabled.page)).toContainEqual(
      expect.objectContaining({ role: 'button', name: 'Choose date', disabled: true }),
    );

    const locked = await setup('editable readonly value="2026-06-12"');
    expect(field(locked.host).readOnly).toBe(true);
    await userEvent.click(calendarButton(locked.host), { force: true });
    await settle();
    expect(isShown(locked.host)).toBe(false);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(`<shadcn-field label="Birthday">${picker('editable value="2026-06-12"')}</shadcn-field>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
