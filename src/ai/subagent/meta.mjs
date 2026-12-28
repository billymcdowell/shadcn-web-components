export default {
  title: 'Subagent',
  summary: 'Work the agent hands to a subagent, with its model, tools, calls and result.',
  useWhen: 'one agent ran another and the reader may want to see what it did',
  avoidWhen: 'it is a single tool call; use Tool',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-subagent name="the research agent" duration="48" open>
  <shadcn-trace>
    <shadcn-ai-tool name="grep -rn cacheKey scripts"></shadcn-ai-tool>
  </shadcn-trace>
  <p>The cache is keyed on the commit SHA.</p>
</shadcn-ai-subagent>`,
  guide: `## The run

\`name\` is what ran, as it reads in the title: "Ran the research agent". Change the verbs with \`label\`, \`running-label\`, \`error-label\` and \`pending-label\`; \`{name}\` is filled in.

\`model\` and \`tools\` are shown as badges at the top. \`duration\` is in seconds and is shown after the title. Everything inside the element follows the badges: the task it was given, a \`shadcn-trace\` of its calls, and its report.

With nothing to show, the run is a plain line. Add \`open\` to show the calls while it runs.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. A subagent is a tool that yields its own message as it goes. Each yield is a preliminary output, so check \`preliminary\` before you show "Ran":

\`\`\`js
function update(row, part, streaming) {
  const done = part.state === 'output-available' && !part.preliminary;
  row.status = done ? undefined : part.state !== 'output-error' && streaming ? 'running' : 'error';
  const parts = part.state === 'output-available' ? part.output.parts : [];
  const calls = row.querySelector('shadcn-trace');
  parts
    .filter((each) => each.type === 'tool-runCommand')
    .forEach((each, index) => {
      let call = calls.children[index];
      if (!call) calls.append((call = document.createElement('shadcn-ai-tool')));
      call.name = each.input?.command ?? '';
      call.output = each.output?.stdout;
      call.status = each.state === 'output-available' ? undefined : done ? 'error' : 'running';
    });
}
\`\`\`

## Streaming with fetch

Here the response is the report, appended as it arrives:

\`\`\`js
const row = document.querySelector('shadcn-ai-subagent');
const report = row.appendChild(document.createElement('p'));
row.status = 'running';
const response = await fetch('/api/subagent');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  report.append(value);
}
row.status = undefined;
\`\`\``,
  accessibility: 'A run with something to show is a button with `aria-expanded`, named by its title, which says the state in words. Its end is announced once. Each call inside is announced once when it ends.',
};
