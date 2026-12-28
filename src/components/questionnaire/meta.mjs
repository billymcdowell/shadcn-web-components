export default {
  title: 'Questionnaire',
  summary: 'Questions asked one at a time, with choices, free text, progress and navigation.',
  useWhen: 'asking a few questions in turn, such as a setup flow or an agent asking for clarification',
  avoidWhen: 'the fields should all be visible at once; use Field with your own form',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<form>
  <shadcn-questionnaire>
    <shadcn-questionnaire-progress></shadcn-questionnaire-progress>
    <shadcn-questionnaire-item name="direction" required>
      <shadcn-questionnaire-title>What next?</shadcn-questionnaire-title>
      <shadcn-questionnaire-choices>
        <shadcn-questionnaire-choice value="docs">Write the docs</shadcn-questionnaire-choice>
        <shadcn-questionnaire-choice value="tests">Add tests</shadcn-questionnaire-choice>
      </shadcn-questionnaire-choices>
      <shadcn-questionnaire-error></shadcn-questionnaire-error>
    </shadcn-questionnaire-item>
    <shadcn-questionnaire-actions>
      <shadcn-questionnaire-previous></shadcn-questionnaire-previous>
      <shadcn-questionnaire-next></shadcn-questionnaire-next>
      <shadcn-questionnaire-submit></shadcn-questionnaire-submit>
    </shadcn-questionnaire-actions>
  </shadcn-questionnaire>
</form>`,
  guide: `## Ask and collect

Put the questionnaire in a \`<form>\`. Each \`shadcn-questionnaire-item\` is a form control: it submits its answer under \`name\`, once per value when it is \`multiple\`. The form also resets and validates it.

\`\`\`js
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const answers = new FormData(form);
  answers.get('direction');
});
\`\`\`

Without a form, listen for \`questionnaire-submit\` and read \`event.detail.values\`.

A question must be answered before the questionnaire moves past it. An optional one (no \`required\`) can instead be skipped with \`shadcn-questionnaire-skip\`, so give optional questions that button.

## Choices and free text

A question takes one choice, or several with \`multiple\`. Add \`shadcn-questionnaire-input\` for an answer of the user's own, and name it with \`aria-label\`. The \`checked\` attribute of a choice and the \`value\` attribute of an input are the saved answers, which a form reset goes back to.

\`shortcuts="letters"\` or \`shortcuts="numbers"\` shows a key on each choice that chooses it.

## Your own checks

Set \`invalid\` on a question and put the message in its error, then show the question with \`item\`:

\`\`\`js
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (new FormData(form).get('detail') === 'summary') {
    detail.querySelector('shadcn-questionnaire-error').textContent = 'Choose a complete answer.';
    detail.invalid = true;
    questionnaire.item = 'detail';
  }
});
detail.addEventListener('change', () => (detail.invalid = false));
\`\`\`

## Steps that depend on answers

A \`disabled\` question is left out of the steps, the progress and the form data.

\`\`\`js
runtime.addEventListener('change', () => (environment.disabled = runtime.value !== 'cloud'));
\`\`\`

To hold Next until there is an answer, set \`disabled\` on the button from \`questionnaire-status-change\` and \`questionnaire-item-change\`. Each question also has \`data-status\` and \`data-active\`, for styling and animation.

## Your own progress indicator

\`shadcn-questionnaire-progress\` shows "Question 1 of 3"; \`format="{current} / {total}"\` changes the text. Anything slotted into it is shown instead. Draw it first from the questionnaire's \`current\` and \`total\`, then on each change:

\`\`\`js
questionnaire.addEventListener('questionnaire-progress-change', ({ detail }) => {
  bar.style.width = \`\${(detail.current / detail.total) * 100}%\`;
});
\`\`\`

## In a card or a dialog

The parts can sit inside your own layout, such as \`shadcn-card-content\` or \`shadcn-dialog-content\`. In a dialog, name the content with \`aria-label\`, because a title in a hidden question cannot name it.`,
  accessibility:
    'Each question is a group named by its title and described by its description and error. One choice behaves as a radio group, several as checkboxes. Arrow keys move between answers, left and right between questions, Enter on a chosen answer goes on, and Control or Command with Enter does so from anywhere. Moving to a question focuses it; the progress is a polite live progress bar.',
};
