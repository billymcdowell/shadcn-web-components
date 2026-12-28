export default {
  title: 'AI Context',
  summary: 'How much of the context window a conversation has used, with tokens and cost in a hover card.',
  useWhen: 'a chat shows how full the model’s context window is',
  avoidWhen: 'showing the progress of a task; use Progress',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-context></shadcn-ai-context>
<script type="module">
  document.querySelector('shadcn-ai-context').usage = {
    input: 8420,
    output: 1260,
    reasoning: 980,
    limit: 128000,
  };
</script>`,
  dependencies: 'Built on Hover Card, Progress and Button; importing this subpath registers them.',
  guide: `## Usage

\`usage\` is a property: \`{ limit, input, output, reasoning, cached, used, cost }\`, all optional numbers. The element does not count tokens or work out prices. \`used\` is what counts against \`limit\`; without it, input, output and reasoning are added up. \`cost\` is in \`currency\` (\`USD\` by default). Numbers go through \`Intl\` in \`locale\`.

Without \`limit\` there is no share and no bar. More used than the limit shows the true share with a full bar.

## From an AI SDK message

An example only. The model's limit is not in the message, so the page sets it:

\`\`\`js
const usage = message.metadata?.usage;
context.usage = {
  input: usage?.inputTokens,
  output: usage?.outputTokens,
  reasoning: usage?.reasoningTokens,
  limit: 128000,
};
\`\`\``,
  accessibility:
    'The button is named by its text and reports `aria-expanded`. Keyboard focus opens the card and Escape closes it; a tap or a press opens it too. The bar is a `progressbar` named by `used-label`.',
  rules: {
    do: 'Give the limit of the model the conversation is using.',
    dont: 'Do not show a cost the page has only guessed.',
  },
};
