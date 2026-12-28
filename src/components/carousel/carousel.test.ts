import { describe, expect, test, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  deepActiveElement,
  get,
  holdPointer,
  isHittable,
  mount,
  movePointer,
  part,
  press,
  settle,
} from '../../../test/helpers.js';
import '../input/index.js';
import '../slider/index.js';
import './index.js';
import type { Carousel, CarouselChangeDetail, CarouselValueChangeDetail } from './index.js';

const slide = (index: number, content = '') =>
  `<shadcn-carousel-item data-n="${index}"><div style="height:100px;border:1px solid">Card ${index}${content}</div></shadcn-carousel-item>`;

interface Options {
  attributes?: string;
  slides?: number;
  size?: string;
  extra?: string;
  content?: (index: number) => string;
}

const markup = ({ attributes = '', slides = 5, size, extra = '', content }: Options = {}) => `
  <div style="width:300px; margin:60px">
    <shadcn-carousel ${attributes} ${size ? `style="--carousel-item-size:${size}"` : ''}>
      ${extra}
      <shadcn-carousel-content>${Array.from({ length: slides }, (_, i) => slide(i + 1, content?.(i + 1))).join('')}</shadcn-carousel-content>
      <shadcn-carousel-previous></shadcn-carousel-previous>
      <shadcn-carousel-next></shadcn-carousel-next>
    </shadcn-carousel>
  </div>`;

async function setup(options: Options = {}) {
  const page = await mount(markup(options));
  const carousel = get<Carousel>(page, 'shadcn-carousel');
  await vi.waitFor(() => expect(carousel.count).toBeGreaterThan(0));
  return { page, carousel };
}

const items = (carousel: Element) => [...carousel.querySelectorAll<HTMLElement>(':scope > shadcn-carousel-content > shadcn-carousel-item')];
const viewport = (carousel: Element) => part(get(carousel, ':scope > shadcn-carousel-content'), 'viewport');
const previous = (carousel: Element) => get(carousel, ':scope > shadcn-carousel-previous');
const next = (carousel: Element) => get(carousel, ':scope > shadcn-carousel-next');
const button = (control: Element) => part(get<HTMLElement>(control.shadowRoot!, 'shadcn-button'), 'button') as HTMLButtonElement;
const unavailable = (control: Element) => button(control).disabled || button(control).ariaDisabled === 'true';

/** How far the start of slide `n` is from the start of the viewport, along the reading direction. */
function offsetOf(carousel: Element, n: number): number {
  const view = viewport(carousel).getBoundingClientRect();
  const box = get(items(carousel)[n - 1], 'div').getBoundingClientRect();
  const style = getComputedStyle(carousel);
  if ((carousel as Carousel).orientation === 'vertical') return box.top - view.top;
  return style.direction === 'rtl' ? view.right - box.right : box.left - view.left;
}

/** Waits for slide `n` to sit at the start of the viewport. */
const atStart = (carousel: Element, n: number) =>
  vi.waitFor(() => expect(Math.abs(offsetOf(carousel, n))).toBeLessThan(2), { timeout: 4000 });

function record<T>(element: Element, name: string): T[] {
  const details: T[] = [];
  element.addEventListener(name, (event) => details.push((event as CustomEvent<T>).detail));
  return details;
}

async function drag(element: Element, dx: number, dy = 0) {
  const box = element.getBoundingClientRect();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await movePointer(x, y);
  await holdPointer(true);
  for (let step = 1; step <= 5; step += 1) await movePointer(x + (dx * step) / 5, y + (dy * step) / 5);
  await holdPointer(false);
  await settle();
}

describe('shadcn-carousel', () => {
  test('is a named carousel region with named slides', async () => {
    const { page, carousel } = await setup({ slides: 3, attributes: 'aria-label="Projects"' });
    expect(await accessibleNames(page, 'region')).toEqual(['Projects']);
    expect(part(carousel, 'carousel').getAttribute('aria-roledescription')).toBe('carousel');
    const first = part(items(carousel)[0], 'item');
    expect(first.getAttribute('aria-roledescription')).toBe('slide');
    expect(await accessibleNames(page, 'group')).toContain('1 of 3');
  });

  test('the names it ships can be replaced', async () => {
    const { page, carousel } = await setup({
      slides: 3,
      attributes: 'label="Galerie" slide-label="{index} von {count}"',
    });
    previous(carousel).setAttribute('label', 'Zurück');
    next(carousel).setAttribute('aria-label', 'Weiter');
    items(carousel)[0].setAttribute('aria-label', 'Alps');
    await settle();
    expect(await accessibleNames(page, 'region')).toEqual(['Galerie']);
    expect(await accessibleNames(page, 'group')).toContain('Alps');
    items(carousel)[0].removeAttribute('aria-label');
    await settle();
    // Slides out of view are not in the accessibility tree.
    expect(await accessibleNames(page, 'group')).toContain('1 von 3');
    expect(await accessibleNames(page, 'button')).toEqual(['Zurück', 'Weiter']);
  });

  test('the buttons move one slide and are disabled at the ends', async () => {
    const { page, carousel } = await setup({ slides: 3 });
    expect(await accessibleNames(page, 'button')).toEqual(['Previous slide', 'Next slide']);
    expect(carousel.count).toBe(3);
    expect(unavailable(previous(carousel))).toBe(true);
    expect(unavailable(next(carousel))).toBe(false);

    await click(next(carousel));
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
    expect(unavailable(previous(carousel))).toBe(false);

    await click(next(carousel));
    await atStart(carousel, 3);
    expect(unavailable(next(carousel))).toBe(true);
    expect(carousel.canScrollNext).toBe(false);
    expect(carousel.canScrollPrevious).toBe(true);
  });

  test('a button that reaches the end keeps the focus it had', async () => {
    const { carousel } = await setup({ slides: 2 });
    next(carousel).focus();
    await press('{Enter}');
    expect(carousel.index).toBe(1);
    expect(deepActiveElement()).toBe(button(next(carousel)));
    expect(button(next(carousel)).ariaDisabled).toBe('true');
    await press('{Enter}');
    expect(carousel.index).toBe(1);
  });

  test('loop wraps from either end', async () => {
    const { carousel } = await setup({ slides: 3, attributes: 'loop' });
    expect(unavailable(previous(carousel))).toBe(false);
    await click(previous(carousel));
    expect(carousel.index).toBe(2);
    await atStart(carousel, 3);
    await click(next(carousel));
    expect(carousel.index).toBe(0);
    await atStart(carousel, 1);
  });

  test('starts at the item asked for, without scrolling there', async () => {
    const { carousel } = await setup({ attributes: 'index="3"' });
    expect(carousel.index).toBe(3);
    expect(Math.abs(offsetOf(carousel, 4))).toBeLessThan(2);
  });

  test('a script reads and sets the current position and hears of changes, but no user change', async () => {
    const { carousel } = await setup();
    const changes = record<CarouselChangeDetail>(carousel, 'carousel-change');
    const userChanges = record(carousel, 'carousel-value-change');

    carousel.index = 2;
    await atStart(carousel, 3);
    expect(carousel.getAttribute('index')).toBe('2');
    carousel.scrollNext();
    await atStart(carousel, 4);
    carousel.scrollPrevious();
    await atStart(carousel, 3);
    carousel.scrollToSlide(4);
    await atStart(carousel, 5);

    expect(changes).toEqual([
      { index: 2, count: 5 },
      { index: 3, count: 5 },
      { index: 2, count: 5 },
      { index: 4, count: 5 },
    ]);
    expect(userChanges).toEqual([]);

    carousel.index = 99;
    expect(carousel.index).toBe(4);
  });

  test('a user change is announced before it happens and can be refused', async () => {
    const { carousel } = await setup();
    const seen: [number, number][] = [];
    carousel.addEventListener('carousel-value-change', (event) => {
      const { detail } = event as CustomEvent<CarouselValueChangeDetail>;
      seen.push([detail.value, carousel.index]);
      if (detail.value === 2) event.preventDefault();
    });
    await click(next(carousel));
    await atStart(carousel, 2);
    await click(next(carousel));
    expect(carousel.index).toBe(1);
    expect(seen).toEqual([
      [1, 0],
      [2, 1],
    ]);
  });

  test('tells assistive technology where a user has moved to', async () => {
    const { carousel } = await setup({ slides: 3 });
    const status = () => carousel.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim();
    expect(status()).toBe('');
    await click(next(carousel));
    expect(status()).toBe('Slide 2 of 3');
  });

  test('several to a view: the positions stop where the last slide is in view', async () => {
    const { carousel } = await setup({ slides: 5, size: '33.333%' });
    expect(carousel.count).toBe(3);
    await click(next(carousel));
    await click(next(carousel));
    await atStart(carousel, 3);
    expect(carousel.index).toBe(2);
    expect(unavailable(next(carousel))).toBe(true);
    expect(isHittable(get(items(carousel)[4], 'div'))).toBe(true);
  });

  test('slides of different widths each have a position', async () => {
    const page = await mount(`<div style="width:300px; margin:60px"><shadcn-carousel>
      <shadcn-carousel-content>
        ${[100, 220, 150, 300].map((width, i) => `<shadcn-carousel-item data-n="${i}" style="flex-basis:${width}px"><div style="height:50px">${i}</div></shadcn-carousel-item>`).join('')}
      </shadcn-carousel-content><shadcn-carousel-next></shadcn-carousel-next></shadcn-carousel></div>`);
    const carousel = get<Carousel>(page, 'shadcn-carousel');
    await vi.waitFor(() => expect(carousel.count).toBe(4));
    await click(next(carousel));
    await atStart(carousel, 2);
    await click(next(carousel));
    await atStart(carousel, 3);
  });

  test.each([
    ['start', 0],
    ['center', 75],
    ['end', 150],
  ])('align="%s" places the current slide', async (align, expected) => {
    const { carousel } = await setup({ slides: 7, size: '50%', attributes: `align="${align}"` });
    carousel.scrollToSlide(3);
    // Half-width slides: the slide, less the gap, is 142px in a 300px view.
    const want = (expected / 150) * (300 - get(items(carousel)[3], 'div').getBoundingClientRect().width);
    await vi.waitFor(() => expect(Math.abs(offsetOf(carousel, 4) - want)).toBeLessThan(2), { timeout: 4000 });
  });

  test('a slide out of view is left out of the Tab order', async () => {
    const { carousel } = await setup({
      slides: 3,
      content: (n) => ` <button>Open ${n}</button>`,
    });
    const inert = () => items(carousel).map((item) => item.inert);
    expect(inert()).toEqual([false, true, true]);
    await click(next(carousel));
    expect(inert()).toEqual([true, false, true]);
    await atStart(carousel, 2);

    viewport(carousel).focus();
    await press('{Tab}');
    expect(deepActiveElement()?.textContent).toBe('Open 2');
    await press('{Tab}');
    expect(deepActiveElement()).toBe(button(previous(carousel)));
  });

  test('arrow keys move it, and a slide with focus that goes away hands focus to the slides', async () => {
    const { carousel } = await setup({ slides: 3, content: (n) => ` <button>Open ${n}</button>` });
    const userChanges = record<CarouselValueChangeDetail>(carousel, 'carousel-value-change');
    get(items(carousel)[0], 'button').focus();
    await press('{ArrowRight}');
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
    expect(deepActiveElement()).toBe(viewport(carousel));
    await press('{ArrowRight}');
    await press('{ArrowLeft}');
    expect(carousel.index).toBe(1);
    await press('{ArrowDown}');
    expect(carousel.index).toBe(1);
    expect(userChanges.map((each) => each.value)).toEqual([1, 2, 1]);
  });

  test('arrow keys are left to a field or a slider in a slide', async () => {
    const { carousel } = await setup({
      slides: 3,
      content: (n) =>
        n === 1
          ? ' <input aria-label="Plain" value="abc"><shadcn-input aria-label="Name" value="abc"></shadcn-input><shadcn-slider aria-label="Volume" value="50"></shadcn-slider>'
          : '',
    });
    for (const element of [get(carousel, 'input'), get(carousel, 'shadcn-input'), get(carousel, 'shadcn-slider')]) {
      element.focus();
      await press('{End}');
      await press('{ArrowRight}');
    }
    // A scroll that the browser makes of the key would show by now.
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(carousel.index).toBe(0);
    expect(viewport(carousel).scrollLeft).toBe(0);
    expect(getComputedStyle(viewport(carousel)).overflowX).toBe('auto');
    expect(get<HTMLElement & { value: number }>(carousel, 'shadcn-slider').value).toBe(100);
  });

  test('follows the text direction', async () => {
    document.documentElement.dir = 'rtl';
    const { carousel } = await setup({ slides: 3 });
    expect(Math.abs(offsetOf(carousel, 1))).toBeLessThan(2);
    const before = previous(carousel).getBoundingClientRect();
    expect(button(previous(carousel)).getBoundingClientRect().left).toBeGreaterThan(
      viewport(carousel).getBoundingClientRect().right,
    );
    expect(before.height).toBeGreaterThan(0);

    viewport(carousel).focus();
    await press('{ArrowLeft}');
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
    await press('{ArrowRight}');
    expect(carousel.index).toBe(0);
    await atStart(carousel, 1);
  });

  test('a vertical carousel moves up and down', async () => {
    const page = await mount(`<div style="width:200px; margin:60px"><shadcn-carousel orientation="vertical">
      <shadcn-carousel-content style="--carousel-height:100px">${[1, 2, 3].map((n) => slide(n)).join('')}</shadcn-carousel-content>
      <shadcn-carousel-previous></shadcn-carousel-previous><shadcn-carousel-next></shadcn-carousel-next>
    </shadcn-carousel></div>`);
    const carousel = get<Carousel>(page, 'shadcn-carousel');
    await vi.waitFor(() => expect(carousel.count).toBe(3));
    const view = viewport(carousel).getBoundingClientRect();
    expect(button(previous(carousel)).getBoundingClientRect().bottom).toBeLessThan(view.top);
    expect(button(next(carousel)).getBoundingClientRect().top).toBeGreaterThan(view.bottom);

    viewport(carousel).focus();
    await press('{ArrowDown}');
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
    await press('{ArrowRight}');
    expect(carousel.index).toBe(1);
    await press('{ArrowUp}');
    await atStart(carousel, 1);
  });

  test('a swipe or trackpad scroll moves the position', async () => {
    const { carousel } = await setup({ slides: 3 });
    const userChanges = record<CarouselValueChangeDetail>(carousel, 'carousel-value-change');
    viewport(carousel).scrollBy({ left: 316, behavior: 'instant' });
    await vi.waitFor(() => expect(carousel.index).toBe(1));
    expect(userChanges.map((each) => each.value)).toEqual([1]);
    expect(unavailable(previous(carousel))).toBe(false);
  });

  test('a refused swipe scrolls back', async () => {
    const { carousel } = await setup({ slides: 3 });
    carousel.addEventListener('carousel-value-change', (event) => event.preventDefault());
    viewport(carousel).scrollBy({ left: 316, behavior: 'instant' });
    await vi.waitFor(() => expect(viewport(carousel).scrollLeft).toBeGreaterThan(200));
    await atStart(carousel, 1);
    expect(carousel.index).toBe(0);
  });

  test('a mouse drags it', async () => {
    const { carousel } = await setup({ slides: 3 });
    await drag(viewport(carousel), -120);
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
    await drag(viewport(carousel), 120);
    expect(carousel.index).toBe(0);
    await atStart(carousel, 1);
  });

  test('a short drag goes back', async () => {
    const { carousel } = await setup({ slides: 3 });
    await drag(viewport(carousel), -20);
    expect(carousel.index).toBe(0);
    await atStart(carousel, 1);
  });

  test('a mouse drags it right to left', async () => {
    document.documentElement.dir = 'rtl';
    const { carousel } = await setup({ slides: 3 });
    await drag(viewport(carousel), 120);
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
  });

  test('a press in a slide works, and a drag does not press', async () => {
    const { carousel } = await setup({ slides: 3, content: (n) => ` <button style="width:100%;height:60px">Open ${n}</button>` });
    const clicked = vi.fn();
    carousel.addEventListener('click', clicked);
    const first = get(items(carousel)[0], 'button');
    await click(first);
    expect(clicked).toHaveBeenCalledTimes(1);
    await drag(first, -120);
    expect(carousel.index).toBe(1);
    expect(clicked).toHaveBeenCalledTimes(1);
    await atStart(carousel, 2);
    await click(get(items(carousel)[1], 'button'));
    expect(clicked).toHaveBeenCalledTimes(2);
  });

  test('slides added, removed and resized later are counted', async () => {
    const { carousel } = await setup({ slides: 2 });
    const changes = record<CarouselChangeDetail>(carousel, 'carousel-change');
    const content = get(carousel, 'shadcn-carousel-content');
    carousel.index = 1;
    await atStart(carousel, 2);

    content.insertAdjacentHTML('afterbegin', slide(0));
    content.insertAdjacentHTML('beforeend', slide(3));
    await vi.waitFor(() => expect(carousel.count).toBe(4));
    // The slide on view stays on view.
    expect(carousel.index).toBe(2);
    await vi.waitFor(() => expect(Math.abs(offsetOf(carousel, 3))).toBeLessThan(2));
    expect(await accessibleNames(carousel, 'group')).toContain('3 of 4');

    items(carousel)[3].remove();
    items(carousel)[0].remove();
    await vi.waitFor(() => expect(carousel.count).toBe(2));
    expect(carousel.index).toBe(1);

    carousel.style.setProperty('--carousel-item-size', '50%');
    await vi.waitFor(() => expect(carousel.count).toBe(1));
    expect(carousel.index).toBe(0);
    expect(unavailable(next(carousel))).toBe(true);
    expect(changes[changes.length - 1]).toEqual({ index: 0, count: 1 });
  });

  test('a new size keeps the current slide in view', async () => {
    const { page, carousel } = await setup({ slides: 3 });
    carousel.index = 2;
    await atStart(carousel, 3);
    (page.firstElementChild as HTMLElement).style.width = '220px';
    await settle();
    await atStart(carousel, 3);
    expect(carousel.index).toBe(2);
  });

  test('a carousel that is hidden at first starts where it was asked to', async () => {
    const page = await mount(`<div hidden>${markup({ attributes: 'index="2"' })}</div>`);
    const carousel = get<Carousel>(page, 'shadcn-carousel');
    (page.firstElementChild as HTMLElement).hidden = false;
    await vi.waitFor(() => expect(carousel.count).toBe(5));
    expect(carousel.index).toBe(2);
    await atStart(carousel, 3);
  });

  test('an empty carousel has nothing to move to', async () => {
    const page = await mount(markup({ slides: 0 }));
    const carousel = get<Carousel>(page, 'shadcn-carousel');
    expect(carousel.count).toBe(0);
    expect(unavailable(previous(carousel))).toBe(true);
    expect(unavailable(next(carousel))).toBe(true);
  });

  test('carousels one in another, across directions, each keep their own slides and keys', async () => {
    const inner = `<shadcn-carousel orientation="vertical" id="inner">
      <shadcn-carousel-content style="--carousel-height:80px">
        ${[1, 2].map((n) => `<shadcn-carousel-item><div style="height:60px">Inner ${n}</div></shadcn-carousel-item>`).join('')}
      </shadcn-carousel-content></shadcn-carousel>`;
    const { carousel } = await setup({ slides: 3, content: (n) => (n === 1 ? inner : '') });
    const nested = get<Carousel>(carousel, '#inner');
    await vi.waitFor(() => expect(nested.count).toBe(2));
    expect(carousel.count).toBe(3);

    viewport(nested).focus();
    await press('{ArrowDown}');
    expect([carousel.index, nested.index]).toEqual([0, 1]);
    await drag(viewport(nested), 0, 60);
    expect([carousel.index, nested.index]).toEqual([0, 0]);
    // Across the inner carousel's direction, the drag is the outer one's.
    await drag(viewport(nested), -120);
    expect([carousel.index, nested.index]).toEqual([1, 0]);
  });

  test('a right-to-left carousel inside a left-to-right one reads its own direction', async () => {
    const page = await mount(`<div dir="rtl" style="width:300px; margin:60px">${markup({ slides: 3 })}</div>`);
    const carousel = get<Carousel>(page, 'shadcn-carousel');
    await vi.waitFor(() => expect(carousel.count).toBe(3));
    viewport(carousel).focus();
    await press('{ArrowLeft}');
    expect(carousel.index).toBe(1);
    await atStart(carousel, 2);
  });

  test('the controls sit outside the slides and can be pressed', async () => {
    const { carousel } = await setup();
    const view = viewport(carousel).getBoundingClientRect();
    expect(button(previous(carousel)).getBoundingClientRect().right).toBeLessThan(view.left);
    expect(button(next(carousel)).getBoundingClientRect().left).toBeGreaterThan(view.right);
    expect(button(next(carousel)).getBoundingClientRect().width).toBe(28);
    expect(isHittable(button(next(carousel)))).toBe(true);
  });

  test('works inside a parent that hides overflow', async () => {
    const page = await mount(`<div style="overflow:hidden; padding:0 48px; width:396px">${markup({ slides: 3 })}</div>`);
    const carousel = get<Carousel>(page, 'shadcn-carousel');
    await vi.waitFor(() => expect(carousel.count).toBe(3));
    await click(next(carousel));
    await atStart(carousel, 2);
  });

  test('has no axe violations', async () => {
    const { page } = await setup({ slides: 3 });
    expect(await axeViolations(page)).toEqual([]);
  });
});

describe('shadcn-carousel two changes in a row', () => {
  test('the last of two quick changes wins, however little the first has scrolled', async () => {
    const { carousel } = await setup({ slides: 3 });
    const userChanges = record(carousel, 'carousel-value-change');
    carousel.index = 2;
    await carousel.updateComplete;
    carousel.index = 0;
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(carousel.index).toBe(0);
    expect(Math.round(viewport(carousel).scrollLeft)).toBe(0);
    expect(userChanges).toEqual([]);
  });
});

describe('shadcn-carousel autoplay', () => {
  const autoplay = (attributes = '') =>
    setup({
      slides: 3,
      attributes: `autoplay autoplay-delay="80" ${attributes}`,
      extra: '<shadcn-carousel-autoplay></shadcn-carousel-autoplay>',
    });
  const toggle = (carousel: Element) => get(carousel, 'shadcn-carousel-autoplay');
  const wait = () => new Promise((resolve) => setTimeout(resolve, 400));

  test('is off unless asked for, and the control is not shown', async () => {
    const { page, carousel } = await setup({ slides: 3, extra: '<shadcn-carousel-autoplay></shadcn-carousel-autoplay>' });
    expect(carousel.playing).toBe(false);
    expect(toggle(carousel).getBoundingClientRect().height).toBe(0);
    expect(await accessibleNames(page, 'button')).toEqual(['Previous slide', 'Next slide']);
  });

  test('moves on by itself and starts over after the last slide', async () => {
    const { carousel } = await autoplay();
    const userChanges = record(carousel, 'carousel-value-change');
    const seen: number[] = [];
    carousel.addEventListener('carousel-change', () => seen.push(carousel.index));
    await vi.waitFor(() => expect(seen.slice(0, 3)).toEqual([1, 2, 0]), { timeout: 4000 });
    expect(userChanges).toEqual([]);
    expect(carousel.shadowRoot!.querySelector('[role="status"]')!.textContent!.trim()).toBe('');
  });

  test('waits while the pointer is over it', async () => {
    const { carousel } = await autoplay();
    const box = viewport(carousel).getBoundingClientRect();
    await movePointer(box.x + 10, box.y + 10);
    const at = carousel.index;
    await wait();
    expect(carousel.index).toBe(at);
    await movePointer(0, 0);
    await vi.waitFor(() => expect(carousel.index).not.toBe(at));
  });

  test('stops when focus comes into it, until asked to start', async () => {
    const { page, carousel } = await autoplay();
    viewport(carousel).focus();
    await settle();
    expect(carousel.playing).toBe(false);
    const at = carousel.index;
    await wait();
    expect(carousel.index).toBe(at);
    expect(await accessibleNames(page, 'button')).toContain('Start automatic slide show');
    viewport(carousel).blur();
    await wait();
    expect(carousel.index).toBe(at);

    toggle(carousel).focus();
    await press('{Enter}');
    expect(carousel.playing).toBe(true);
    await vi.waitFor(() => expect(carousel.index).not.toBe(at));
  });

  test('the control stops it for good and starts it again', async () => {
    const { page, carousel } = await autoplay();
    expect(await accessibleNames(page, 'button')).toContain('Stop automatic slide show');
    await click(toggle(carousel));
    expect(carousel.playing).toBe(false);
    await movePointer(0, 0);
    const at = carousel.index;
    await wait();
    expect(carousel.index).toBe(at);
    await click(toggle(carousel));
    expect(carousel.playing).toBe(true);
    await movePointer(0, 0);
    await vi.waitFor(() => expect(carousel.index).not.toBe(at));
  });

  test('stops once the user moves it', async () => {
    // Without `loop`, the button does nothing if autoplay is at the last slide by then.
    const { carousel } = await autoplay('loop');
    await click(next(carousel));
    expect(carousel.playing).toBe(false);
  });

  test('a script pauses and plays it', async () => {
    const { carousel } = await autoplay();
    carousel.pause();
    const at = carousel.index;
    await wait();
    expect(carousel.index).toBe(at);
    carousel.play();
    await vi.waitFor(() => expect(carousel.index).not.toBe(at));
  });

  test('waits while the page is hidden', async () => {
    const { carousel } = await autoplay();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      const at = carousel.index;
      await wait();
      expect(carousel.index).toBe(at);
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.waitFor(() => expect(carousel.index).not.toBe(at));
    } finally {
      Reflect.deleteProperty(document, 'hidden');
    }
  });

  test('stops when it leaves the page', async () => {
    const { carousel } = await autoplay();
    const changed = vi.fn();
    carousel.remove();
    carousel.addEventListener('carousel-change', changed);
    await wait();
    expect(changed).not.toHaveBeenCalled();
  });
});
