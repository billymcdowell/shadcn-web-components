export default {
  title: 'Chain of Thought',
  summary: 'A summary of what an agent did, such as “Researched in 3 steps”, that opens into the steps.',
  useWhen: 'an answer that took several steps, when the reader mostly needs to know that they happened',
  avoidWhen: 'there is one step; use Reasoning or Tool',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-chain-of-thought>
  <shadcn-trace>
    <shadcn-trace-line><shadcn-trace-title>Read the build log</shadcn-trace-title></shadcn-trace-line>
    <shadcn-trace-line><shadcn-trace-title>Searched the web for cache keys</shadcn-trace-title></shadcn-trace-line>
  </shadcn-trace>
</shadcn-ai-chain-of-thought>`,
  guide: `## Steps

Put a \`shadcn-trace\` inside and add a step to it as the agent takes it: a \`shadcn-trace-line\`, a \`shadcn-trace-collapsible\` with the detail, a link around a line, or an AI element such as \`shadcn-ai-tool\`. Write each title in the tense of its status: "Searching for …" while it runs, "Searched for …" once done, "Failed to search for …" with \`status="error"\`.

The summary counts the steps and those with \`status="error"\`: "Researched in 3 steps, 1 failed". With one that failed, the summary line is an error too.

Set \`status="running"\` while the steps run and remove it when the answer starts. The summary opens while it runs and closes when done, until the reader opens or closes it. Steps keep their own open state.

Change the words with \`label\`, \`one-label\`, \`failed-label\`, \`running-label\`, \`error-label\` and \`pending-label\`. \`{count}\` is filled in.

## Search results

In the content of a search step, show each result as a badge, or as a link around a line. Check a URL a model named before you link it:

\`\`\`js
const badge = document.createElement('shadcn-badge');
badge.variant = 'secondary';
badge.textContent = new URL(result.url).hostname;
\`\`\`

## From an AI SDK message

An example only; the library does not depend on the AI SDK. One step per tool part, kept by its \`toolCallId\`:

\`\`\`js
const steps = chain.querySelector('shadcn-trace');
for (const part of message.parts.filter((part) => part.type.startsWith('tool-'))) {
  let step = steps.querySelector(\`[data-id="\${CSS.escape(part.toolCallId)}"]\`);
  if (!step) {
    step = document.createElement('shadcn-ai-tool');
    step.dataset.id = part.toolCallId;
    steps.append(step);
  }
  step.name = part.input?.query ?? '';
  step.status = part.state === 'output-available' ? undefined : part.state === 'output-error' ? 'error' : 'running';
}
chain.status = streaming && !answering ? 'running' : undefined;
\`\`\`

## Streaming with fetch

Here each line of the response is the title of a step:

\`\`\`js
const row = document.querySelector('shadcn-ai-chain-of-thought');
const trace = row.querySelector('shadcn-trace');
row.status = 'running';
const response = await fetch('/api/steps');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
let rest = '';
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  const lines = (rest + value).split('\\n');
  rest = lines.pop();
  for (const title of lines.filter(Boolean)) {
    const line = document.createElement('shadcn-trace-line');
    const text = document.createElement('shadcn-trace-title');
    text.textContent = title;
    line.append(text);
    trace.append(line);
  }
}
row.status = undefined;
\`\`\``,
  accessibility: 'The summary is a button with `aria-expanded`, and the steps are a list under it. Steps added while it runs are not announced; the summary is announced once, when `status` leaves `running`.',
};
