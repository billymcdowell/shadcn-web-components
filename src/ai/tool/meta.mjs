export default {
  title: 'Tool',
  summary: 'A tool call the agent makes, from input to output, with errors and calls that wait for approval.',
  useWhen: 'showing that the agent ran a command, read a file or called a function, and what came back',
  avoidWhen: 'showing the output of a command as it arrives; use Terminal',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-trace>
  <shadcn-ai-tool name="git status --short" output=" M app/api/chat/route.ts"></shadcn-ai-tool>
  <shadcn-ai-tool name="pnpm test" status="running"></shadcn-ai-tool>
</shadcn-trace>`,
  guide: `## States

\`name\` is what the call acts on. The title follows the state:

| State | Attributes | Title |
| --- | --- | --- |
| Running | \`status="running"\` | Running pnpm test |
| Done | none | Ran pnpm test |
| Failed | \`status="error"\` | Failed to run pnpm test |
| Waiting its turn | \`status="pending"\` | Waiting to run pnpm test |
| Asking | \`approval="requested"\` | Run pnpm test? |
| Denied | \`approval="denied"\` | Denied pnpm test |

Change the verbs with \`label\`, \`running-label\`, \`error-label\`, \`pending-label\`, \`denied-label\` and \`approval-label\`. \`{name}\` is filled in: \`label="Read {name}"\`.

## Input and output

\`input\`, \`output\` and \`error\` are properties. Text is shown as it is, anything else as JSON, and always as text. \`error\` takes the place of the output. For your own elements, use the \`input\` and \`output\` slots.

With nothing to show, the call is a plain line. Wrap that line in a link, a \`shadcn-sheet-trigger\` or a \`shadcn-dialog-trigger\` to open long output somewhere else; a call with output opens in place and must not be wrapped.

## Approval

\`approval="requested"\` shows the question with Deny and Approve. A press fires \`ai-tool-approval\` with \`{ approved, value }\`; set \`value\` to the id of the request. Unless you refuse it with \`preventDefault()\`, the element becomes the answered line: \`approved\` with \`status="running"\`, or \`denied\`.

The question is not a step the agent took, so keep it outside a \`shadcn-trace\`.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. Map each tool part's \`state\`:

\`\`\`js
function update(row, part, streaming) {
  row.name = part.input?.command ?? '';
  const waiting = part.state === 'input-streaming' || part.state === 'input-available';
  row.status = waiting ? (streaming ? 'running' : 'error') : part.state === 'output-error' ? 'error' : undefined;
  if (part.state === 'approval-requested') row.approval = 'requested';
  if (part.state === 'approval-responded') {
    row.approval = part.approval.approved ? 'approved' : 'denied';
    if (part.approval.approved) row.status = 'running';
  }
  if (part.state === 'output-denied') row.approval = 'denied';
  if (part.state === 'output-available') row.output = part.output.stdout;
  if (part.state === 'output-error') row.error = part.errorText;
}

row.addEventListener('ai-tool-approval', (event) => {
  addToolApprovalResponse({ id: part.approval.id, approved: event.detail.approved });
});
\`\`\`

A tool that runs on the client stays \`input-available\` until you add its output. Treat it as waiting, not failed.

## Streaming with fetch

Append the response to the output as it arrives:

\`\`\`js
const row = document.querySelector('shadcn-ai-tool');
row.status = 'running';
row.output = '';
const response = await fetch('/api/run');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  row.output += value;
}
row.status = undefined;
\`\`\``,
  accessibility:
    'A call with something to show is a button with `aria-expanded`, named by its title, which says the state in words. The end of a call is announced once. The approval question is a group named by the question, and is announced when it appears. When the reader answers, focus stays on the line.',
};
