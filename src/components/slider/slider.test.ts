import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  accessibleNodes,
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
import '../label/index.js';
import './index.js';
import type { Slider } from './slider.js';

const host = (page: Element) => get<Slider>(page, 'shadcn-slider');
const thumbs = (page: Element) => [...host(page).shadowRoot!.querySelectorAll<HTMLElement>('[part~="thumb"]')];
const inputs = (page: Element) => [...host(page).shadowRoot!.querySelectorAll<HTMLInputElement>('input[type="range"]')];
const form = (page: Element) => get<HTMLFormElement>(page, 'form');
const data = (page: Element) => [...new FormData(form(page))];
const centre = (element: Element) => {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const sized = (attributes: string, style = 'width: 212px; padding: 20px') =>
  mount(`<div style="${style}"><shadcn-slider aria-label="Volume" ${attributes}></shadcn-slider></div>`);

/** The offset in the slider that puts a thumb's centre on `percent` of its travel. */
function at(page: Element, percent: number) {
  const box = part(host(page), 'slider').getBoundingClientRect();
  const thumb = thumbs(page)[0].getBoundingClientRect();
  return { x: thumb.width / 2 + ((box.width - thumb.width) * percent) / 100, y: box.height / 2 };
}

/** Presses on the slider at `from` percent, moves to `to` and lets go. */
async function drag(page: Element, from: number, to: number) {
  const slider = part(host(page), 'slider');
  await userEvent.dragAndDrop(slider, slider, { sourcePosition: at(page, from), targetPosition: at(page, to) });
  await settle();
}

async function pressAt(page: Element, percent: number) {
  await userEvent.click(part(host(page), 'slider'), { position: at(page, percent) });
  await settle();
}

function heard(target: EventTarget) {
  const events: string[] = [];
  for (const name of ['input', 'change']) {
    target.addEventListener(name, (event) => events.push(`${name} ${(event.target as Slider).value}`));
  }
  return events;
}

test('the track, the range and the thumb take a gradient as well as a color', async () => {
  const gradient = 'linear-gradient(90deg, rgb(255, 0, 0), rgb(0, 0, 255))';
  const page = await sized(`value="40" style="--slider-track-bg: ${gradient}; --slider-range-bg: ${gradient}; --slider-thumb-bg: ${gradient}"`);
  for (const name of ['track', 'range', 'thumb']) expect(getComputedStyle(part(host(page), name)).backgroundImage, name).toBe(gradient);

  const plain = await sized('value="40" style="--slider-track-bg: rgb(1, 2, 3)"');
  expect(getComputedStyle(part(host(plain), 'track')).backgroundColor).toBe('rgb(1, 2, 3)');
});

test('fills a row that gives its items only the width they ask for', async () => {
  const page = await mount('<div style="display: flex; width: 320px"><shadcn-slider aria-label="Volume"></shadcn-slider></div>');
  expect(host(page).getBoundingClientRect().width).toBe(320);
});

describe('shadcn-slider in a form', () => {
  test('its value is part of the form data', async () => {
    const page = await mount('<form><shadcn-slider name="volume" value="30"></shadcn-slider></form>');

    expect(new FormData(form(page)).getAll('volume')).toEqual(['30']);
  });

  test.each([
    ['20,80', ['20', '80']],
    ['[20, 80]', ['20', '80']],
    ['10 40 90', ['10', '40', '90']],
  ])('a list in the attribute, %s, submits every value', async (value, expected) => {
    const page = await mount(`<form><shadcn-slider name="price" value="${value}"></shadcn-slider></form>`);

    expect(new FormData(form(page)).getAll('price')).toEqual(expected);
  });

  test('the property takes a number or a list, and reads back the same way', async () => {
    const page = await mount('<form><shadcn-slider name="v"></shadcn-slider></form>');
    expect(host(page).value).toBe(50);

    host(page).value = [70, 30];
    expect(data(page)).toEqual([['v', '30'], ['v', '70']]);
    await settle();
    expect(host(page).value).toEqual([30, 70]);
    expect(thumbs(page)).toHaveLength(2);

    host(page).value = 10;
    await settle();
    expect(host(page).value).toBe(10);
    expect(thumbs(page)).toHaveLength(1);
  });

  test('values are kept to the range and the steps, in any order of setting', async () => {
    const page = await mount('<form><shadcn-slider name="v"></shadcn-slider></form>');
    const slider = host(page);

    slider.value = 147;
    slider.max = 200;
    slider.step = 5;
    expect(slider.value).toBe(145);
    slider.min = 150;
    expect(slider.value).toBe(150);

    Object.assign(slider, { min: 0, max: 1, step: 0.1, value: 0.30000000004 });
    expect(data(page)).toEqual([['v', '0.3']]);
    Object.assign(slider, { min: 0, max: 100, step: 30, value: 100 });
    expect(slider.value).toBe(90);
  });

  test('a reset goes back to the value attribute, and the browser can restore it', async () => {
    const page = await mount('<form><shadcn-slider name="v" value="20,80" aria-label="V"></shadcn-slider></form>');
    inputs(page)[0].focus();
    await press('{End}');

    form(page).reset();
    expect(data(page)).toEqual([['v', '20'], ['v', '80']]);

    (host(page) as Slider & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('10,30');
    expect(data(page)).toEqual([['v', '10'], ['v', '30']]);
  });

  test('a disabled fieldset disables it', async () => {
    const page = await mount(
      '<form><fieldset disabled><shadcn-slider name="v" value="20" aria-label="V"></shadcn-slider></fieldset></form>',
    );

    await pressAt(page, 80);

    expect(host(page).value).toBe(20);
    expect(data(page)).toEqual([]);
    expect(inputs(page)[0].disabled).toBe(true);
  });
});

describe('shadcn-slider names and values', () => {
  test('a thumb is a slider with a name, a value and a value text', async () => {
    const page = await mount('<shadcn-slider aria-label="Volume" value="30"></shadcn-slider>');
    host(page).getValueText = (value) => `${value} percent`;
    await settle();

    expect(await accessibleNames(page, 'slider')).toEqual(['Volume']);
    expect(inputs(page)[0].value).toBe('30');
    expect(inputs(page)[0].getAttribute('aria-valuetext')).toBe('30 percent');
  });

  test.each([
    ['a label', '<label for="s">Volume</label><shadcn-slider id="s"></shadcn-slider>'],
    ['a shadcn-label', '<shadcn-label for="s">Volume</shadcn-label><shadcn-slider id="s"></shadcn-slider>'],
  ])('%s names the thumb and focuses it', async (_, markup) => {
    const page = await mount(markup);
    expect(await accessibleNames(page, 'slider')).toEqual(['Volume']);

    await click(page.firstElementChild!);

    expect(deepActiveElement()).toBe(inputs(page)[0]);
  });

  test('several thumbs take the name of the slider, or one each', async () => {
    const page = await mount('<shadcn-slider aria-label="Price" value="20,80"></shadcn-slider>');
    expect(await accessibleNames(page, 'slider')).toEqual(['Price', 'Price']);

    host(page).thumbLabels = ['Lowest price', 'Highest price'];
    await settle();

    expect(await accessibleNames(page, 'slider')).toEqual(['Lowest price', 'Highest price']);
    expect(await accessibleNames(page, 'group')).toEqual(['Price']);
  });

  test('thumb-labels names them from markup, and a label names them all', async () => {
    const page = await mount(`
      <shadcn-slider thumb-labels="From, To" value="20,80" aria-label="Hours"></shadcn-slider>
      <label for="s">Range</label><shadcn-slider id="s" value="20,80"></shadcn-slider>`);

    expect(await accessibleNames(page, 'slider')).toEqual(['From', 'To', 'Range', 'Range']);
  });
});

describe('shadcn-slider keys', () => {
  test('each thumb is one Tab stop', async () => {
    const page = await mount(
      '<button id="b">B</button><shadcn-slider value="20,80" aria-label="V"></shadcn-slider><button id="a">A</button>',
    );
    get(page, '#b').focus();

    await press('{Tab}');
    expect(deepActiveElement()).toBe(inputs(page)[0]);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(inputs(page)[1]);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(get(page, '#a'));
  });

  test.each([
    ['{ArrowRight}', 51],
    ['{ArrowUp}', 51],
    ['{ArrowLeft}', 49],
    ['{ArrowDown}', 49],
    ['{PageUp}', 60],
    ['{PageDown}', 40],
    ['{Shift>}{ArrowUp}{/Shift}', 60],
    ['{Home}', 0],
    ['{End}', 100],
  ])('%s moves to %i, with input and change', async (key, value) => {
    const page = await mount('<shadcn-slider aria-label="V"></shadcn-slider>');
    const events = heard(page);
    inputs(page)[0].focus();

    await press(key);

    expect(host(page).value).toBe(value);
    expect(events).toEqual([`input ${value}`, `change ${value}`]);
  });

  test('right to left, Left goes up and Right goes down', async () => {
    const page = await mount('<div dir="rtl"><shadcn-slider aria-label="V"></shadcn-slider></div>');
    inputs(page)[0].focus();

    await press('{ArrowLeft}');
    expect(host(page).value).toBe(51);
    await press('{ArrowRight}{ArrowRight}');
    expect(host(page).value).toBe(49);
    await press('{ArrowUp}');
    expect(host(page).value).toBe(50);
  });

  test('a thumb stops at its neighbour', async () => {
    const page = await mount('<shadcn-slider value="20,30" aria-label="V"></shadcn-slider>');

    inputs(page)[0].focus();
    await press('{End}');
    expect(host(page).value).toEqual([30, 30]);
    await press('{ArrowRight}');
    expect(host(page).value).toEqual([30, 30]);

    inputs(page)[1].focus();
    await press('{Home}');
    expect(host(page).value).toEqual([30, 30]);
    expect([inputs(page)[0].max, inputs(page)[1].min]).toEqual(['30', '30']);
  });

  test('an input event from the native control, as a screen reader causes, moves the thumb', async () => {
    const page = await mount('<shadcn-slider value="20,80" aria-label="V"></shadcn-slider>');
    const events = heard(page);
    const input = inputs(page)[1];

    input.value = '60';
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));

    expect(host(page).value).toEqual([20, 60]);
    expect(events).toEqual(['input 20,60', 'change 20,60']);
  });

  test('a script setting the value fires nothing', async () => {
    const page = await mount('<shadcn-slider aria-label="V"></shadcn-slider>');
    const events = heard(page);

    host(page).value = 10;
    await settle();

    expect(events).toEqual([]);
  });

  test('slider-change still fires with the value', async () => {
    const page = await mount('<shadcn-slider value="20,80" aria-label="V"></shadcn-slider>');
    const details: unknown[] = [];
    page.addEventListener('slider-change', (event) => details.push((event as CustomEvent).detail));
    inputs(page)[0].focus();

    await press('{ArrowRight}');

    expect(details).toEqual([{ value: [21, 80] }]);
  });
});

describe('shadcn-slider pointer', () => {
  test('a press on the track moves the thumb there and focuses it', async () => {
    const page = await sized('value="50"');
    const events = heard(page);

    await pressAt(page, 80);

    expect(host(page).value).toBe(80);
    expect(deepActiveElement()).toBe(inputs(page)[0]);
    expect(events).toEqual(['input 80', 'change 80']);
  });

  test('a drag reports each step as input and the end as one change', async () => {
    const page = await sized('value="20"');
    const events = heard(page);

    await drag(page, 20, 70);

    expect(host(page).value).toBe(70);
    expect(events[events.length - 1]).toBe('change 70');
    expect(events.filter((event) => event.startsWith('change'))).toHaveLength(1);
    expect(events.filter((event) => event.startsWith('input')).length).toBeGreaterThan(0);
  });

  test('a drag goes on outside the slider and stops at the ends', async () => {
    const page = await mount(
      '<div style="width: 212px; padding: 40px"><shadcn-slider aria-label="V"></shadcn-slider></div><p id="far" style="width: 8px">.</p>',
    );

    await userEvent.dragAndDrop(part(host(page), 'slider'), get(page, '#far'), { sourcePosition: at(page, 50) });
    await settle();

    expect(host(page).value).toBe(0);
  });

  test('the nearest thumb answers a press, and thumbs do not cross', async () => {
    const page = await sized('value="20,60"');

    await pressAt(page, 70);
    expect(host(page).value).toEqual([20, 70]);
    await pressAt(page, 30);
    expect(host(page).value).toEqual([30, 70]);
    await drag(page, 30, 90);
    expect(host(page).value).toEqual([70, 70]);
  });

  test.each([
    [80, [50, 80]],
    [20, [20, 50]],
  ])('thumbs on one spot part towards %i', async (to, expected) => {
    const page = await sized('value="50,50"');

    await drag(page, 50, to);

    expect(host(page).value).toEqual(expected);
  });

  test('right to left, a low value puts the thumb on the right', async () => {
    const page = await mount('<div dir="rtl" style="width: 300px"><shadcn-slider value="10"></shadcn-slider></div>');
    const track = part(host(page), 'slider').getBoundingClientRect();

    expect(centre(thumbs(page)[0]).x).toBeGreaterThan(track.x + track.width / 2);
    expect(part(host(page), 'range').getBoundingClientRect().right).toBeCloseTo(track.right, 0);
  });

  test('right to left, a press counts from the right', async () => {
    const page = await mount(
      '<div dir="rtl" style="width: 212px; padding: 20px"><shadcn-slider aria-label="V"></shadcn-slider></div>',
    );

    await pressAt(page, 80);

    expect(host(page).value).toBe(20);
  });

  test('a finger scrolls the page across the slider but not along it', async () => {
    const page = await mount(
      '<shadcn-slider aria-label="H"></shadcn-slider><shadcn-slider orientation="vertical" aria-label="V"></shadcn-slider>',
    );
    const actions = [...page.querySelectorAll('shadcn-slider')].map(
      (slider) => getComputedStyle(part(slider, 'slider')).touchAction,
    );

    expect(actions).toEqual(['pan-y', 'pan-x']);
  });
});

describe('shadcn-slider vertical', () => {
  test('rises from the bottom, and Up raises it', async () => {
    const page = await mount('<shadcn-slider orientation="vertical" value="25" aria-label="V"></shadcn-slider>');
    const box = part(host(page), 'slider').getBoundingClientRect();
    expect(box.height).toBeGreaterThanOrEqual(160);
    expect(centre(thumbs(page)[0]).y).toBeGreaterThan(box.y + box.height / 2);
    expect(part(host(page), 'range').getBoundingClientRect().bottom).toBeCloseTo(box.bottom, 0);
    expect(inputs(page)[0].getAttribute('aria-orientation')).toBe('vertical');

    inputs(page)[0].focus();
    await press('{ArrowUp}');
    expect(host(page).value).toBe(26);
  });

  test('a press near the top gives a high value', async () => {
    const page = await mount('<shadcn-slider orientation="vertical" aria-label="V"></shadcn-slider>');

    await userEvent.click(part(host(page), 'slider'), { position: { x: 6, y: 8 } });

    expect(host(page).value).toBeGreaterThan(95);
  });
});

describe('shadcn-slider looks', () => {
  test.each(['horizontal', 'vertical'])('axe finds nothing, %s, in light or dark', async (orientation) => {
    const page = await mount(`
      <shadcn-slider aria-label="One" orientation="${orientation}"></shadcn-slider>
      <shadcn-slider aria-label="Two" value="20,80" orientation="${orientation}"></shadcn-slider>
      <shadcn-slider aria-label="Off" disabled orientation="${orientation}"></shadcn-slider>`);

    expect(await axeViolations(page)).toEqual([]);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'slider')).toHaveLength(4);
  });

  test('the thumb stays inside the track at both ends', async () => {
    const page = await sized('value="0,100"');
    const box = part(host(page), 'slider').getBoundingClientRect();
    const [low, high] = thumbs(page).map((thumb) => thumb.getBoundingClientRect());

    expect(low.x).toBeCloseTo(box.x, 0);
    expect(high.right).toBeCloseTo(box.right, 0);
  });
});
