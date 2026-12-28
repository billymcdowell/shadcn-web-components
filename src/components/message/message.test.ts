import { describe, expect, test } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  click,
  get,
  mount,
  part,
  press,
  deepActiveElement,
  settle,
} from '../../../test/helpers.js';
import '../avatar/index.js';
import '../bubble/index.js';
import '../button/index.js';
import './index.js';
import type { Message } from './index.js';

const box = (element: Element) => element.getBoundingClientRect();

const message = ({ align = 'start', variant = 'muted', footer = '', header = '', avatar = true, text = 'Hi' } = {}) => `
  <shadcn-message align="${align}">
    ${avatar ? '<shadcn-message-avatar><shadcn-avatar><shadcn-avatar-fallback>ME</shadcn-avatar-fallback></shadcn-avatar></shadcn-message-avatar>' : ''}
    <shadcn-message-content>
      ${header ? `<shadcn-message-header>${header}</shadcn-message-header>` : ''}
      <shadcn-bubble variant="${variant}"><shadcn-bubble-content>${text}</shadcn-bubble-content></shadcn-bubble>
      ${footer ? `<shadcn-message-footer>${footer}</shadcn-message-footer>` : ''}
    </shadcn-message-content>
  </shadcn-message>`;

const narrow = (markup: string) => `<div style="width: 320px">${markup}</div>`;

const avatar = (page: ParentNode) => get(page, 'shadcn-message-avatar');
const bubble = (page: ParentNode) => get(page, 'shadcn-bubble');
const header = (page: ParentNode) => get(page, 'shadcn-message-header');
const footer = (page: ParentNode) => get(page, 'shadcn-message-footer');

/** Where the text of a header or footer is. */
function textBox(element: Element): DOMRect {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

describe('shadcn-message', () => {
  test('the avatar is at the start, and the message beside it', async () => {
    const page = await mount(narrow(message()));
    expect(box(avatar(page)).right).toBeLessThanOrEqual(box(bubble(page)).left);
    expect(box(bubble(page)).left - box(avatar(page)).right).toBeCloseTo(8, 0);
  });

  test('align="end" puts the avatar and all of the message at the end', async () => {
    const page = await mount(narrow(message({ align: 'end', header: 'Me', footer: 'Delivered' })));
    const end = box(page.firstElementChild!).right;

    expect(box(avatar(page)).right).toBeCloseTo(end, 0);
    expect(box(bubble(page)).right).toBeCloseTo(box(avatar(page)).left - 8, 0);
    expect(textBox(header(page)).right).toBeCloseTo(box(bubble(page)).right - 12, 0);
    expect(textBox(footer(page)).right).toBeCloseTo(box(bubble(page)).right - 12, 0);
  });

  test('right to left the sides swap', async () => {
    const page = await mount(`<div dir="rtl" style="width: 320px">${message()}${message({ align: 'end' })}</div>`);
    const [first, second] = page.querySelectorAll('shadcn-message');
    const side = box(page.firstElementChild!);

    expect(box(avatar(first)).right).toBeCloseTo(side.right, 0);
    expect(box(bubble(first)).right).toBeCloseTo(box(avatar(first)).left - 8, 0);
    expect(box(avatar(second)).left).toBeCloseTo(side.left, 0);
    expect(box(bubble(second)).left).toBeCloseTo(box(avatar(second)).right + 8, 0);
  });

  test('a script can change the side', async () => {
    const page = await mount(narrow(message()));
    const element = get<Message>(page, 'shadcn-message');
    element.align = 'end';
    await settle();

    expect(element.getAttribute('align')).toBe('end');
    expect(box(avatar(page)).right).toBeCloseTo(box(element).right, 0);
    expect(box(bubble(page)).right).toBeCloseTo(box(avatar(page)).left - 8, 0);
  });

  test('the avatar is level with the bubble, with a footer or without', async () => {
    const page = await mount(narrow(message()));
    expect(box(avatar(page)).bottom).toBeCloseTo(box(bubble(page)).bottom, 0);

    const content = get(page, 'shadcn-message-content');
    content.insertAdjacentHTML('beforeend', '<shadcn-message-footer><shadcn-button size="icon" variant="ghost" aria-label="Copy">c</shadcn-button></shadcn-message-footer>');
    await settle();
    // Upstream lifts it by the height of one row of small buttons.
    expect(box(avatar(page)).bottom).toBeCloseTo(box(content).bottom - 32, 0);

    footer(page).remove();
    await settle();
    expect(box(avatar(page)).bottom).toBeCloseTo(box(bubble(page)).bottom, 0);
  });

  test('an empty avatar keeps earlier messages of a group in line', async () => {
    const page = await mount(
      narrow(`<shadcn-message-group>
        <shadcn-message><shadcn-message-avatar></shadcn-message-avatar><shadcn-message-content><shadcn-bubble><shadcn-bubble-content>One</shadcn-bubble-content></shadcn-bubble></shadcn-message-content></shadcn-message>
        ${message({ text: 'Two' })}
      </shadcn-message-group>`),
    );
    const [first, second] = page.querySelectorAll('shadcn-bubble');
    expect(box(first).left).toBeCloseTo(box(second).left, 0);
    expect(box(second).top - box(first).bottom).toBeCloseTo(8, 0);
  });

  test('header and footer are indented like a bubble, and not beside a ghost one', async () => {
    const page = await mount(narrow(message({ avatar: false, header: 'Olivia', footer: 'Read' })));
    const start = () => textBox(header(page)).left - box(page.firstElementChild!).left;
    expect(start()).toBeCloseTo(12, 0);
    expect(textBox(footer(page)).left - box(page.firstElementChild!).left).toBeCloseTo(12, 0);

    bubble(page).setAttribute('variant', 'ghost');
    await settle();
    expect(start()).toBeCloseTo(0, 0);
    expect(textBox(footer(page)).left - box(page.firstElementChild!).left).toBeCloseTo(0, 0);

    bubble(page).remove();
    await settle();
    expect(start()).toBeCloseTo(12, 0);
  });

  test('buttons in the footer are named and can be used', async () => {
    let copied = 0;
    const page = await mount(
      narrow(
        message({ footer: '<shadcn-button size="icon" variant="ghost" aria-label="Copy">c</shadcn-button>' }),
      ),
    );
    const button = get(page, 'shadcn-button');
    button.addEventListener('click', () => (copied += 1));

    expect(await accessibleNames(page, 'button')).toEqual(['Copy']);
    await press('{Tab}');
    expect(deepActiveElement()).toBe(part(button, 'button'));
    await press('{Enter}');
    await click(button);
    expect(copied).toBe(2);
  });

  test('has nothing for axe to report', async () => {
    const page = await mount(
      narrow(message({ header: 'Olivia', footer: 'Delivered' }) + message({ align: 'end', footer: 'Read' })),
    );
    expect(await axeViolations(page)).toEqual([]);
  });
});
