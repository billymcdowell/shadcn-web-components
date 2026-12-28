import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html, nothing } from 'lit';
import '../card/index.js';
import './index.js';
import type { QuestionnaireShortcutMode } from './index.js';

interface Args {
  shortcuts: QuestionnaireShortcutMode | 'none';
}

const meta: Meta<Args> = {
  title: 'Components/Questionnaire',
  component: 'shadcn-questionnaire',
  tags: ['autodocs'],
  argTypes: { shortcuts: { control: 'select', options: ['none', 'letters', 'numbers'] } },
  args: { shortcuts: 'letters' },
};

export default meta;
type Story = StoryObj<Args>;

const submit = (event: SubmitEvent) => {
  event.preventDefault();
  const form = event.target as HTMLFormElement;
  form.querySelector('output')!.textContent = JSON.stringify([...new FormData(form)]);
};

const questions = () => html`
  <shadcn-questionnaire-item name="task" required>
    <shadcn-questionnaire-title>What should the agent work on?</shadcn-questionnaire-title>
    <shadcn-questionnaire-description>Choose the task that should be handled next.</shadcn-questionnaire-description>
    <shadcn-questionnaire-choices>
      <shadcn-questionnaire-choice value="fix">Fix the failing tests</shadcn-questionnaire-choice>
      <shadcn-questionnaire-choice value="refactor">Refactor the data layer</shadcn-questionnaire-choice>
      <shadcn-questionnaire-input aria-label="Another task" placeholder="Describe another task…"></shadcn-questionnaire-input>
    </shadcn-questionnaire-choices>
    <shadcn-questionnaire-error></shadcn-questionnaire-error>
  </shadcn-questionnaire-item>
  <shadcn-questionnaire-item name="checks" multiple>
    <shadcn-questionnaire-title>How should it be checked?</shadcn-questionnaire-title>
    <shadcn-questionnaire-choices>
      <shadcn-questionnaire-choice value="tests">Run the tests</shadcn-questionnaire-choice>
      <shadcn-questionnaire-choice value="review">Review the diff</shadcn-questionnaire-choice>
    </shadcn-questionnaire-choices>
    <shadcn-questionnaire-error></shadcn-questionnaire-error>
  </shadcn-questionnaire-item>
`;

const actions = () => html`
  <shadcn-questionnaire-actions>
    <shadcn-questionnaire-previous></shadcn-questionnaire-previous>
    <shadcn-questionnaire-skip></shadcn-questionnaire-skip>
    <shadcn-questionnaire-next></shadcn-questionnaire-next>
    <shadcn-questionnaire-submit>Create task</shadcn-questionnaire-submit>
  </shadcn-questionnaire-actions>
`;

export const Default: Story = {
  render: ({ shortcuts }) => html`
    <form style="max-width: 28rem; padding: 1rem" @submit=${submit}>
      <shadcn-questionnaire shortcuts=${shortcuts === 'none' ? nothing : shortcuts}>
        <shadcn-questionnaire-progress></shadcn-questionnaire-progress>
        ${questions()} ${actions()}
      </shadcn-questionnaire>
      <output></output>
    </form>
  `,
};

export const InACard: Story = {
  render: () => html`
    <form style="max-width: 28rem; padding: 1rem" @submit=${submit}>
      <shadcn-questionnaire shortcuts="numbers">
        <shadcn-card>
          <shadcn-card-content>
            <shadcn-questionnaire-progress format="{current} / {total}"></shadcn-questionnaire-progress>
            ${questions()}
          </shadcn-card-content>
          <shadcn-card-footer>${actions()}</shadcn-card-footer>
        </shadcn-card>
      </shadcn-questionnaire>
      <output></output>
    </form>
  `,
};
