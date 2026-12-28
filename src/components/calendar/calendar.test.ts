import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
  axeViolations,
  click,
  deepActiveElement,
  get,
  mount,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import './index.js';
import type { Calendar, CalendarMonthChangeDetail, CalendarValueChangeDetail } from './index.js';
import { firstDayFromTable, firstDayOfWeek } from './locale.js';

/** June 2026 starts on a Monday; the 21st is a Sunday. A repeated attribute loses to the first. */
const calendar = (attributes = '') =>
  `<shadcn-calendar ${attributes} locale="en-US" month="2026-06" today="2026-06-10"></shadcn-calendar>`;

async function setup(attributes = '') {
  const page = await mount(calendar(attributes));
  return get<Calendar>(page, 'shadcn-calendar');
}

const all = <T extends Element = HTMLElement>(host: Element, selector: string) => [
  ...host.shadowRoot!.querySelectorAll<T>(selector),
];

const fullDate = (date: string, locale = 'en-US') =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

/** A day's button, the one in its own month. */
function day(host: Element, date: string): HTMLButtonElement {
  const name = fullDate(date);
  const found = all<HTMLButtonElement>(host, '[part~="day"]').filter((each) => each.ariaLabel?.includes(name));
  const own = found.find((each) => !each.part.contains('day-outside')) ?? found[0];
  if (!own) throw new Error(`${date} is not shown`);
  return own;
}

const shows = (host: Element, date: string) =>
  all(host, '[part~="day"]').some((each) => each.ariaLabel?.includes(fullDate(date)));

const hasPart = (host: Element, date: string, name: string) => day(host, date).part.contains(name);
const captions = (host: Element) => all(host, '[part~="caption"]').map((each) => each.textContent!.trim());
const tabStops = (host: Element) => all(host, '[part~="day"][tabindex="0"]');
const focusedName = () => (deepActiveElement() as HTMLElement | null)?.ariaLabel ?? '';
const expectFocused = (date: string) => expect(focusedName()).toContain(fullDate(date));
const rows = (host: Element) => all(host, '[part~="week"]');
const navButton = (host: Element, name: 'previous' | 'next') => all(host, `[part~="${name}"]`)[0];

function record(host: Element, name: string) {
  const events: unknown[] = [];
  host.addEventListener(name, (event) => events.push((event as CustomEvent).detail));
  return events;
}

/** A press on a day that says it is disabled, which a plain click would wait out. */
async function forceClick(element: Element) {
  await userEvent.click(element, { force: true });
  await settle();
}

describe('shadcn-calendar grid', () => {
  test('is a grid named by its month, with the weekdays as column headers', async () => {
    const host = await setup();

    expect(captions(host)).toEqual(['June 2026']);
    expect(await accessibleNames(host.parentElement!, 'grid')).toEqual(['June 2026']);
    expect(await accessibleNames(host.parentElement!, 'columnheader')).toEqual([
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
    expect(rows(host)).toHaveLength(5);
    expect(await accessibleNames(host.parentElement!, 'group')).toContain('June 2026');
  });

  test('names each day with its full date, today and the chosen one saying so', async () => {
    const host = await setup('value="2026-06-21"');

    const names = await accessibleNames(host.parentElement!, 'button');
    expect(names).toContain('Monday, June 1, 2026');
    expect(names).toContain('Today, Wednesday, June 10, 2026');
    expect(names).toContain('Sunday, June 21, 2026, selected');
    expect(names).toContain('Previous month');
    expect(names).toContain('Next month');

    const cells = (await accessibleNodes(host.parentElement!)).filter((node) => node.role === 'gridcell');
    expect(cells.filter((cell) => cell.selected).map((cell) => cell.name)).toEqual([expect.stringContaining('21')]);
  });

  test('has one day in the Tab order: the chosen one, else today, else the first that can be chosen', async () => {
    const chosen = await setup('value="2026-06-21"');
    expect(tabStops(chosen)).toEqual([day(chosen, '2026-06-21')]);

    const current = await setup();
    expect(tabStops(current)).toEqual([day(current, '2026-06-10')]);

    const later = await setup('month="2026-08" min="2026-08-05"');
    expect(tabStops(later)).toEqual([day(later, '2026-08-05')]);
  });

  test('the month and value it was given decide what it shows', async () => {
    const page = await mount(
      '<shadcn-calendar locale="en-US" value="2024-02-10"></shadcn-calendar>' +
        '<shadcn-calendar locale="en-US" today="2031-05-05"></shadcn-calendar>',
    );
    const [fromValue, fromToday] = [...page.querySelectorAll<Calendar>('shadcn-calendar')];

    expect(captions(fromValue)).toEqual(['February 2024']);
    expect(fromValue.month).toBe('2024-02');
    expect(captions(fromToday)).toEqual(['May 2031']);

    fromValue.value = '2025-03-01';
    await settle();
    expect(captions(fromValue), 'follows the value until the user moves').toEqual(['March 2025']);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(
      calendar('value="2026-06-21" disabled-dates="2026-06-12 2026-06-10"') +
        calendar('mode="range" value="2026-06-08/2026-06-17" show-week-number caption-layout="dropdown"') +
        calendar('mode="multiple" value="2026-06-02 2026-06-04" min="2026-06-02" max="2026-06-28"'),
    );

    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-calendar single mode', () => {
  test('a press chooses a day, saying so before and after', async () => {
    const host = await setup();
    const before: [CalendarValueChangeDetail, string][] = [];
    host.addEventListener('calendar-value-change', (event) =>
      before.push([(event as CustomEvent<CalendarValueChangeDetail>).detail, host.value]),
    );
    const after = record(document.body, 'calendar-change');

    await click(day(host, '2026-06-16'));

    expect(host.value).toBe('2026-06-16');
    expect(host.getAttribute('value')).toBe('2026-06-16');
    expect(before).toEqual([[{ value: '2026-06-16', date: '2026-06-16' }, '']]);
    expect(after).toEqual([{ value: '2026-06-16', date: new Date(2026, 5, 16) }]);
    expect(hasPart(host, '2026-06-16', 'day-selected')).toBe(true);
    expectFocused('2026-06-16');
  });

  test('preventDefault keeps the choice as it was', async () => {
    const host = await setup('value="2026-06-04"');
    host.addEventListener('calendar-value-change', (event) => event.preventDefault());
    const after = record(host, 'calendar-change');

    await click(day(host, '2026-06-16'));

    expect(host.value).toBe('2026-06-04');
    expect(after).toEqual([]);
  });

  test('choosing the chosen day again clears it, unless one is required', async () => {
    const host = await setup('value="2026-06-16"');
    await click(day(host, '2026-06-16'));
    expect(host.value).toBe('');

    const required = await setup('value="2026-06-16" required');
    const changes = record(required, 'calendar-value-change');
    await click(day(required, '2026-06-16'));
    expect(required.value).toBe('2026-06-16');
    expect(changes).toEqual([]);
  });

  test('a script changing it fires nothing', async () => {
    const host = await setup();
    const events = [
      record(host, 'calendar-value-change'),
      record(host, 'calendar-change'),
      record(host, 'calendar-month-change'),
    ];

    host.value = '2026-06-05';
    host.month = '2026-09';
    await settle();

    expect(captions(host)).toEqual(['September 2026']);
    expect(events).toEqual([[], [], []]);
  });

  test('a disabled calendar chooses and moves nothing', async () => {
    const host = await setup('value="2026-06-04" disabled');

    await forceClick(day(host, '2026-06-16'));
    await forceClick(navButton(host, 'next'));

    expect(host.value).toBe('2026-06-04');
    expect(captions(host)).toEqual(['June 2026']);
  });
});

describe('shadcn-calendar multiple mode', () => {
  test('days are added and taken away, written as a list', async () => {
    const host = await setup('mode="multiple" value="2026-06-09"');

    await click(day(host, '2026-06-03'));
    expect(host.value).toBe('2026-06-03 2026-06-09');
    expect(host.getAttribute('value')).toBe('2026-06-03 2026-06-09');
    expect(host.dates).toEqual(['2026-06-03', '2026-06-09']);

    await click(day(host, '2026-06-09'));
    expect(host.value).toBe('2026-06-03');
    expect(captions(host)).toEqual(['June 2026']);
  });

  test('can be set as a list from a script, and says it takes several', async () => {
    const host = await setup('mode="multiple"');

    host.dates = ['2026-06-20', '2026-06-02'];
    await settle();

    expect(host.value).toBe('2026-06-02 2026-06-20');
    expect(hasPart(host, '2026-06-02', 'day-selected')).toBe(true);
    expect(hasPart(host, '2026-06-20', 'day-selected')).toBe(true);
    expect(all(host, '[role="grid"]')[0].getAttribute('aria-multiselectable')).toBe('true');
  });

  test('required keeps the last one', async () => {
    const host = await setup('mode="multiple" value="2026-06-09" required');

    await click(day(host, '2026-06-09'));

    expect(host.value).toBe('2026-06-09');
  });
});

describe('shadcn-calendar range mode', () => {
  test('the first press starts a range and the second ends it', async () => {
    const host = await setup('mode="range"');

    await click(day(host, '2026-06-08'));
    expect(host.value).toBe('2026-06-08');
    expect(host.range).toEqual({ from: '2026-06-08' });

    await click(day(host, '2026-06-12'));
    expect(host.value).toBe('2026-06-08/2026-06-12');
    expect(host.range).toEqual({ from: '2026-06-08', to: '2026-06-12' });
    expect(hasPart(host, '2026-06-08', 'day-range-start')).toBe(true);
    expect(hasPart(host, '2026-06-10', 'day-range-middle')).toBe(true);
    expect(hasPart(host, '2026-06-12', 'day-range-end')).toBe(true);
    for (const date of ['2026-06-08', '2026-06-10', '2026-06-12']) {
      expect(day(host, date).ariaLabel).toContain('selected');
    }
    expect(day(host, '2026-06-13').ariaLabel).not.toContain('selected');
  });

  test('draws the ends in the primary colour and the middle muted', async () => {
    const host = await setup('mode="range" value="2026-06-08/2026-06-12"');
    const look = (date: string) => getComputedStyle(day(host, date)).backgroundColor;

    expect(look('2026-06-08')).toBe(look('2026-06-12'));
    expect(look('2026-06-10')).not.toBe(look('2026-06-08'));
    expect(look('2026-06-10')).not.toBe(look('2026-06-15'));
  });

  test('an earlier second day becomes the start, and a third press starts again', async () => {
    const host = await setup('mode="range"');

    await click(day(host, '2026-06-12'));
    await click(day(host, '2026-06-08'));
    expect(host.value).toBe('2026-06-08/2026-06-12');

    await click(day(host, '2026-06-20'));
    expect(host.value).toBe('2026-06-20');
  });

  test('the start pressed twice is a range of one day', async () => {
    const host = await setup('mode="range"');

    await click(day(host, '2026-06-12'));
    await click(day(host, '2026-06-12'));

    expect(host.value).toBe('2026-06-12/2026-06-12');
  });

  test('a range shorter than min-days or longer than max-days starts again from the second day', async () => {
    const host = await setup('mode="range" min-days="3" max-days="5"');

    await click(day(host, '2026-06-08'));
    await click(day(host, '2026-06-09'));
    expect(host.value).toBe('2026-06-09');

    await click(day(host, '2026-06-20'));
    expect(host.value).toBe('2026-06-20');

    await click(day(host, '2026-06-22'));
    expect(host.value).toBe('2026-06-20/2026-06-22');
  });

  test('exclude-disabled does not let a range run over a disabled day', async () => {
    const host = await setup('mode="range" disabled-dates="2026-06-10" exclude-disabled');

    await click(day(host, '2026-06-08'));
    await click(day(host, '2026-06-12'));

    expect(host.value).toBe('2026-06-12');
  });

  test('takes a range from a script', async () => {
    const host = await setup('mode="range"');

    host.range = { from: '2026-06-02', to: '2026-06-04' };
    await settle();

    expect(host.value).toBe('2026-06-02/2026-06-04');
    expect(hasPart(host, '2026-06-03', 'day-range-middle')).toBe(true);
  });
});

describe('shadcn-calendar keyboard', () => {
  async function at(date: string, attributes = '') {
    const host = await setup(`month="${date.slice(0, 7)}" value="${date}" ${attributes}`);
    host.focus();
    await settle();
    expectFocused(date);
    return host;
  }

  test('arrows move by day and week, Home and End to the ends of the week', async () => {
    await at('2026-06-17');

    for (const [key, date] of [
      ['{ArrowRight}', '2026-06-18'],
      ['{ArrowDown}', '2026-06-25'],
      ['{ArrowLeft}', '2026-06-24'],
      ['{ArrowUp}', '2026-06-17'],
      ['{Home}', '2026-06-14'],
      ['{End}', '2026-06-20'],
    ]) {
      await press(key);
      expectFocused(date);
    }
  });

  test('Home and End follow the first day of the week', async () => {
    await at('2026-06-17', 'week-starts-on="1"');

    await press('{Home}');
    expectFocused('2026-06-15');
    await press('{End}');
    expectFocused('2026-06-21');
  });

  test('Page Up and Page Down move by month, and with Shift by year', async () => {
    const host = await at('2026-03-31');

    await press('{PageDown}');
    expectFocused('2026-04-30');
    await press('{PageUp}');
    expectFocused('2026-03-30');
    await press('{Shift>}{PageDown}{/Shift}');
    expectFocused('2027-03-30');
    expect(captions(host)).toEqual(['March 2027']);
    await press('{Shift>}{PageUp}{/Shift}');
    expectFocused('2026-03-30');
  });

  test('moving past the edge changes the month, keeps focus and announces the heading', async () => {
    const host = await at('2026-06-30');
    const events = record(host, 'calendar-month-change');
    const status = all(host, '[role="status"]')[0];
    expect(status.textContent!.trim()).toBe('June 2026');

    await press('{ArrowRight}');

    expectFocused('2026-07-01');
    expect(captions(host)).toEqual(['July 2026']);
    expect(status.textContent!.trim()).toBe('July 2026');
    expect(events).toEqual([{ month: '2026-07', date: new Date(2026, 6, 1) }]);
    expect(tabStops(host)).toEqual([day(host, '2026-07-01')]);
    expect(host.value).toBe('2026-06-30');
  });

  test('preventDefault on the month change keeps the month and the focus', async () => {
    const host = await at('2026-06-30');
    host.addEventListener('calendar-month-change', (event) => event.preventDefault());

    await press('{ArrowRight}');

    expectFocused('2026-06-30');
    expect(captions(host)).toEqual(['June 2026']);
  });

  test('Enter and Space choose the focused day', async () => {
    const host = await at('2026-06-17', 'mode="multiple"');

    await press('{ArrowRight}');
    await press('{Enter}');
    await press('{ArrowRight}');
    await press(' ');

    expect(host.value).toBe('2026-06-17 2026-06-18 2026-06-19');
  });

  test('left and right follow the reading direction', async () => {
    const page = await mount(`<div dir="rtl">${calendar('value="2026-06-17"')}</div>`);
    const host = get<Calendar>(page, 'shadcn-calendar');
    host.focus();
    await settle();

    await press('{ArrowLeft}');
    expectFocused('2026-06-18');
    await press('{ArrowRight}');
    expectFocused('2026-06-17');
    // The week runs from the right, and Home still goes to its first day.
    await press('{Home}');
    expectFocused('2026-06-14');
  });

  test('disabled days are passed over', async () => {
    await at('2026-06-09', 'disabled-dates="2026-06-10 2026-06-11 2026-06-16" disabled-days-of-week="0"');

    await press('{ArrowRight}');
    expectFocused('2026-06-12');
    await press('{ArrowLeft}');
    expectFocused('2026-06-09');
    await press('{ArrowDown}');
    expectFocused('2026-06-23');
    await press('{Home}');
    expectFocused('2026-06-22');
  });

  test('focus stays where nothing further can be chosen', async () => {
    const host = await at('2026-06-10', 'min="2026-06-10" max="2026-06-12"');

    await press('{ArrowLeft}');
    await press('{ArrowUp}');
    await press('{PageUp}');
    expectFocused('2026-06-10');
    await press('{PageDown}');
    expectFocused('2026-06-12');
    await press('{ArrowRight}');
    expectFocused('2026-06-12');
    expect(captions(host)).toEqual(['June 2026']);
  });

  test('a month key that lands on a disabled day goes to the nearest one that is not', async () => {
    await at('2026-06-15', 'disabled-dates="2026-07-15 2026-07-16"');

    await press('{PageDown}');

    expectFocused('2026-07-14');
  });

  test('Tab leaves the grid from its one stop', async () => {
    const page = await mount(`${calendar('value="2026-06-17"')}<button>After</button>`);
    get<Calendar>(page, 'shadcn-calendar').focus();
    await settle();

    await press('{ArrowRight}');
    await press('{Tab}');

    expect(deepActiveElement()).toBe(get(page, 'button'));
    await press('{Shift>}{Tab}{/Shift}');
    expectFocused('2026-06-18');
  });
});

describe('shadcn-calendar limits', () => {
  test('days outside min and max, listed, on a weekday or refused by a function cannot be chosen', async () => {
    const host = await setup(
      'min="2026-06-03" max="2026-06-26" disabled-dates="2026-06-09,2026-06-11" disabled-days-of-week="0 6"',
    );
    host.isDateDisabled = (date) => date === '2026-06-17';
    await settle();
    const changes = record(host, 'calendar-value-change');

    for (const date of ['2026-06-02', '2026-06-29', '2026-06-09', '2026-06-13', '2026-06-17']) {
      expect(day(host, date).getAttribute('aria-disabled'), date).toBe('true');
      await forceClick(day(host, date));
    }

    expect(host.value).toBe('');
    expect(changes).toEqual([]);
    const disabled = (await accessibleNodes(host.parentElement!)).filter(
      (node) => node.role === 'button' && node.disabled,
    );
    expect(disabled.map((node) => node.name)).toContain('Tuesday, June 9, 2026');
  });

  test('the arrows stop at the months of min and max, and keep focus', async () => {
    const host = await setup('min="2026-05-15" max="2026-07-15"');
    const previous = navButton(host, 'previous');

    await click(previous);
    expect(captions(host)).toEqual(['May 2026']);
    expect(previous.getAttribute('aria-disabled')).toBe('true');
    await forceClick(previous);
    expect(captions(host)).toEqual(['May 2026']);
    expect(host.shadowRoot!.activeElement).toBe(previous);

    await click(navButton(host, 'next'));
    await click(navButton(host, 'next'));
    expect(captions(host)).toEqual(['July 2026']);
    expect(navButton(host, 'next').getAttribute('aria-disabled')).toBe('true');
  });

  test('opens inside min and max when today is outside them', async () => {
    const page = await mount('<shadcn-calendar locale="en-US" today="2026-06-10" min="2027-02-01"></shadcn-calendar>');

    expect(captions(get(page, 'shadcn-calendar'))).toEqual(['February 2027']);
  });
});

describe('shadcn-calendar layout', () => {
  test('shows several months, with one Tab stop between them', async () => {
    const host = await setup('number-of-months="2" value="2026-07-07"');
    host.month = '2026-06';
    await settle();

    expect(captions(host)).toEqual(['June 2026', 'July 2026']);
    expect(await accessibleNames(host.parentElement!, 'grid')).toEqual(['June 2026', 'July 2026']);
    expect(tabStops(host)).toEqual([day(host, '2026-07-07')]);
    expect(all(host, '[part~="previous"]')).toHaveLength(1);
    expect(all(host, '[part~="next"]')).toHaveLength(1);
  });

  test('the keyboard crosses from one month to the next, and on past the last', async () => {
    const host = await setup('number-of-months="2" value="2026-06-30"');
    host.month = '2026-06';
    host.focus();
    await settle();

    await press('{ArrowRight}');
    expectFocused('2026-07-01');
    expect(captions(host)).toEqual(['June 2026', 'July 2026']);
    await press('{PageDown}');
    expectFocused('2026-08-01');
    expect(captions(host)).toEqual(['July 2026', 'August 2026']);
  });

  test('has dropdowns for the month and year', async () => {
    const page = await mount(calendar('caption-layout="dropdown" min="2020-03-01" max="2030-10-31"'));
    const host = get<Calendar>(page, 'shadcn-calendar');
    const [months, years] = all<HTMLSelectElement>(host, 'select');
    const escaped = vi.fn();
    page.addEventListener('input', escaped);
    page.addEventListener('change', escaped);
    const events = record(host, 'calendar-month-change') as CalendarMonthChangeDetail[];

    expect(await accessibleNames(page, 'combobox')).toEqual(['Month', 'Year']);
    expect([...years.options].map((option) => option.value)).toEqual(
      Array.from({ length: 11 }, (_, index) => String(2020 + index)),
    );

    await userEvent.selectOptions(years, '2030');
    await settle();
    expect(shows(host, '2030-06-14')).toBe(true);
    expect([...months.options].filter((option) => option.disabled).map((option) => option.textContent!.trim())).toEqual([
      'Nov',
      'Dec',
    ]);

    await userEvent.selectOptions(months, '2');
    await settle();
    expect(shows(host, '2030-02-14')).toBe(true);
    expect(events.map((each) => each.month)).toEqual(['2030-06', '2030-02']);
    expect(escaped).not.toHaveBeenCalled();
  });

  test('can have only one of the two dropdowns', async () => {
    const months = await setup('caption-layout="dropdown-months"');
    expect(await accessibleNames(months.parentElement!, 'combobox')).toEqual(['Month']);
    const years = await setup('caption-layout="dropdown-years"');
    expect(await accessibleNames(years.parentElement!, 'combobox')).toEqual(['Year']);
  });

  test('numbers the weeks', async () => {
    const host = await setup('show-week-number week-starts-on="1"');

    expect(await accessibleNames(host.parentElement!, 'rowheader')).toEqual([
      'Week 23',
      'Week 24',
      'Week 25',
      'Week 26',
      'Week 27',
    ]);
  });

  test('shows the days of the months around, unless told not to', async () => {
    const host = await setup();
    expect(shows(host, '2026-05-31')).toBe(true);
    expect(hasPart(host, '2026-05-31', 'day-outside')).toBe(true);

    const without = await setup('show-outside-days="false"');
    expect(shows(without, '2026-05-31')).toBe(false);
    expect(shows(without, '2026-06-01')).toBe(true);
  });

  test('a press on a day of another month shows that month', async () => {
    const host = await setup();

    await click(day(host, '2026-07-02'));

    expect(host.value).toBe('2026-07-02');
    expect(captions(host)).toEqual(['July 2026']);
    expectFocused('2026-07-02');
  });

  test('fixed-weeks always shows six', async () => {
    expect(rows(await setup('fixed-weeks'))).toHaveLength(6);
    expect(rows(await setup('month="2026-02" week-starts-on="0"'))).toHaveLength(4);
  });

  test('gives the arrow buttons the variant asked for', async () => {
    const border = (host: Calendar) => {
      const button = navButton(host, 'next').shadowRoot!.querySelector('[part="button"]')!;
      return getComputedStyle(button).borderTopColor;
    };
    const plain = border(await setup());
    const outline = border(await setup('button-variant="outline"'));

    expect(plain).toBe('rgba(0, 0, 0, 0)');
    expect(outline).not.toBe(plain);
  });

  test('sizes its days from --calendar-cell-size', async () => {
    const page = await mount(`<div style="--calendar-cell-size: 44px">${calendar()}</div>`);
    const box = day(get(page, 'shadcn-calendar'), '2026-06-10').getBoundingClientRect();

    expect([box.width, box.height]).toEqual([44, 44]);
  });

  test('takes content under it through the footer slot', async () => {
    const page = await mount(
      '<shadcn-calendar locale="en-US" month="2026-06"><p slot="footer">Times are local</p></shadcn-calendar>',
    );
    const footer = get(page, 'p');

    expect(footer.getBoundingClientRect().top).toBeGreaterThan(
      day(get(page, 'shadcn-calendar'), '2026-06-30').getBoundingClientRect().bottom - 1,
    );
  });
});

describe('shadcn-calendar day content', () => {
  test('puts what the page returns under the number, and describes the day with it', async () => {
    const host = await setup();
    host.dayContent = ({ date, outside }) => (outside ? '' : date.endsWith('6') ? '$120' : '$100');
    await settle();

    expect(day(host, '2026-06-16').textContent!.replace(/\s/g, '')).toBe('16$120');
    expect(day(host, '2026-05-31').textContent!.trim()).toBe('31');
    const node = (await accessibleNodes(host.parentElement!)).find(
      (each) => each.role === 'button' && each.name.includes('June 16'),
    );
    expect(node).toMatchObject({ name: 'Tuesday, June 16, 2026', description: '$120' });
  });

  test('tells the function what kind of day it is', async () => {
    const host = await setup('mode="range" value="2026-06-08/2026-06-12" disabled-dates="2026-06-20"');
    const seen = new Map<string, unknown>();
    host.dayContent = (info) => {
      if (!info.outside) seen.set(info.date, info);
      return '';
    };
    await settle();

    expect(seen.get('2026-06-10')).toEqual({
      date: '2026-06-10',
      day: 10,
      outside: false,
      today: true,
      selected: true,
      disabled: false,
      rangeStart: false,
      rangeMiddle: true,
      rangeEnd: false,
    });
    expect(seen.get('2026-06-20')).toMatchObject({ disabled: true, selected: false });
  });

  test('gives the days of a modifier a part of their own', async () => {
    const host = await setup();
    host.modifiers = { booked: ['2026-06-12'], weekend: (date) => date === '2026-06-13' };
    await settle();

    expect(hasPart(host, '2026-06-12', 'day-booked')).toBe(true);
    expect(hasPart(host, '2026-06-13', 'day-weekend')).toBe(true);
    expect(hasPart(host, '2026-06-13', 'day-booked')).toBe(false);
  });
});

describe('shadcn-calendar locale', () => {
  test('writes names and starts the week as the locale does', async () => {
    const host = await setup('locale="de-DE"');

    expect(captions(host)).toEqual(['Juni 2026']);
    const headers = await accessibleNames(host.parentElement!, 'columnheader');
    expect(headers[0]).toBe('Montag');
    expect(await accessibleNames(host.parentElement!, 'button')).toContain('Heute, Mittwoch, 10. Juni 2026');
  });

  test('week-starts-on wins over the locale', async () => {
    const host = await setup('locale="de-DE" week-starts-on="6"');

    expect((await accessibleNames(host.parentElement!, 'columnheader'))[0]).toBe('Samstag');
  });

  test('writes the numbers in the locale’s numerals, in the Gregorian calendar', async () => {
    const host = await setup('locale="ar-EG" value="2026-06-21"');

    const texts = all(host, '[part~="day"]').map((each) => each.textContent!.trim());
    expect(texts).toContain('٢١');
    expect(captions(host)).toEqual(['يونيو ٢٠٢٦']);
  });

  test('keeps the Gregorian calendar where the locale counts in another', async () => {
    expect(captions(await setup('locale="th-TH"'))[0]).toContain('2026');
    expect(captions(await setup('locale="ar-SA-u-nu-latn"'))[0]).toContain('2026');
  });

  test('the words it cannot take from the locale can be set', async () => {
    const host = await setup(
      'value="2026-06-10" previous-label="Zurück" next-label="Weiter" today-label="Jetzt" selected-label="gewählt"',
    );

    const names = await accessibleNames(host.parentElement!, 'button');
    expect(names).toContain('Zurück');
    expect(names).toContain('Weiter');
    expect(names).toContain('Jetzt, Wednesday, June 10, 2026, gewählt');
  });

  test('knows the first day of the week where the browser does not say', () => {
    for (const locale of ['en-US', 'en-GB', 'de-DE', 'ar-EG', 'he-IL', 'fa-IR', 'ja-JP', 'pt-BR', 'en', 'fr', 'dv-MV']) {
      expect(firstDayFromTable(locale), locale).toBe(firstDayOfWeek(locale));
    }
    expect(firstDayFromTable('en-US-u-fw-mon')).toBe(1);
  });
});

describe('shadcn-calendar naming', () => {
  test('a name on the element wins over the month', async () => {
    const host = await setup('aria-label="Delivery date"');

    expect(await accessibleNames(host.parentElement!, 'group')).toContain('Delivery date');
  });

  test('focus() reaches the Tab stop even before it has rendered', async () => {
    const element = document.createElement('shadcn-calendar') as Calendar;
    element.locale = 'en-US';
    element.value = '2026-06-21';
    document.body.append(element);
    element.focus();
    await settle();

    expectFocused('2026-06-21');
    element.remove();
  });
});
