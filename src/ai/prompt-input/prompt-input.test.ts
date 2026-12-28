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
import '../../components/button/button.js';
import '../model-selector/index.js';
import './index.js';
import type { AiPromptInput } from './index.js';

async function render(attributes = '', inside = '', wrapper: 'form' | 'div' = 'form') {
  const page = await mount(
    `<${wrapper} style="width: 480px"><shadcn-ai-prompt-input name="message" ${attributes}>${inside}</shadcn-ai-prompt-input></${wrapper}>`,
  );
  const element = get<AiPromptInput>(page, 'shadcn-ai-prompt-input');
  const submitted: Record<string, unknown>[] = [];
  const form = page.querySelector('form')!;
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    submitted.push({ message: data.get('message'), files: data.getAll('files').map((file) => (file as File).name) });
  });
  return { page, element, form, submitted };
}

const root = (element: AiPromptInput) => element.shadowRoot!;
const textarea = (element: AiPromptInput) =>
  part<HTMLTextAreaElement>(root(element).querySelector('shadcn-input-group-textarea')!, 'textarea');
const sendHost = (element: AiPromptInput) => root(element).querySelector<HTMLElement>('.send')!;
const send = (element: AiPromptInput) => part<HTMLButtonElement>(sendHost(element), 'button');
const attachments = (element: AiPromptInput) =>
  [...root(element).querySelectorAll('shadcn-attachment-title')].map((title) => title.textContent!.trim());
const removeButtons = (element: AiPromptInput) => [...root(element).querySelectorAll('shadcn-attachment-action')];
const picker = (element: AiPromptInput) => root(element).querySelector('input')!;
const file = (name: string, type = 'text/plain', size = 3) => new File(['x'.repeat(size)], name, { type });
const transfer = (...files: File[]) => {
  const data = new DataTransfer();
  for (const each of files) data.items.add(each);
  return data;
};
const pick = async (element: AiPromptInput, ...files: File[]) => {
  picker(element).files = transfer(...files).files;
  picker(element).dispatchEvent(new Event('change'));
  await settle();
};
const record = (target: Element, ...names: string[]) => {
  const heard: [string, unknown][] = [];
  for (const name of names) {
    target.addEventListener(name, (event) => heard.push([name, (event as CustomEvent).detail ?? null]));
  }
  return heard;
};
const type = async (element: AiPromptInput, text: string) => {
  textarea(element).focus();
  await userEvent.keyboard(text);
  await settle();
};

describe('shadcn-ai-prompt-input', () => {
  test('is a named textarea with attach and send buttons', async () => {
    const { page, element } = await render('placeholder="Ask..."');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Message']);
    expect(await accessibleNames(page, 'button')).toEqual(['Attach files', 'Send']);
    expect(textarea(element).placeholder).toBe('Ask...');
    expect(getComputedStyle(textarea(element)).paddingTop).toBe('12px');
    expect(send(element).disabled).toBe(true);
    expect(send(element).getBoundingClientRect().width).toBe(28 + 4);
  });

  test('sends on Enter, adds a line on Shift+Enter, and clears', async () => {
    const { page, element, submitted } = await render();
    const heard = record(page, 'ai-prompt-input-submit', 'textarea-change', 'button-click', 'textarea-focus');

    await type(element, 'one{Shift>}{Enter}{/Shift}two');
    expect(element.value).toBe('one\ntwo');
    await press('{Enter}');
    await settle();

    expect(heard).toEqual([['ai-prompt-input-submit', { text: 'one\ntwo', files: [] }]]);
    expect(submitted).toEqual([{ message: 'one\ntwo', files: [] }]);
    expect(element.value).toBe('');
    expect(textarea(element).value).toBe('');
    expect(deepActiveElement()).toBe(textarea(element));
  });

  test('leaves Enter to an input method that is composing', async () => {
    const { element, submitted } = await render();
    await type(element, 'nihon');
    const enter = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, cancelable: true, ...init });
      textarea(element).dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(enter({ isComposing: true })).toBe(false);
    expect(enter({ keyCode: 229 })).toBe(false);
    expect(submitted).toEqual([]);
    expect(element.value).toBe('nihon');
  });

  test('sends nothing when empty or only spaces, and keeps what a listener refuses', async () => {
    const { page, element, submitted } = await render();

    await type(element, '   {Enter}');
    expect(submitted).toEqual([]);
    expect(send(element).disabled).toBe(true);
    expect(element.submit()).toBe(false);

    page.addEventListener('ai-prompt-input-submit', (event) => event.preventDefault());
    element.value = 'kept';
    await settle();
    await click(sendHost(element));
    expect(element.value).toBe('kept');
    expect(submitted).toEqual([]);
  });

  test('works without a form', async () => {
    const { page, element } = await render('', '', 'div');
    const heard = record(page, 'ai-prompt-input-submit');
    await type(element, 'hello');

    await click(sendHost(element));
    await settle();

    expect(heard).toHaveLength(1);
    expect(element.value).toBe('');
    // The button that was pressed is disabled now, so focus is in the field.
    expect(deepActiveElement()).toBe(textarea(element));
  });

  test('submits, resets, restores and is disabled with its form', async () => {
    const { page, element, form, submitted } = await render('value="draft"');
    expect(new FormData(form).get('message')).toBe('draft');
    expect(element.form).toBe(form);

    element.value = 'changed';
    element.files = [file('a.txt')];
    await settle();
    expect(new FormData(form).get('message')).toBe('changed');
    expect((new FormData(form).get('files') as File).name).toBe('a.txt');

    form.reset();
    await settle();
    expect(element.value).toBe('draft');
    expect(element.files).toEqual([]);

    const fieldset = document.createElement('fieldset');
    fieldset.disabled = true;
    form.append(fieldset);
    fieldset.append(element);
    await settle();
    expect(new FormData(form).has('message')).toBe(false);
    expect(textarea(element).disabled).toBe(true);
    expect(send(element).disabled).toBe(true);
    expect(submitted).toEqual([]);
    expect(page).toBeDefined();
  });

  test('is required: text or a file will do', async () => {
    const { element, submitted } = await render('required');

    expect(element.validity.valueMissing).toBe(true);
    expect(element.validationMessage).toBe('Please write a message.');
    await type(element, '{Enter}');
    expect(submitted).toEqual([]);
    // The browser's message must not take the place of the textarea.
    expect(textarea(element).getBoundingClientRect().height).toBeGreaterThan(0);
    expect(element.getAttribute('aria-invalid')).toBe('true');
    expect(textarea(element).getAttribute('aria-invalid')).toBe('true');

    await pick(element, file('a.txt'));
    expect(element.checkValidity()).toBe(true);
    expect(element.hasAttribute('aria-invalid')).toBe(false);
    element.setCustomValidity('Not yet.');
    expect(element.validationMessage).toBe('Not yet.');
    expect(element.submit()).toBe(false);
  });

  test('keeps the text when the form refuses for another field', async () => {
    const { element, form, submitted } = await render();
    form.insertAdjacentHTML('beforeend', '<input required name="other" />');
    await type(element, 'hello{Enter}');

    expect(submitted).toEqual([]);
    expect(element.value).toBe('hello');
  });

  test('becomes a stop button while a reply runs', async () => {
    const { page, element, submitted } = await render();
    const heard = record(page, 'ai-prompt-input-stop');

    element.status = 'pending';
    await settle();
    expect(await accessibleNames(page, 'button')).toEqual(['Attach files', 'Stop']);
    expect(sendHost(element).querySelector('shadcn-spinner')).not.toBeNull();

    element.status = 'running';
    await settle();
    await type(element, 'next{Enter}');
    expect(submitted).toEqual([]);
    expect(element.value).toBe('next');
    await click(sendHost(element));
    expect(heard).toHaveLength(1);

    element.status = 'error';
    await settle();
    expect(await accessibleNames(page, 'button')).toContain('Send');
  });

  test('does not stop with the second half of the click that sent', async () => {
    const { page, element } = await render('value="go"');
    const heard = record(page, 'ai-prompt-input-stop');
    page.addEventListener('ai-prompt-input-submit', () => (element.status = 'running'));
    const press = (detail: number) =>
      send(element).dispatchEvent(new MouseEvent('click', { detail, bubbles: true, composed: true }));

    press(1);
    await settle();
    press(2);
    expect(heard).toHaveLength(0);
    press(1);
    expect(heard).toHaveLength(1);
  });

  test('takes picked files, shows them, and removes them', async () => {
    const { page, element, form } = await render();
    const heard = record(page, 'ai-prompt-input-files-change', 'input', 'change');

    await pick(element, file('a.txt'), file('b.txt'));

    expect(attachments(element)).toEqual(['a.txt', 'b.txt']);
    expect(heard.map(([name]) => name)).toEqual(['ai-prompt-input-files-change', 'input', 'change']);
    expect(await accessibleNames(page, 'button')).toEqual(['Remove a.txt', 'Remove b.txt', 'Attach files', 'Send']);
    expect(send(element).disabled).toBe(false);
    expect(picker(element).value).toBe('');

    await click(removeButtons(element)[0] as HTMLElement);
    await settle();
    expect(attachments(element)).toEqual(['b.txt']);
    await vi.waitFor(() => expect(deepActiveElement()).toBe(part(removeButtons(element)[0]!, 'button')));
    await press('{Enter}');
    await settle();
    expect(attachments(element)).toEqual([]);
    await vi.waitFor(() => expect(deepActiveElement()).toBe(textarea(element)));
    expect(new FormData(form).get('message')).toBe('');
  });

  test('cuts a long file name short instead of overflowing', async () => {
    const { element } = await render();

    await pick(element, file(`${'a-very-long-name-'.repeat(8)}.log`));

    const chip = root(element).querySelector('shadcn-attachment')!.getBoundingClientRect();
    expect(chip.right).toBeLessThanOrEqual(element.getBoundingClientRect().right);
    expect(removeButtons(element)[0]!.getBoundingClientRect().right).toBeLessThanOrEqual(chip.right);
  });

  test('refuses files by type, size and number, each with an event', async () => {
    const { page, element } = await render('accept=".md, image/*" max-file-size="10" max-files="2"');
    const heard: [string, string][] = [];
    page.addEventListener('ai-prompt-input-file-reject', (event) => {
      const { detail } = event as CustomEvent<{ file: File; reason: string }>;
      heard.push([detail.file.name, detail.reason]);
    });

    await pick(
      element,
      file('a.txt'),
      file('big.md', 'text/markdown', 11),
      file('b.MD', 'text/markdown'),
      file('c.png', 'image/png'),
      file('d.png', 'image/png'),
    );

    expect(attachments(element)).toEqual(['b.MD', 'c.png']);
    expect(heard).toEqual([
      ['a.txt', 'type'],
      ['big.md', 'size'],
      ['d.png', 'count'],
    ]);
    expect(root(element).querySelector('[role="status"]')!.textContent).toBe(
      'a.txt is not a kind of file that can be attached. big.md is too large. d.png was not attached: too many files.',
    );
  });

  test('keeps one file with multiple="false", the last one given', async () => {
    const { element } = await render('multiple="false"');
    expect(picker(element).multiple).toBe(false);

    await pick(element, file('a.txt'));
    await pick(element, file('b.txt'), file('c.txt'));

    expect(attachments(element)).toEqual(['b.txt']);
  });

  test('can refuse a change of files', async () => {
    const { page, element } = await render();
    page.addEventListener('ai-prompt-input-files-change', (event) => event.preventDefault());

    await pick(element, file('a.txt'));

    expect(element.files).toEqual([]);
    expect(attachments(element)).toEqual([]);
  });

  test('takes pasted and dropped files, and pastes text as text', async () => {
    const { element } = await render();
    const paste = (data: DataTransfer) => {
      // Firefox takes no `clipboardData` in the constructor.
      const event = new Event('paste', { bubbles: true, composed: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: data });
      textarea(element).dispatchEvent(event);
      return event.defaultPrevented;
    };
    const drag = (type: string, data: DataTransfer) => {
      const event = new DragEvent(type, { bubbles: true, composed: true, cancelable: true, dataTransfer: data });
      textarea(element).dispatchEvent(event);
      return event.defaultPrevented;
    };

    const words = new DataTransfer();
    words.setData('text/plain', 'just words');
    expect(paste(words)).toBe(false);

    const picture = transfer(file('image.png', 'image/png'));
    picture.setData('text/plain', 'A paragraph that was copied.');
    expect(paste(picture)).toBe(false);

    expect(paste(transfer(file('pasted.png', 'image/png')))).toBe(true);
    expect(drag('dragover', transfer(file('a.txt')))).toBe(true);
    expect(element.hasAttribute('data-dragging')).toBe(true);
    expect(drag('drop', transfer(file('dropped.txt')))).toBe(true);
    expect(element.hasAttribute('data-dragging')).toBe(false);
    await settle();

    expect(attachments(element)).toEqual(['pasted.png', 'dropped.txt']);
    expect(drag('dragover', words)).toBe(false);
  });

  test('takes no files with attachments="false"', async () => {
    const { page, element } = await render('attachments="false"');

    expect(await accessibleNames(page, 'button')).toEqual(['Send']);
    await pick(element, file('a.txt'));
    element.openFileDialog();
    const event = new DragEvent('drop', { cancelable: true, bubbles: true, dataTransfer: transfer(file('a.txt')) });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(element.files).toEqual([]);
  });

  test('releases the picture of a file that goes', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const { element } = await render('value="x"');
    const source = () => root(element).querySelector('img')!.src;

    await pick(element, file('a.png', 'image/png'));
    const first = source();
    await click(removeButtons(element)[0] as HTMLElement);
    await settle();
    expect(revoke).toHaveBeenLastCalledWith(first);

    await pick(element, file('b.png', 'image/png'));
    const second = source();
    element.submit();
    await settle();
    expect(revoke).toHaveBeenLastCalledWith(second);

    await pick(element, file('c.png', 'image/png'));
    const third = source();
    const parent = element.parentElement!;
    element.remove();
    expect(revoke).toHaveBeenLastCalledWith(third);
    parent.append(element);
    await settle();
    expect(source()).not.toBe(third);
    revoke.mockRestore();
  });

  test('keeps untrusted file names as text', async () => {
    const { element } = await render();

    await pick(element, file('<img src=x onerror=alert(1)>'));

    expect(attachments(element)).toEqual(['<img src=x onerror=alert(1)>']);
    expect(root(element).querySelector('img')).toBeNull();
  });

  test('puts tools next to send, and keeps their values in the form', async () => {
    const { element, form } = await render(
      '',
      '<shadcn-ai-model-selector slot="tools" name="model"></shadcn-ai-model-selector><shadcn-button slot="attach" size="sm">More</shadcn-button>',
    );
    const selector = get<HTMLElement & { models: unknown }>(element, 'shadcn-ai-model-selector');
    selector.models = [{ id: 'gpt-5', name: 'GPT-5' }];
    await settle();

    expect(new FormData(form).get('model')).toBe('gpt-5');
    const gap = sendHost(element).getBoundingClientRect().left - selector.getBoundingClientRect().right;
    expect(gap).toBe(8);
    expect(root(element).querySelector('[aria-label="Attach files"]')!.checkVisibility()).toBe(false);
  });

  test('is named by a label of the page', async () => {
    const page = await mount('<label for="p">Ask the agent</label><shadcn-ai-prompt-input id="p"></shadcn-ai-prompt-input>');

    expect(await accessibleNames(page, 'textbox')).toEqual(['Ask the agent']);
    expect((await accessibleNodes(page)).filter((node) => node.role === 'textbox')).toHaveLength(1);
  });

  test('has nothing for axe to report, with files and without', async () => {
    const { page, element } = await render('placeholder="Ask..."');
    expect(await axeViolations(page)).toEqual([]);

    element.files = [file('a.txt'), file('b.png', 'image/png')];
    element.status = 'pending';
    await settle();
    expect(await axeViolations(page)).toEqual([]);
  });
});
