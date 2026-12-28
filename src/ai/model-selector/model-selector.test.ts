import { describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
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
} from '../../../test/helpers.js';
import './index.js';
import type { AiModelSelector, AiModelSelectorGroup, AiModelSelectorModel } from './index.js';

const providers: AiModelSelectorGroup[] = [
  {
    name: 'OpenAI',
    models: [
      { id: 'gpt-5', name: 'GPT-5' },
      { id: 'gpt-5-mini', name: 'GPT-5 mini' },
    ],
  },
  {
    name: 'Anthropic',
    models: [
      { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
      { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
    ],
  },
];

async function render(attributes = '', models: (AiModelSelectorModel | AiModelSelectorGroup)[] = providers) {
  const page = await mount(
    `<form style="padding: 8px"><shadcn-ai-model-selector name="model" ${attributes}></shadcn-ai-model-selector><button type="reset">Reset</button></form>`,
  );
  const element = get<AiModelSelector>(page, 'shadcn-ai-model-selector');
  element.models = models;
  await settle();
  return { page, element, form: get<HTMLFormElement>(page, 'form') };
}

const root = (element: AiModelSelector) => element.shadowRoot!;
const buttonHost = (element: AiModelSelector) => root(element).querySelector('shadcn-input-group-button')!;
const button = (element: AiModelSelector) => part(buttonHost(element), 'button');
const surface = (element: AiModelSelector) => part(root(element).querySelector('shadcn-popover-content')!, 'content');
const isOpen = (element: AiModelSelector) => surface(element).matches(':popover-open');
const opened = (element: AiModelSelector) => vi.waitFor(() => expect(isOpen(element)).toBe(true));
const closed = (element: AiModelSelector) => vi.waitFor(() => expect(isOpen(element)).toBe(false));
const items = (element: AiModelSelector) => [...root(element).querySelectorAll('shadcn-command-item')];
const item = (element: AiModelSelector, id: string) => get(root(element), `shadcn-command-item[value="${id}"]`);
const highlighted = (element: AiModelSelector) =>
  items(element)
    .filter((each) => each.hasAttribute('data-highlighted'))
    .map((each) => each.value);
const shownText = (element: AiModelSelector) => buttonHost(element).textContent!.replace(/\s+/g, ' ').trim();
const data = (form: HTMLFormElement) => new FormData(form).get('model');
const record = (target: Element, ...names: string[]) => {
  const heard: [string, unknown][] = [];
  for (const name of names) {
    target.addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail ?? null]));
  }
  return heard;
};

describe('shadcn-ai-model-selector', () => {
  test('starts on the first model, named by label and value', async () => {
    const { page, element, form } = await render();

    expect(element.value).toBe('gpt-5');
    expect(data(form)).toBe('gpt-5');
    expect(shownText(element)).toBe('GPT-5');
    expect(await accessibleNames(page, 'button')).toContain('Model: GPT-5');
    expect(button(element).getBoundingClientRect().height).toBe(32);
  });

  test('opens on the chosen model, with providers as groups', async () => {
    const { page, element } = await render('value="claude-sonnet-4-5"');

    await click(buttonHost(element));
    await opened(element);

    await vi.waitFor(() => expect(highlighted(element)).toEqual(['claude-sonnet-4-5']));
    expect(await accessibleNames(page, 'group')).toEqual(expect.arrayContaining(['OpenAI', 'Anthropic']));
    expect(item(element, 'claude-sonnet-4-5').hasAttribute('checked')).toBe(true);
    expect(surface(element).offsetWidth).toBe(192);
    expect((await accessibleNodes(page)).find((node) => node.name === 'Model: Claude Sonnet 4.5')!.expanded).toBe(true);
  });

  test('chooses with the keys, says so once and closes', async () => {
    const { page, element, form } = await render();
    const heard = record(page, 'ai-model-selector-value-change', 'input', 'change', 'command-select', 'popover-open-change', 'command-value-change', 'button-click');

    await press('{Tab}');
    await press('{ArrowDown}');
    await opened(element);
    await vi.waitFor(() => expect(highlighted(element)).toEqual(['gpt-5']));
    await press('{ArrowDown}');
    await press('{Enter}');
    await closed(element);

    expect(element.value).toBe('gpt-5-mini');
    expect(data(form)).toBe('gpt-5-mini');
    expect(heard).toEqual([
      ['ai-model-selector-value-change', { value: 'gpt-5-mini' }],
      ['input', null],
      ['change', null],
    ]);
    await vi.waitFor(() => expect(deepActiveElement()).toBe(button(element)));
    expect(shownText(element)).toBe('GPT-5 mini');
  });

  test('searches by name and provider', async () => {
    const { element } = await render();
    await click(buttonHost(element));
    await opened(element);

    await userEvent.keyboard('haiku');
    await vi.waitFor(() => expect(highlighted(element)).toEqual(['claude-haiku-4-5']));
    await press('{Enter}');
    await closed(element);
    expect(element.value).toBe('claude-haiku-4-5');

    await click(buttonHost(element));
    await opened(element);
    await vi.waitFor(() => expect(items(element).filter((each) => each.checkVisibility())).toHaveLength(4));
    await userEvent.keyboard('zzz');
    await vi.waitFor(() =>
      expect(root(element).querySelector('shadcn-command-empty')!.checkVisibility()).toBe(true),
    );
  });

  test('announces the number of matches in the words given', async () => {
    const { element } = await render('results-text="{count} Treffer"');
    await click(buttonHost(element));
    await opened(element);
    const status = root(element).querySelector('shadcn-command')!.shadowRoot!.querySelector('[role="status"]')!;

    await userEvent.keyboard('claude');

    await vi.waitFor(() => expect(status.textContent).toBe('2 Treffer'));
  });

  test('without search is a menu, where typing a name goes to it', async () => {
    const { element } = await render('search="false" label="Effort" show-label value="medium"', [
      { id: 'low', name: 'Low' },
      { id: 'medium', name: 'Medium' },
      { id: 'high', name: 'High' },
    ]);
    expect(shownText(element)).toBe('Effort Medium');

    await click(buttonHost(element));
    await opened(element);
    await vi.waitFor(() => expect(highlighted(element)).toEqual(['medium']));
    // The layout height, as the menu may still be scaling in.
    expect(root(element).querySelector('shadcn-command-input')!.offsetHeight).toBe(1);

    await userEvent.keyboard('h');
    expect(highlighted(element)).toEqual(['high']);
    await press('{Enter}');
    await closed(element);
    expect(element.value).toBe('high');
  });

  test('can refuse a choice and refuse to open', async () => {
    const { page, element } = await render();
    const changes = record(page, 'change');
    page.addEventListener('ai-model-selector-value-change', (event) => event.preventDefault());

    await click(buttonHost(element));
    await opened(element);
    await click(item(element, 'gpt-5-mini'));
    await settle();
    expect(element.value).toBe('gpt-5');
    expect(isOpen(element)).toBe(true);
    expect(changes).toHaveLength(0);

    await press('{Escape}');
    await closed(element);
    page.addEventListener('ai-model-selector-open-change', (event) => event.preventDefault());
    await click(buttonHost(element));
    await settle();
    expect(element.open).toBe(false);
    expect(isOpen(element)).toBe(false);
  });

  test('fires nothing when a script sets the value or opens it', async () => {
    const { page, element, form } = await render();
    const heard = record(page, 'ai-model-selector-value-change', 'ai-model-selector-open-change', 'input', 'change');

    element.value = 'gpt-5-mini';
    element.open = true;
    await opened(element);
    element.open = false;
    await closed(element);

    expect(data(form)).toBe('gpt-5-mini');
    expect(shownText(element)).toBe('GPT-5 mini');
    expect(heard).toEqual([]);
  });

  test('still says that its button opens a menu after a script sets the value', async () => {
    const { element } = await render();
    const says = () => ['aria-haspopup', 'aria-expanded'].map((name) => button(element).getAttribute(name));
    expect(says()).toEqual(['dialog', 'false']);
    element.value = 'claude-haiku-4-5';
    await settle();
    expect(says()).toEqual(['dialog', 'false']);
    element.models = [...providers];
    await settle();
    expect(says()).toEqual(['dialog', 'false']);
  });

  test('resets to its value attribute, and follows a disabled fieldset', async () => {
    const { page, element, form } = await render('value="gpt-5-mini"');
    element.value = 'claude-haiku-4-5';
    await settle();

    await click(get(page, 'button[type="reset"]'));
    expect(element.value).toBe('gpt-5-mini');
    expect(data(form)).toBe('gpt-5-mini');

    element.disabled = true;
    await settle();
    expect(data(form)).toBeNull();
    expect(button(element).hasAttribute('disabled')).toBe(true);
  });

  test('is required: invalid without a choice, valid with one', async () => {
    const { page, element, form } = await render('required placeholder="Choose a model"');

    expect(element.value).toBe('');
    expect(data(form)).toBeNull();
    expect(shownText(element)).toBe('Choose a model');
    expect(element.validity.valueMissing).toBe(true);
    expect(element.validationMessage).toBe('Please select a model.');
    expect(element.checkValidity()).toBe(false);
    expect(element.reportValidity()).toBe(false);
    await settle();
    expect(element.getAttribute('aria-invalid')).toBe('true');
    // The browser's message must not take the place of the button.
    expect(button(element).getBoundingClientRect().height).toBe(32);
    expect(await accessibleNames(page, 'button')).toContain('Model: Choose a model');

    element.value = 'gpt-5';
    await settle();
    expect(element.checkValidity()).toBe(true);
    expect(element.hasAttribute('aria-invalid')).toBe(false);
  });

  test('is named by a label of the page, with the value described', async () => {
    const page = await mount(
      '<label for="m">Answering model</label><shadcn-ai-model-selector id="m"></shadcn-ai-model-selector>',
    );
    const element = get<AiModelSelector>(page, 'shadcn-ai-model-selector');
    element.models = providers;
    await settle();
    element.requestUpdate();
    await settle();

    const node = (await accessibleNodes(page)).find((each) => each.role === 'button')!;
    expect(node.name).toBe('Answering model');
    expect(node.description).toBe('GPT-5');
  });

  test('keeps untrusted names as text', async () => {
    const { element } = await render('', [{ id: 'x', name: '<img src=x onerror=alert(1)>' }]);
    element.open = true;
    await opened(element);

    expect(root(element).querySelector('img')).toBeNull();
  });

  test('skips a disabled model as the default', async () => {
    const { element } = await render('', [
      { id: 'a', name: 'A', disabled: true },
      { id: 'b', name: 'B' },
    ]);

    expect(element.value).toBe('b');
  });

  test('has nothing for axe to report, open and closed', async () => {
    const { page, element } = await render();
    expect(await axeViolations(page)).toEqual([]);

    await click(buttonHost(element));
    await opened(element);
    await vi.waitFor(() => expect(highlighted(element)).toEqual(['gpt-5']));
    expect(await axeViolations(page)).toEqual([]);
  });
});
