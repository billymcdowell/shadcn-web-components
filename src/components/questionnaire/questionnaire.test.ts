import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  accessibleNames,
  axeViolations,
  cleanup,
  click,
  deepActiveElement,
  get,
  holdPointer,
  mount,
  movePointer,
  part,
  press,
  settle,
  userEvent,
} from '../../../test/helpers.js';
import '../card/index.js';
import '../dialog/index.js';
import './index.js';
import type { Questionnaire, QuestionnaireChoice, QuestionnaireInput, QuestionnaireItem } from './index.js';

afterEach(cleanup);

const actions = `<shadcn-questionnaire-actions>
  <shadcn-questionnaire-previous></shadcn-questionnaire-previous>
  <shadcn-questionnaire-skip></shadcn-questionnaire-skip>
  <shadcn-questionnaire-next></shadcn-questionnaire-next>
  <shadcn-questionnaire-submit></shadcn-questionnaire-submit>
</shadcn-questionnaire-actions>`;

const choices = (...values: string[]) =>
  values
    .map((value) => `<shadcn-questionnaire-choice value="${value}">Choose ${value}</shadcn-questionnaire-choice>`)
    .join('');

const direction = `<shadcn-questionnaire-item name="direction" required>
  <shadcn-questionnaire-title>What next?</shadcn-questionnaire-title>
  <shadcn-questionnaire-description>Choose a direction.</shadcn-questionnaire-description>
  <shadcn-questionnaire-choices>
    ${choices('delegation', 'questions', 'both')}
    <shadcn-questionnaire-input aria-label="Another answer" placeholder="Type…"></shadcn-questionnaire-input>
  </shadcn-questionnaire-choices>
  <shadcn-questionnaire-error></shadcn-questionnaire-error>
</shadcn-questionnaire-item>`;

const signals = `<shadcn-questionnaire-item name="signals" multiple>
  <shadcn-questionnaire-title>Which signals?</shadcn-questionnaire-title>
  <shadcn-questionnaire-choices>${choices('speed', 'quality', 'cost')}</shadcn-questionnaire-choices>
  <shadcn-questionnaire-error></shadcn-questionnaire-error>
</shadcn-questionnaire-item>`;

const notes = `<shadcn-questionnaire-item name="notes" required>
  <shadcn-questionnaire-title>Anything else?</shadcn-questionnaire-title>
  <shadcn-questionnaire-input aria-label="Note"></shadcn-questionnaire-input>
  <shadcn-questionnaire-error></shadcn-questionnaire-error>
</shadcn-questionnaire-item>`;

interface Flow {
  root: HTMLDivElement;
  form: HTMLFormElement;
  quiz: Questionnaire;
  item(name: string): QuestionnaireItem;
  submitted: string[][];
}

async function flow(items = direction + signals + notes, attributes = '', around = ''): Promise<Flow> {
  const root = await mount(
    `<form>${around}<shadcn-questionnaire ${attributes}>
      <shadcn-questionnaire-progress></shadcn-questionnaire-progress>
      ${items}
      ${actions}
    </shadcn-questionnaire></form>`,
  );
  const form = get<HTMLFormElement>(root, 'form');
  const submitted: string[][] = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitted.push([...new FormData(form)].map(([name, value]) => `${name}=${String(value)}`));
  });
  return {
    root,
    form,
    quiz: get<Questionnaire>(root, 'shadcn-questionnaire'),
    item: (name) => get<QuestionnaireItem>(root, `shadcn-questionnaire-item[name="${name}"]`),
    submitted,
  };
}

const choice = (scope: ParentNode, value: string) =>
  get<QuestionnaireChoice>(scope, `shadcn-questionnaire-choice[value="${value}"]`);
const radio = (scope: ParentNode, value: string) => part<HTMLInputElement>(choice(scope, value), 'choice-input');
const field = (scope: ParentNode) =>
  part<HTMLInputElement>(get<QuestionnaireInput>(scope, 'shadcn-questionnaire-input'), 'input');

type Action = 'previous' | 'skip' | 'next' | 'submit';
const action = (root: ParentNode, name: Action) => get(root, `shadcn-questionnaire-${name}`);
const shown = (element: Element) => (element as HTMLElement).checkVisibility();
const actionButton = (root: ParentNode, name: Action) =>
  part(get(action(root, name).shadowRoot!, 'shadcn-button'), 'button');

async function use(root: ParentNode, name: Action): Promise<void> {
  await click(actionButton(root, name));
}

async function pick(scope: ParentNode, value: string): Promise<void> {
  await click(radio(scope, value));
}

const group = (item: QuestionnaireItem) => part(item, 'item');
const isFocused = (element: Element) => deepActiveElement() === element;
const progress = (root: ParentNode) => part(get(root, 'shadcn-questionnaire-progress'), 'progress');
const errorText = (item: QuestionnaireItem) => {
  const error = get(item, 'shadcn-questionnaire-error');
  if (!shown(error)) return '';
  const slot = part(error, 'error').querySelector('slot')!;
  const nodes = slot.assignedNodes();
  return (nodes.length ? nodes : [...slot.childNodes])
    .filter((node) => node.nodeType !== Node.COMMENT_NODE)
    .map((node) => node.textContent)
    .join('')
    .trim();
};

function record(target: EventTarget, ...types: string[]): [string, unknown][] {
  const seen: [string, unknown][] = [];
  for (const type of types) {
    target.addEventListener(type, (event) => seen.push([type, (event as CustomEvent).detail ?? null]));
  }
  return seen;
}

const cancel = (target: EventTarget, type: string) =>
  target.addEventListener(type, (event) => event.preventDefault());

describe('shadcn-questionnaire', () => {
  describe('steps', () => {
    it('shows the first question and the actions that fit it', async () => {
      const { root, item } = await flow();
      expect(shown(item('direction'))).toBe(true);
      expect(shown(item('signals'))).toBe(false);
      expect(shown(action(root, 'previous'))).toBe(false);
      expect(shown(action(root, 'skip'))).toBe(false);
      expect(shown(action(root, 'next'))).toBe(true);
      expect(shown(action(root, 'submit'))).toBe(false);
    });

    it('starts at default-item', async () => {
      const { root, item } = await flow(undefined, 'default-item="notes"');
      expect(shown(item('notes'))).toBe(true);
      expect(shown(action(root, 'next'))).toBe(false);
      expect(shown(action(root, 'submit'))).toBe(true);
    });

    it('tells the progress', async () => {
      const { root, quiz } = await flow();
      const bar = progress(root);
      expect(bar.getAttribute('role')).toBe('progressbar');
      expect(bar.getAttribute('aria-valuenow')).toBe('1');
      expect(bar.getAttribute('aria-valuemax')).toBe('3');
      expect(bar.getAttribute('aria-valuetext')).toBe('Question 1 of 3');
      expect(bar.textContent).toContain('Question 1 of 3');
      expect([quiz.current, quiz.total]).toEqual([1, 3]);
    });

    it('takes a progress text of its own', async () => {
      const { root } = await flow();
      (get(root, 'shadcn-questionnaire-progress') as HTMLElement & { format: string }).format = '{current} / {total}';
      await settle();
      expect(progress(root).getAttribute('aria-valuetext')).toBe('1 / 3');
    });

    it('goes on and back, keeping the answers and moving focus', async () => {
      const { root, quiz, item } = await flow();
      await pick(root, 'questions');
      await use(root, 'next');
      expect(quiz.item).toBe('signals');
      expect(shown(item('signals'))).toBe(true);
      expect(shown(item('direction'))).toBe(false);
      expect(isFocused(group(item('signals')))).toBe(true);

      await use(root, 'previous');
      expect(quiz.item).toBe('direction');
      expect(isFocused(group(item('direction')))).toBe(true);
      expect(radio(root, 'questions').checked).toBe(true);
    });

    it('holds a required question until it is answered', async () => {
      const { root, quiz, item } = await flow();
      await use(root, 'next');
      expect(quiz.item).toBe('direction');
      expect(errorText(item('direction'))).toBe('Choose an answer to continue.');
      expect(isFocused(radio(root, 'delegation'))).toBe(true);
      expect(radio(root, 'delegation').getAttribute('aria-invalid')).toBe('true');

      await pick(root, 'both');
      expect(errorText(item('direction'))).toBe('');
      expect(radio(root, 'delegation').hasAttribute('aria-invalid')).toBe(false);
    });

    it('asks for an answer or a skip on an optional question', async () => {
      const { root, quiz, item, submitted } = await flow(undefined, 'default-item="signals"');
      await use(root, 'next');
      expect(quiz.item).toBe('signals');
      expect(errorText(item('signals'))).toBe('Choose an answer or skip this question.');

      await pick(item('signals'), 'speed');
      await use(root, 'skip');
      expect(quiz.item).toBe('notes');
      expect(item('signals').status).toBe('skipped');
      expect(item('signals').value).toEqual([]);
      expect(radio(item('signals'), 'speed').checked).toBe(false);
      expect(submitted).toEqual([]);
    });

    it('shows a question a script chooses, without events', async () => {
      const { quiz, item } = await flow();
      const seen = record(quiz, 'questionnaire-item-change');
      quiz.item = 'notes';
      await settle();
      expect(shown(item('notes'))).toBe(true);
      expect(seen).toEqual([]);
      expect(isFocused(group(item('notes')))).toBe(false);
    });

    it('moves focus with a script’s step when focus was inside', async () => {
      const { quiz, item } = await flow();
      radio(item('direction'), 'both').focus();
      quiz.item = 'signals';
      await settle();
      expect(isFocused(group(item('signals')))).toBe(true);
    });

    it('asks before a step, and stays when refused', async () => {
      const { root, quiz } = await flow();
      const seen = record(quiz, 'questionnaire-item-change');
      await pick(root, 'both');
      await use(root, 'next');
      expect(seen).toEqual([['questionnaire-item-change', { item: 'signals', previousItem: 'direction' }]]);
      cancel(quiz, 'questionnaire-item-change');
      await use(root, 'previous');
      expect(quiz.item).toBe('signals');
    });

    it('leaves disabled questions out', async () => {
      const { root, quiz, item, submitted } = await flow();
      item('signals').disabled = true;
      await settle();
      expect(quiz.total).toBe(2);
      await pick(root, 'both');
      await use(root, 'next');
      expect(quiz.item).toBe('notes');
      await userEvent.fill(field(item('notes')), 'Done');
      await use(root, 'submit');
      expect(submitted).toEqual([['direction=both', 'notes=Done']]);

      item('signals').disabled = false;
      await settle();
      expect([quiz.current, quiz.total]).toEqual([3, 3]);
    });

    it('moves off a question that becomes disabled', async () => {
      const { quiz, item } = await flow();
      item('direction').disabled = true;
      await settle();
      expect(quiz.item).toBe('signals');
    });

    it('finds its parts inside the layout of other components', async () => {
      const root = await mount(`<shadcn-questionnaire>
        <shadcn-card>
          <shadcn-card-content>
            <shadcn-questionnaire-item name="a" required>
              <shadcn-card-header>
                <shadcn-questionnaire-title>First?</shadcn-questionnaire-title>
                <shadcn-card-action>
                  <shadcn-questionnaire-progress></shadcn-questionnaire-progress>
                </shadcn-card-action>
              </shadcn-card-header>
              ${choices('x')}
            </shadcn-questionnaire-item>
            <shadcn-questionnaire-item name="b">
              <shadcn-questionnaire-title>Second?</shadcn-questionnaire-title>
              ${choices('y')}
            </shadcn-questionnaire-item>
          </shadcn-card-content>
          <shadcn-card-footer>${actions}</shadcn-card-footer>
        </shadcn-card>
      </shadcn-questionnaire>`);
      const first = get<QuestionnaireItem>(root, 'shadcn-questionnaire-item');
      expect(progress(root).getAttribute('aria-valuetext')).toBe('Question 1 of 2');
      expect(await accessibleNames(first, 'group')).toContain('First?');
      await pick(first, 'x');
      await use(root, 'next');
      expect(get<Questionnaire>(root, 'shadcn-questionnaire').item).toBe('b');
    });

    it('works in a dialog, keeping focus in it', async () => {
      const root = await mount(`<shadcn-dialog open>
        <shadcn-dialog-content aria-label="Clarification">
          <form><shadcn-questionnaire>${direction}${signals}${actions}</shadcn-questionnaire></form>
        </shadcn-dialog-content>
      </shadcn-dialog>`);
      const submitted: Event[] = [];
      get(root, 'form').addEventListener('submit', (event) => {
        event.preventDefault();
        submitted.push(event);
      });
      const [first, second] = [...root.querySelectorAll('shadcn-questionnaire-item')];
      await pick(first!, 'both');
      await use(root, 'next');
      expect(isFocused(group(second!))).toBe(true);
      await pick(second!, 'cost');
      await use(root, 'submit');
      expect(submitted).toHaveLength(1);
    });

    it('does what the buttons do from its methods', async () => {
      const { quiz, item } = await flow();
      const seen = record(quiz, 'questionnaire-item-change');
      quiz.next();
      await settle();
      expect(quiz.item).toBe('direction');
      expect(errorText(item('direction'))).not.toBe('');
      item('direction').value = 'both';
      quiz.next();
      await settle();
      expect(quiz.item).toBe('signals');
      quiz.previous();
      await settle();
      expect(quiz.item).toBe('direction');
      expect(seen).toHaveLength(2);
    });
  });

  describe('answers', () => {
    it('takes one of several', async () => {
      const { item, quiz } = await flow();
      const direction = item('direction');
      const seen = record(quiz, 'input', 'change');
      await pick(direction, 'delegation');
      await pick(direction, 'both');
      expect(radio(direction, 'delegation').checked).toBe(false);
      expect(radio(direction, 'both').checked).toBe(true);
      expect(choice(direction, 'both').checked).toBe(true);
      expect(direction.value).toBe('both');
      expect(direction.status).toBe('answered');
      expect(seen.map(([type]) => type)).toEqual(['input', 'change', 'input', 'change']);
    });

    it('takes several', async () => {
      const { item } = await flow(signals);
      const signalsItem = item('signals');
      await pick(signalsItem, 'cost');
      await pick(signalsItem, 'speed');
      expect(signalsItem.value).toEqual(['speed', 'cost']);
      await pick(signalsItem, 'cost');
      expect(signalsItem.value).toEqual(['speed']);
    });

    it('selects with a click on the text of the card', async () => {
      const { item } = await flow(`<shadcn-questionnaire-item name="a">
        <shadcn-questionnaire-choices>
          <shadcn-questionnaire-choice value="one">
            <span>First</span>
            <shadcn-questionnaire-choice-description>The first one.</shadcn-questionnaire-choice-description>
          </shadcn-questionnaire-choice>
          <shadcn-questionnaire-choice value="two">Second</shadcn-questionnaire-choice>
        </shadcn-questionnaire-choices>
      </shadcn-questionnaire-item>`);
      // The control lies over the content, so the pointer goes where the text is.
      const box = get(item('a'), 'shadcn-questionnaire-choice-description').getBoundingClientRect();
      await movePointer(box.x + 4, box.y + box.height / 2);
      await holdPointer(true);
      await holdPointer(false);
      await settle();
      expect(item('a').value).toBe('one');
    });

    it('takes free text instead of a choice, and a choice instead of the text', async () => {
      const { item } = await flow();
      const direction = item('direction');
      await pick(direction, 'both');
      await userEvent.fill(field(direction), 'Something else');
      expect(direction.value).toBe('Something else');
      expect(radio(direction, 'both').checked).toBe(false);

      await pick(direction, 'questions');
      expect(direction.value).toBe('questions');
      expect(field(direction).value).toBe('Something else');

      await userEvent.fill(field(direction), '');
      expect(direction.value).toBe('questions');
    });

    it('adds free text to several choices', async () => {
      const { item } = await flow(`<shadcn-questionnaire-item name="m" multiple>
        ${choices('a', 'b')}<shadcn-questionnaire-input aria-label="Other"></shadcn-questionnaire-input>
      </shadcn-questionnaire-item>`);
      await pick(item('m'), 'b');
      await userEvent.fill(field(item('m')), 'c');
      expect(item('m').value).toEqual(['b', 'c']);
      await userEvent.fill(field(item('m')), '   ');
      expect(item('m').value).toEqual(['b']);
    });

    it('asks before an answer, and keeps the old one when refused', async () => {
      const { item, quiz } = await flow();
      const direction = item('direction');
      await pick(direction, 'delegation');
      const seen = record(quiz, 'questionnaire-value-change', 'change');
      cancel(quiz, 'questionnaire-value-change');
      await pick(direction, 'both');
      expect(radio(direction, 'both').checked).toBe(false);
      expect(radio(direction, 'delegation').checked).toBe(true);
      await userEvent.fill(field(direction), 'x');
      expect(field(direction).value).toBe('');
      expect(direction.value).toBe('delegation');
      expect(seen).toEqual([
        ['questionnaire-value-change', { name: 'direction', value: 'both' }],
        ['questionnaire-value-change', { name: 'direction', value: 'x' }],
      ]);
    });

    it('tells when the status changes', async () => {
      const { item, quiz, root } = await flow(undefined, 'default-item="signals"');
      const seen = record(quiz, 'questionnaire-status-change');
      await pick(item('signals'), 'cost');
      await pick(item('signals'), 'cost');
      await use(root, 'skip');
      expect(seen.map(([, detail]) => (detail as { status: string }).status)).toEqual([
        'answered',
        'unanswered',
        'skipped',
      ]);
    });

    it('lets a script set answers without events', async () => {
      const { item, quiz } = await flow();
      const seen = record(
        quiz,
        'input',
        'change',
        'questionnaire-value-change',
        'questionnaire-status-change',
        'questionnaire-item-change',
      );
      const direction = item('direction');
      const input = get<QuestionnaireInput>(direction, 'shadcn-questionnaire-input');
      choice(direction, 'both').checked = true;
      await settle();
      expect(direction.value).toBe('both');
      input.value = 'Mine';
      await settle();
      expect(direction.value).toBe('Mine');
      expect(choice(direction, 'both').checked).toBe(false);
      direction.value = 'questions';
      await settle();
      expect(radio(direction, 'questions').checked).toBe(true);
      item('signals').value = ['cost', 'speed'];
      await settle();
      expect(item('signals').value).toEqual(['speed', 'cost']);
      expect(seen).toEqual([]);
    });
  });

  describe('in a form', () => {
    it('submits every answer under its name', async () => {
      const { root, item, submitted, quiz } = await flow();
      const seen = record(quiz, 'questionnaire-submit');
      await pick(root, 'questions');
      await use(root, 'next');
      await pick(item('signals'), 'speed');
      await pick(item('signals'), 'cost');
      await use(root, 'next');
      await userEvent.fill(field(item('notes')), 'Ship it');
      await use(root, 'submit');
      expect(submitted).toEqual([['direction=questions', 'signals=speed', 'signals=cost', 'notes=Ship it']]);
      expect(seen).toEqual([
        [
          'questionnaire-submit',
          { values: { direction: 'questions', signals: ['speed', 'cost'], notes: 'Ship it' } },
        ],
      ]);
    });

    it('does not submit when the submit event is refused', async () => {
      const { root, submitted, quiz } = await flow(direction);
      cancel(quiz, 'questionnaire-submit');
      await pick(root, 'both');
      await use(root, 'submit');
      expect(submitted).toEqual([]);
    });

    it('goes back to the first question that is not done', async () => {
      const { root, item, quiz, submitted } = await flow(undefined, 'default-item="notes"');
      await userEvent.fill(field(item('notes')), 'x');
      await use(root, 'submit');
      expect(submitted).toEqual([]);
      expect(quiz.item).toBe('direction');
      expect(errorText(item('direction'))).toBe('Choose an answer to continue.');
      expect(isFocused(radio(item('direction'), 'delegation'))).toBe(true);
    });

    it('goes to what is missing when another button submits the form', async () => {
      const { root, item, quiz, form, submitted } = await flow(undefined, '', '<button type="submit">Send</button>');
      item('direction').value = 'both';
      await click(get(form, 'button'));
      await settle();
      expect(submitted).toEqual([]);
      expect(quiz.item).toBe('signals');
      expect(errorText(item('signals'))).not.toBe('');
      expect(shown(root)).toBe(true);
    });

    it('stays where it is when a script only checks', async () => {
      const { form, quiz, item } = await flow(undefined, 'default-item="notes"');
      expect(form.checkValidity()).toBe(false);
      await settle();
      expect(quiz.item).toBe('notes');
      expect(errorText(item('notes'))).toBe('');
    });

    it('reports validity on each question', async () => {
      const { item } = await flow();
      const direction = item('direction');
      expect(direction.validity.valueMissing).toBe(true);
      direction.value = 'both';
      expect(direction.validity.valid).toBe(true);
      direction.setCustomValidity('No');
      expect(direction.validationMessage).toBe('No');
    });

    it('can be reset to where the page had it', async () => {
      const items = `<shadcn-questionnaire-item name="change" required>
          <shadcn-questionnaire-choice value="small" checked>Small</shadcn-questionnaire-choice>
          <shadcn-questionnaire-choice value="large">Large</shadcn-questionnaire-choice>
        </shadcn-questionnaire-item>
        <shadcn-questionnaire-item name="checks" multiple required>
          <shadcn-questionnaire-choice value="tests" checked>Tests</shadcn-questionnaire-choice>
          <shadcn-questionnaire-choice value="types" checked>Types</shadcn-questionnaire-choice>
        </shadcn-questionnaire-item>
        <shadcn-questionnaire-item name="note">
          <shadcn-questionnaire-input aria-label="Note" value="Keep it"></shadcn-questionnaire-input>
        </shadcn-questionnaire-item>`;
      const { item, quiz, form } = await flow(items, 'default-item="checks"');
      const values = () => [...new FormData(form)].map(([name, value]) => `${name}=${String(value)}`);
      const saved = ['change=small', 'checks=tests', 'checks=types', 'note=Keep it'];
      expect(values()).toEqual(saved);
      item('change').value = 'large';
      item('checks').value = [];
      get<QuestionnaireInput>(item('note'), 'shadcn-questionnaire-input').value = 'Changed';
      quiz.item = 'note';
      await settle();
      form.reset();
      await settle();
      expect(values()).toEqual(saved);
      expect(quiz.item).toBe('checks');
      expect(field(item('note')).value).toBe('Keep it');
    });

    it('takes back a state the browser restores', async () => {
      const { item, form } = await flow();
      const direction = item('direction');
      const input = get<QuestionnaireInput>(direction, 'shadcn-questionnaire-input');
      input.value = 'Remembered';
      await settle();
      let state: unknown;
      const internals = (direction as unknown as { elementInternals: ElementInternals }).elementInternals;
      const spy = vi.spyOn(internals, 'setFormValue').mockImplementation((_value, kept) => (state = kept));
      direction.requestUpdate();
      await settle();
      spy.mockRestore();
      form.reset();
      await settle();
      expect(direction.value).toBe('');
      (direction as unknown as { formStateRestoreCallback(state: unknown): void }).formStateRestoreCallback(state);
      await settle();
      expect(direction.value).toBe('Remembered');
      expect(field(direction).value).toBe('Remembered');
    });

    it('is disabled by a fieldset', async () => {
      const root = await mount(`<fieldset disabled><shadcn-questionnaire>${direction}</shadcn-questionnaire></fieldset>`);
      await settle();
      expect(radio(root, 'both').disabled).toBe(true);
      expect(field(root).disabled).toBe(true);
    });

    it('follows a fieldset that is disabled later', async () => {
      const root = await mount(`<fieldset><shadcn-questionnaire>${direction}</shadcn-questionnaire></fieldset>`);
      const fieldset = get<HTMLFieldSetElement>(root, 'fieldset');
      fieldset.disabled = true;
      await settle();
      expect(radio(root, 'both').disabled).toBe(true);
      expect(field(root).disabled).toBe(true);
      fieldset.disabled = false;
      await settle();
      expect(radio(root, 'both').disabled).toBe(false);
    });

    it('tells the status of the next answer after a reset', async () => {
      const { item, quiz, form } = await flow(signals);
      const seen = record(quiz, 'questionnaire-status-change');
      await pick(item('signals'), 'cost');
      form.reset();
      await settle();
      await pick(item('signals'), 'cost');
      expect(seen.map(([, detail]) => (detail as { status: string }).status)).toEqual(['answered', 'answered']);
    });

    it('takes answers that arrive after the question', async () => {
      const root = await mount('<shadcn-questionnaire><shadcn-questionnaire-item name="late"></shadcn-questionnaire-item></shadcn-questionnaire>');
      const late = get<QuestionnaireItem>(root, 'shadcn-questionnaire-item');
      late.value = 'b';
      late.insertAdjacentHTML('beforeend', choices('a', 'b'));
      await settle();
      expect(radio(late, 'b').checked).toBe(true);
      await pick(late, 'a');
      expect(late.value).toBe('a');
    });

    it('works without a form', async () => {
      const root = await mount(`<shadcn-questionnaire>${direction}${actions}</shadcn-questionnaire>`);
      const seen = record(root, 'questionnaire-submit');
      await pick(root, 'both');
      await use(root, 'submit');
      expect(seen).toEqual([['questionnaire-submit', { values: { direction: 'both' } }]]);
    });
  });

  describe('keyboard', () => {
    it('chooses by number', async () => {
      const { root, item, quiz } = await flow(undefined, 'shortcuts="numbers"');
      const badge = part(choice(root, 'questions'), 'choice-shortcut');
      expect(badge.textContent?.trim()).toBe('2');
      expect(shown(badge)).toBe(true);
      expect(radio(root, 'questions').getAttribute('aria-keyshortcuts')).toBe('2');
      group(item('direction')).focus();
      await press('2');
      expect(item('direction').value).toBe('questions');
      expect(isFocused(radio(root, 'questions'))).toBe(true);
      await press('9');
      expect(item('direction').value).toBe('questions');
      expect(quiz.item).toBe('direction');
    });

    it('chooses by letter, in the question shown only', async () => {
      const { item } = await flow(undefined, 'shortcuts="letters" default-item="signals"');
      group(item('signals')).focus();
      await press('c');
      await press('a');
      expect(item('signals').value).toEqual(['speed', 'cost']);
      await press('a');
      expect(item('signals').value).toEqual(['cost']);
      expect(item('direction').value).toBe('');
    });

    it('leaves keys alone in a text field', async () => {
      const { item } = await flow(undefined, 'shortcuts="numbers"');
      await click(field(item('direction')));
      await press('1');
      expect(field(item('direction')).value).toBe('1');
      expect(item('direction').value).toBe('1');
    });

    it('has no badges without shortcuts', async () => {
      const { root, item } = await flow();
      expect(shown(part(choice(root, 'both'), 'choice-shortcut'))).toBe(false);
      group(item('direction')).focus();
      await press('1');
      expect(item('direction').value).toBe('');
    });

    it('numbers enabled choices only', async () => {
      const { root } = await flow(
        `<shadcn-questionnaire-item name="a">
          <shadcn-questionnaire-choice value="x" disabled>X</shadcn-questionnaire-choice>
          <shadcn-questionnaire-choice value="y">Y</shadcn-questionnaire-choice>
        </shadcn-questionnaire-item>`,
        'shortcuts="numbers"',
      );
      expect(part(choice(root, 'y'), 'choice-shortcut').textContent?.trim()).toBe('1');
    });

    it('is one tab stop for radios, and arrows choose', async () => {
      const { item } = await flow();
      const direction = item('direction');
      radio(direction, 'delegation').focus();
      await press('{ArrowDown}');
      expect(isFocused(radio(direction, 'questions'))).toBe(true);
      expect(direction.value).toBe('questions');
      await press('{ArrowUp}');
      await press('{ArrowUp}');
      expect(isFocused(field(direction))).toBe(true);
      await press('{ArrowUp}');
      expect(direction.value).toBe('both');
      await press('{Tab}');
      expect(isFocused(field(direction))).toBe(true);
      await press('{Shift>}{Tab}{/Shift}');
      expect(isFocused(radio(direction, 'both'))).toBe(true);
    });

    it('moves among checkboxes without changing them', async () => {
      const { item } = await flow(signals);
      radio(item('signals'), 'speed').focus();
      await press('{ArrowDown}');
      expect(isFocused(radio(item('signals'), 'quality'))).toBe(true);
      expect(item('signals').value).toEqual([]);
      await press(' ');
      expect(item('signals').value).toEqual(['quality']);
    });

    it('goes to an answer from the question itself', async () => {
      const { item } = await flow();
      group(item('direction')).focus();
      await press('{ArrowDown}');
      expect(isFocused(radio(item('direction'), 'delegation'))).toBe(true);
    });

    it('steps with left and right, following the direction', async () => {
      for (const dir of ['ltr', 'rtl']) {
        const { item, quiz } = await flow(undefined, `default-item="signals" dir="${dir}"`);
        const [back, on] = dir === 'ltr' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
        group(item('signals')).focus();
        await press(on);
        expect(quiz.item).toBe('signals');
        await press(back);
        expect(quiz.item).toBe('direction');
        item('direction').value = 'both';
        await settle();
        await press(on);
        expect(quiz.item).toBe('signals');
        await cleanup();
      }
    });

    it('goes on with Enter on a chosen answer', async () => {
      const { item, quiz, submitted } = await flow();
      radio(item('direction'), 'delegation').focus();
      await press('{Enter}');
      expect(quiz.item).toBe('direction');
      await press(' ');
      await press('{Enter}');
      expect(quiz.item).toBe('signals');
      expect(submitted).toEqual([]);
    });

    it('goes on with Enter in a filled text field, and submits at the end', async () => {
      const { item, submitted } = await flow(notes);
      await click(field(item('notes')));
      await press('{Enter}');
      expect(submitted).toEqual([]);
      await userEvent.keyboard('Hello');
      await press('{Enter}');
      await settle();
      expect(submitted).toEqual([['notes=Hello']]);
    });

    it('goes on with Control+Enter from anywhere', async () => {
      const { item, quiz } = await flow();
      item('direction').value = 'both';
      group(item('direction')).focus();
      await press('{Control>}{Enter}{/Control}');
      expect(quiz.item).toBe('signals');
    });
  });

  describe('accessibility', () => {
    it('names each question and its answers', async () => {
      const { item } = await flow();
      expect(await accessibleNames(item('direction'), 'group')).toContain('What next?');
      expect(await accessibleNames(item('direction'), 'radio')).toContain('Choose both');
      expect(await accessibleNames(item('direction'), 'textbox')).toContain('Another answer');
    });

    it('describes a question with its description and its error', async () => {
      const { item, root } = await flow();
      const target = group(item('direction'));
      const described = () => item('direction').shadowRoot!.getElementById(target.getAttribute('aria-describedby')!)!;
      expect(described().textContent?.trim()).toBe('Choose a direction.');
      await use(root, 'next');
      expect(described().textContent).toContain('Choose an answer to continue.');
    });

    it('takes an error from the page', async () => {
      const { item } = await flow();
      const direction = item('direction');
      direction.value = 'both';
      get(direction, 'shadcn-questionnaire-error').textContent = 'Choose something longer.';
      direction.invalid = true;
      await settle();
      expect(errorText(direction)).toBe('Choose something longer.');
      expect(direction.validity.valid).toBe(false);
      direction.invalid = false;
      await settle();
      expect(errorText(direction)).toBe('');
    });

    it('has no violations, asking or refusing', async () => {
      const { root, item } = await flow(undefined, 'shortcuts="letters"');
      expect(await axeViolations(root)).toEqual([]);
      await use(root, 'next');
      expect(await axeViolations(root)).toEqual([]);
      await pick(item('direction'), 'both');
      await use(root, 'next');
      expect(await axeViolations(root)).toEqual([]);
    });
  });
});
