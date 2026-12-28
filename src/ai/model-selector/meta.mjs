export default {
  title: 'AI Model Selector',
  summary: 'A small button with the model’s name, and a searchable menu of models by provider.',
  useWhen: 'the reader of a chat picks which model answers, or how hard it thinks',
  avoidWhen: 'the list is part of an ordinary form; use Select or Combobox',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-model-selector name="model"></shadcn-ai-model-selector>
<script type="module">
  document.querySelector('shadcn-ai-model-selector').models = [
    { name: 'OpenAI', models: [{ id: 'gpt-5', name: 'GPT-5' }] },
    { name: 'Anthropic', models: [{ id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' }] },
  ];
</script>`,
  dependencies: 'Built on Popover, Command and Input Group; importing this subpath registers them.',
  guide: `## Models

\`models\` is a property: \`{ id, name, description?, keywords?, disabled? }\`, loose or in groups \`{ name, models }\`. \`value\` is the chosen \`id\`. It starts as the first model, unless there is a \`placeholder\`.

It is a form control: \`name\`, \`required\`, \`disabled\`, reset and validation work as on a select. \`ai-model-selector-value-change\` comes before a user's choice and can be cancelled; \`input\` and \`change\` follow.

## Other choices, and no search

The same element picks an effort or a mode. \`show-label\` writes the label on the button, and \`search="false"\` leaves a plain menu:

\`\`\`html
<shadcn-ai-model-selector label="Effort" show-label search="false" value="medium"></shadcn-ai-model-selector>
\`\`\`

## Sending the choice with an AI SDK message

An example only:

\`\`\`js
sendMessage({ text }, { body: { model: selector.value } });
\`\`\``,
  accessibility:
    'The button is named by `label` and the value, or by the page’s label with the value as its description. Enter, Space, Up and Down open the menu. Arrows move, Enter chooses and Escape closes. Without search, typing a name goes to it.',
  rules: {
    do: 'List the models the page can really call.',
    dont: 'Do not change the model for the reader in the middle of a reply.',
  },
};
