import { describe, expect, test, vi } from 'vitest';
import { accessibleNames, accessibleNodes, axeViolations, frame, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { Avatar, AvatarImage } from './avatar.js';

/** An image that loads. `id` makes it a new one to the browser's cache. */
const picture = (id: string, fill = 'red') =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" id="${id}"><rect width="8" height="8" fill="${fill}"/></svg>`,
  )}`;
const broken = (id: string) => `data:image/png;base64,${btoa(id)}`;
const avatar = (src: string | null, fallback = 'CN', attributes = '') => `
  <shadcn-avatar ${attributes}>
    ${src === null ? '' : `<shadcn-avatar-image src='${src}' alt="Ada"></shadcn-avatar-image>`}
    <shadcn-avatar-fallback>${fallback}</shadcn-avatar-fallback>
  </shadcn-avatar>`;

const shown = (element: Element) => element.getBoundingClientRect().width > 0;
const image = (page: Element) => get<AvatarImage>(page, 'shadcn-avatar-image');
const fallback = (page: Element) => get(page, 'shadcn-avatar-fallback');
const loaded = (page: Element) => vi.waitFor(() => expect(image(page).loadingStatus).toBe('loaded'));
const rect = (page: Element, selector: string) => get(page, selector).getBoundingClientRect();
/** Chromium calls the role `image`, the others `img`. */
const imageNames = async (page: Element) =>
  (await accessibleNodes(page)).filter((node) => node.role === 'image' || node.role === 'img').map((node) => node.name);

describe('shadcn-avatar', () => {
  test('shows the image once it has loaded, and not the fallback', async () => {
    const page = await mount(avatar(picture('one')));
    await loaded(page);
    await settle();

    expect(shown(image(page))).toBe(true);
    expect(shown(fallback(page))).toBe(false);
    expect(await imageNames(page)).toEqual(['Ada']);
  });

  test('shows the fallback while the image is loading', async () => {
    const page = document.createElement('div');
    page.innerHTML = avatar('/nothing/here.png');
    document.body.append(page);

    await image(page).updateComplete;

    expect(image(page).loadingStatus).toBe('loading');
    expect(shown(fallback(page))).toBe(true);
    expect(shown(image(page))).toBe(false);
    page.remove();
  });

  test.each([
    ['fails', broken('nope')],
    ['has no address', ''],
    ['is not there', null],
  ])('shows the fallback when the image %s', async (_, src) => {
    const page = await mount(avatar(src));
    if (src !== null) await vi.waitFor(() => expect(image(page).loadingStatus).toBe('error'));

    expect(shown(fallback(page))).toBe(true);
    if (src !== null) expect(shown(image(page))).toBe(false);
  });

  test('does not show the fallback for an image the browser already has', async () => {
    const src = picture('cached');
    const warm = new Image();
    warm.src = src;
    await warm.decode();
    document.body.append(warm);

    const page = document.createElement('div');
    page.innerHTML = avatar(src);
    document.body.append(page);
    // Before the first paint.
    await frame();

    expect(shown(fallback(page))).toBe(false);
    expect(shown(image(page))).toBe(true);
    page.remove();
    warm.remove();
  });

  test('loads the new image when src changes', async () => {
    const page = await mount(avatar(picture('first')));
    await loaded(page);

    image(page).src = broken('second');
    await vi.waitFor(() => expect(image(page).loadingStatus).toBe('error'));
    await settle();
    expect(shown(fallback(page))).toBe(true);
    expect(shown(image(page))).toBe(false);

    image(page).src = picture('third');
    await loaded(page);
    await settle();
    expect(shown(fallback(page))).toBe(false);
    expect(part(image(page), 'image').getAttribute('src')).toBe(picture('third'));
  });

  test('shows the fallback again when the image is removed, and follows one that is added', async () => {
    const page = await mount(avatar(picture('gone')));
    await loaded(page);

    image(page).remove();
    await settle();
    expect(shown(fallback(page))).toBe(true);

    get(page, 'shadcn-avatar').insertAdjacentHTML('afterbegin', `<shadcn-avatar-image src='${picture('new')}'></shadcn-avatar-image>`);
    await loaded(page);
    await settle();
    expect(shown(fallback(page))).toBe(false);
  });

  test('still fires avatar-image-load and avatar-image-error', async () => {
    const load = vi.fn();
    const error = vi.fn();
    document.addEventListener('avatar-image-load', load);
    document.addEventListener('avatar-image-error', error);

    await mount(avatar(picture('events')) + avatar(broken('events')));

    await vi.waitFor(() => expect([load.mock.calls.length, error.mock.calls.length]).toEqual([1, 1]));
    document.removeEventListener('avatar-image-load', load);
    document.removeEventListener('avatar-image-error', error);
  });

  test('is 24, 32 or 40px, or as large as --avatar-size or the styles on it say', async () => {
    const page = await mount(`
      ${avatar(null, 'A', 'size="sm"')}${avatar(null)}${avatar(null, 'A', 'size="lg"')}
      ${avatar(null, 'A', 'style="--avatar-size: 48px"')}${avatar(null, 'A', 'style="width: 56px; height: 56px"')}`);
    const avatars = [...page.querySelectorAll('shadcn-avatar')];

    expect(avatars.map((each) => part(each, 'avatar').getBoundingClientRect().width)).toEqual([24, 32, 40, 48, 56]);
    expect(avatars.map((each) => each.querySelector('shadcn-avatar-fallback')!.getBoundingClientRect().height)).toEqual([
      24, 32, 40, 48, 56,
    ]);
    expect(avatars[0].dataset).toMatchObject({ slot: 'avatar', size: 'sm' });
  });

  test.each(['ltr', 'rtl'])('%s: the badge sits in the bottom corner at the end', async (dir) => {
    const page = await mount(
      `<div dir="${dir}">${avatar(null).replace('</shadcn-avatar>', '<shadcn-avatar-badge></shadcn-avatar-badge></shadcn-avatar>')}</div>`,
    );
    const circle = rect(page, 'shadcn-avatar');
    const badge = rect(page, 'shadcn-avatar-badge');

    expect(badge.width).toBe(10);
    expect(badge.bottom).toBeCloseTo(circle.bottom, 0);
    expect(dir === 'ltr' ? circle.right - badge.right : badge.left - circle.left).toBeCloseTo(0, 0);
  });

  test('a badge with a label is an image with that name, and without one is silent', async () => {
    const page = await mount(`
      ${avatar(null, 'A').replace('</shadcn-avatar>', '<shadcn-avatar-badge aria-label="Online"></shadcn-avatar-badge></shadcn-avatar>')}
      ${avatar(null, 'B').replace('</shadcn-avatar>', '<shadcn-avatar-badge></shadcn-avatar-badge></shadcn-avatar>')}`);

    expect(await imageNames(page)).toEqual(['Online']);
  });

  test.each(['ltr', 'rtl'])('%s: a group overlaps its avatars by 8px', async (dir) => {
    const page = await mount(`<div dir="${dir}"><shadcn-avatar-group>
      ${avatar(null, 'A')}${avatar(null, 'B')}<shadcn-avatar-group-count>+3</shadcn-avatar-group-count>
    </shadcn-avatar-group></div>`);
    const boxes = [
      ...[...page.querySelectorAll('shadcn-avatar')].map((each) => part(each, 'avatar')),
      part(get(page, 'shadcn-avatar-group-count'), 'count'),
    ].map((each) => each.getBoundingClientRect());

    expect(boxes.map((each) => each.width)).toEqual([32, 32, 32]);
    const step = dir === 'ltr' ? 24 : -24;
    expect([boxes[1].left - boxes[0].left, boxes[2].left - boxes[1].left]).toEqual([step, step]);
    expect(rect(page, 'shadcn-avatar-group').width).toBe(80);
  });

  test.each([
    ['sm', 24],
    ['lg', 40],
  ])('the count of a group of %s avatars is as large as they are', async (size, pixels) => {
    const page = await mount(`<shadcn-avatar-group>
      ${avatar(null, 'A')}<shadcn-avatar-group-count>+3</shadcn-avatar-group-count>
    </shadcn-avatar-group>`);

    get<Avatar>(page, 'shadcn-avatar').size = size as 'sm' | 'lg';
    await settle();

    expect(part(get(page, 'shadcn-avatar-group-count'), 'count').getBoundingClientRect().width).toBe(pixels);
  });

  test('a group with a label is a named group', async () => {
    const page = await mount(`<shadcn-avatar-group aria-label="Reviewers">${avatar(null)}</shadcn-avatar-group>`);

    expect(await accessibleNames(page, 'group')).toEqual(['Reviewers']);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(`
      ${avatar(picture('axe'))}
      <shadcn-avatar-group aria-label="Team">
        ${avatar(null, 'AB', 'size="sm"')}
        ${avatar(null, 'CD').replace('</shadcn-avatar>', '<shadcn-avatar-badge aria-label="Away"></shadcn-avatar-badge></shadcn-avatar>')}
        <shadcn-avatar-group-count>+3</shadcn-avatar-group-count>
      </shadcn-avatar-group>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
