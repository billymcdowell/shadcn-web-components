export default {
  title: 'AI Suggestion',
  summary: 'Prompts a person can send with one press, in a row that scrolls.',
  useWhen: 'offering a few ready prompts above a chat field',
  avoidWhen: 'the choice is a setting that stays chosen; use Toggle Group or Radio Group',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-suggestion-group>
  <shadcn-ai-suggestion>Add a dark mode toggle</shadcn-ai-suggestion>
  <shadcn-ai-suggestion value="Fix the failing build and explain why">Fix the build</shadcn-ai-suggestion>
</shadcn-ai-suggestion-group>`,
  dependencies: 'Built on Button; importing this subpath registers it.',
  guide: `## Sending one

The element sends nothing itself. Listen for \`ai-suggestion-select\`, which bubbles:

\`\`\`js
group.addEventListener('ai-suggestion-select', (event) => send(event.detail.value));
\`\`\`

The value is the text, or \`value\`. In a \`shadcn-ai-chat\`, add the message in the same listener.

## With the AI SDK

An example only: \`sendMessage({ text: event.detail.value })\`.`,
  accessibility:
    'The row is a group named "Suggestions" (`label` or `aria-label`). Each suggestion is a button and a Tab stop, and the row scrolls to the one in focus.',
  rules: {
    do: 'Keep each suggestion short enough to stay on one line.',
    dont: 'Do not use suggestions for actions that cannot be undone.',
  },
};
