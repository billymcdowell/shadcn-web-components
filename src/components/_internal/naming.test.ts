import { html, LitElement } from 'lit';
import { afterEach, describe, expect, test } from 'vitest';
import { accessibleNodes, get, mount, settle } from '../../../test/helpers.js';
import '../input/index.js';
import '../label/index.js';
import { NamingController } from './naming.js';

/** A stand-in for a dialog: named and described by its own parts. */
class NamedPanel extends LitElement {
  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('section'),
      labelledBy: () => [this.querySelector('h2')],
      describedBy: () => [this.querySelector('p')],
    });
  }

  render() {
    return html`<section role="group"><slot></slot></section>`;
  }
}
customElements.define('test-named-panel', NamedPanel);

const named = async (page: Element, role: string) =>
  (await accessibleNodes(page)).filter((node) => node.role === role).map((node) => [node.name, node.description]);

const referenceProperties = ['ariaLabelledByElements', 'ariaDescribedByElements'] as const;
const saved = referenceProperties.map(
  (name) => [name, Object.getOwnPropertyDescriptor(Element.prototype, name)] as const,
);

afterEach(() => {
  for (const [name, descriptor] of saved) {
    if (descriptor) Object.defineProperty(Element.prototype, name, descriptor);
  }
});

// Without element references the helper copies text, so both ways are tested.
describe.each([
  ['with element references', () => {}],
  ['copying text', () => referenceProperties.forEach((name) => delete (Element.prototype as Partial<Element>)[name])],
] as const)('naming, %s', (_, arrange) => {
  test.each([
    ['aria-label', '<shadcn-input aria-label="Email"></shadcn-input>'],
    ['aria-labelledby', '<span id="n">Email</span><shadcn-input aria-labelledby="n"></shadcn-input>'],
    ['a label with for', '<label for="a">Email</label><shadcn-input id="a"></shadcn-input>'],
    ['a wrapping label', '<label>Email <shadcn-input value="typed"></shadcn-input></label>'],
    ['a shadcn-label', '<shadcn-label for="a">Email</shadcn-label><shadcn-input id="a"></shadcn-input>'],
    ['a wrapping shadcn-label', '<shadcn-label>Email <shadcn-input value="typed"></shadcn-input></shadcn-label>'],
  ])('%s names the control', async (_, markup) => {
    arrange();
    const page = await mount(markup);

    expect(await named(page, 'textbox')).toEqual([['Email', '']]);
  });

  test.each([
    ['aria-describedby', '<p id="d">At least 8 characters</p><shadcn-input aria-label="P" aria-describedby="d"></shadcn-input>'],
    ['aria-description', '<shadcn-input aria-label="P" aria-description="At least 8 characters"></shadcn-input>'],
  ])('%s describes the control', async (_, markup) => {
    arrange();
    const page = await mount(markup);

    expect(await named(page, 'textbox')).toEqual([['P', 'At least 8 characters']]);
  });

  test('follows the text of a label, and labels added and removed later', async () => {
    arrange();
    const page = await mount('<shadcn-input id="a"></shadcn-input>');
    expect(await named(page, 'textbox')).toEqual([['', '']]);

    page.insertAdjacentHTML('afterbegin', '<label for="a">First</label>');
    await settle();
    expect(await named(page, 'textbox')).toEqual([['First', '']]);

    get(page, 'label').textContent = 'Second';
    await settle();
    expect(await named(page, 'textbox')).toEqual([['Second', '']]);

    get(page, 'label').remove();
    await settle();
    expect(await named(page, 'textbox')).toEqual([['', '']]);
  });

  test('finds a description added later, and drops one removed', async () => {
    arrange();
    const page = await mount('<shadcn-input aria-label="P" aria-describedby="late"></shadcn-input>');
    expect(await named(page, 'textbox')).toEqual([['P', '']]);

    page.insertAdjacentHTML('beforeend', '<p id="late">Added later</p>');
    await settle();
    expect(await named(page, 'textbox')).toEqual([['P', 'Added later']]);

    get(page, 'p').remove();
    await settle();
    expect(await named(page, 'textbox')).toEqual([['P', '']]);
  });

  test('what the page says wins over the component’s own parts', async () => {
    arrange();
    const page = await mount(
      `<span id="n">From the page</span>
       <test-named-panel><h2>Own title</h2><p>Own text</p></test-named-panel>
       <test-named-panel aria-label="Label" aria-description="Text"><h2>Own title</h2><p>Own text</p></test-named-panel>
       <test-named-panel aria-labelledby="n" aria-label="Label"><h2>Own title</h2></test-named-panel>`,
    );

    expect(await named(page, 'group')).toEqual([
      ['Own title', 'Own text'],
      ['Label', 'Text'],
      ['From the page', ''],
    ]);
  });

  test('picks up a part added after the component', async () => {
    arrange();
    const page = await mount('<test-named-panel></test-named-panel>');

    get(page, 'test-named-panel').innerHTML = '<h2>Late title</h2>';
    await settle();

    expect(await named(page, 'group')).toEqual([['Late title', '']]);
  });
});

describe('naming', () => {
  test('leaves a single control with the name', async () => {
    const page = await mount('<label for="a">Email</label><shadcn-input id="a" aria-label="Work email"></shadcn-input>');
    const carriers = (await accessibleNodes(page)).filter(
      (node) => node.name === 'Work email' && node.role !== 'generic',
    );

    expect(carriers.map((node) => node.role)).toEqual(['textbox']);
  });
});
