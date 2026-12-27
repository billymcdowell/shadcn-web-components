export default {
  title: 'Reasoning',
  summary: 'The agent’s thinking, as a line that opens while it thinks and closes when it is done.',
  useWhen: 'showing the reasoning a model streams before its answer',
  avoidWhen: 'showing a tool call (use Tool), or the steps of a longer piece of work (use Chain of Thought)',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-trace>
  <shadcn-ai-reasoning duration="5">The deploy log has three phases. Image optimization takes most of the time.</shadcn-ai-reasoning>
</shadcn-trace>`,
  guide: `## The thinking

Put it inside the element, as text or as elements, such as the output of your own Markdown renderer. Text keeps its line breaks, so write markup tight against the tags. It is always shown as text: nothing in a string becomes an element.

While it streams, set \`status="running"\` and append. Nothing already there is drawn again. The line opens while it runs and closes when \`status\` is removed, until the reader opens or closes it; after that it stays as they left it. \`ai-reasoning-open-change\` comes before each change, with \`reason\` \`status\` when the element makes it by itself, and \`preventDefault()\` refuses it.

With nothing inside, it is a plain line.

## Time

Give \`duration\` in seconds, such as the time your server measured. Without it the element times the thinking from when \`status\` becomes \`running\` until it changes; thinking it never saw running has no time. \`duration-position="description"\` puts the time after the title instead: "Thought 12s".

## From an AI SDK message

An example only; the library does not depend on the AI SDK. Render each \`reasoning\` part as a row and keep it between updates:

\`\`\`js
function update(rows, message, streaming) {
  message.parts
    .filter((part) => part.type === 'reasoning')
    .forEach((part, index) => {
      let row = rows.children[index];
      if (!row) rows.append((row = document.createElement('shadcn-ai-reasoning')));
      if (row.textContent !== part.text) row.textContent = part.text;
      row.status = streaming && part.state === 'streaming' ? 'running' : undefined;
    });
}
\`\`\`

## Streaming with fetch

\`\`\`js
const row = document.querySelector('shadcn-ai-reasoning');
row.status = 'running';
const response = await fetch('/api/reasoning');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  row.append(value);
}
row.status = undefined;
\`\`\``,
  accessibility:
    'The line is a button with `aria-expanded` once there is something to open, named by its title. The thinking is not announced while it streams; the title is announced once when the work ends. The icon is hidden from screen readers. The shimmer and the spinner slow or stop with reduced motion.',
};
