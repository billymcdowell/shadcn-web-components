/**
 * An app wraps these elements in its own, and passes content on through a slot.
 * They must look the same as with the content written straight into them.
 */
import { describe, expect, test } from 'vitest';
import { get, mount, settle } from './helpers.js';
import '../src/index.js';

const icon = '<svg data-icon="inline-start" width="16" height="16"></svg>';

/** The element, and the content that is written into it. */
const cases: Record<string, [open: string, content: string]> = {
  item: [
    '<shadcn-item variant="outline">',
    `<shadcn-item-media variant="icon">${icon}</shadcn-item-media>
     <shadcn-item-content><shadcn-item-title>Title</shadcn-item-title><shadcn-item-description>Text</shadcn-item-description></shadcn-item-content>
     <shadcn-item-actions><shadcn-button size="sm">Open</shadcn-button></shadcn-item-actions>`,
  ],
  alert: [
    '<shadcn-alert>',
    `<svg width="16" height="16"></svg><shadcn-alert-title>Title</shadcn-alert-title>
     <shadcn-alert-description>Text</shadcn-alert-description><shadcn-alert-action><shadcn-button size="xs">Undo</shadcn-button></shadcn-alert-action>`,
  ],
  card: [
    '<shadcn-card>',
    `<shadcn-card-header><shadcn-card-title>Title</shadcn-card-title><shadcn-card-action>Act</shadcn-card-action></shadcn-card-header>
     <shadcn-card-content>Text</shadcn-card-content><shadcn-card-footer>Foot</shadcn-card-footer>`,
  ],
  'card header': [
    '<shadcn-card-header>',
    '<shadcn-card-title>Title</shadcn-card-title><shadcn-card-description>Text</shadcn-card-description><shadcn-card-action><shadcn-button>Act</shadcn-button></shadcn-card-action>',
  ],
  attachment: [
    '<shadcn-attachment>',
    `<shadcn-attachment-media>${icon}</shadcn-attachment-media>
     <shadcn-attachment-content><shadcn-attachment-title>a.txt</shadcn-attachment-title></shadcn-attachment-content>`,
  ],
  button: ['<shadcn-button>', `${icon} Save`],
  badge: ['<shadcn-badge>', `${icon} New`],
  toggle: ['<shadcn-toggle>', `${icon} Bold`],
};

const tagOf = (open: string) => /^<([\w-]+)/.exec(open)![1];
const box = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  return [width, height].map(Math.round);
};
/** Where the parts are, so that a layout with the same outer size still counts as different. */
const layout = (element: Element, content: Iterable<Element>) => {
  const from = element.getBoundingClientRect();
  return [
    box(element),
    ...[...content].map((each) => {
      const at = each.getBoundingClientRect();
      return [each.localName, ...[at.x - from.x, at.y - from.y, at.width, at.height].map(Math.round)];
    }),
  ];
};

describe('content forwarded through a slot', () => {
  test.for(Object.keys(cases))('%s looks the same, also after the content changes', async (name) => {
    const [open, content] = cases[name];
    const tag = tagOf(open);
    const page = await mount(`<div style="width: 400px">${open}${content}</${tag}></div><div style="width: 400px" id="wrapper"></div>`);
    const direct = get(page, tag);
    const wrapper = get(page, '#wrapper');
    wrapper.innerHTML = content;
    wrapper.attachShadow({ mode: 'open' }).innerHTML = `${open}<slot></slot></${tag}>`;
    const forwarded = get(wrapper.shadowRoot!, tag);
    await settle();
    const wanted = layout(direct, direct.children);
    expect(layout(forwarded, wrapper.children)).toEqual(wanted);

    wrapper.replaceChildren(...[...wrapper.childNodes].map((node) => node.cloneNode(true)));
    await settle();
    expect(layout(forwarded, wrapper.children)).toEqual(wanted);
  });

  test('a slot further inside does not change the layout of an item', async () => {
    const page = await mount('<div id="row">Name</div>');
    const row = get(page, '#row');
    row.attachShadow({ mode: 'open' }).innerHTML = `<shadcn-item variant="outline" style="width: 400px">
      <shadcn-item-media variant="icon">${icon}</shadcn-item-media>
      <shadcn-item-content><shadcn-item-title><slot></slot></shadcn-item-title></shadcn-item-content>
      <shadcn-item-actions><shadcn-button size="sm">Open</shadcn-button></shadcn-item-actions>
    </shadcn-item>`;
    await settle();
    const item = get(row.shadowRoot!, 'shadcn-item');
    const before = box(item);
    row.replaceChildren('Other');
    await settle();
    expect(box(item)).toEqual(before);
  });
});
