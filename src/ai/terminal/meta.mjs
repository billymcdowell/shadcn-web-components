export default {
  title: 'Terminal',
  summary: 'A shell command the agent runs, with its output, colours and all, as it streams.',
  useWhen: 'showing a command and what it printed',
  avoidWhen: 'showing a tool call with structured input and output; use Tool',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-terminal open command="pnpm test" output=" Test Files  2 passed (2)
      Tests  15 passed (15)"></shadcn-ai-terminal>`,
  guide: `## The command

Set \`command\`, then \`status="running"\` while it runs and \`exit-code\` once it has exited. A code other than 0 marks it as failed. Without a code, \`status="error"\` says it failed to run.

## The output

\`output\` is everything printed so far, as one string. Set it again as more arrives; lines already there are not drawn again. It is only ever shown as text.

ANSI colour codes show as colours: the sixteen named ones, with bold, dim, italic, underline and strikethrough. The 256 and true colour sets are shown as the nearest of the sixteen. Change one for both themes with a property such as \`--ansi-green\`. A code cut off at the end of a chunk waits for the rest of it. Other escape codes, such as cursor movement, are left out, and a carriage return starts the line again, so a progress bar shows where it got to. It is not a terminal emulator.

The line opens when the first output of a running command arrives, and stays as it is when the command ends. While it runs, the output follows its end unless the reader has scrolled up.

Buttons go over the output:

\`\`\`html
<shadcn-ai-terminal command="pnpm test">
  <shadcn-code-block-copy-button slot="actions"></shadcn-code-block-copy-button>
</shadcn-ai-terminal>
\`\`\`

Import \`code-block\` for the button.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. A tool's result comes only once the command exits, so stream the output as a data part with the tool call's id:

\`\`\`js
function update(row, message, streaming) {
  const part = message.parts.find((part) => part.type === 'tool-runCommand');
  const data = message.parts.find((each) => each.type === 'data-terminal' && each.id === part.toolCallId);
  row.command = part.input?.command ?? '';
  row.output = part.state === 'output-error' ? part.errorText : (data?.data.output ?? '');
  row.exitCode = part.output?.exitCode;
  const waiting = part.state === 'input-streaming' || part.state === 'input-available';
  row.status = waiting && streaming ? 'running' : part.state === 'output-available' ? undefined : 'error';
}
\`\`\`

## Streaming with fetch

\`\`\`js
const row = document.querySelector('shadcn-ai-terminal');
row.status = 'running';
const response = await fetch('/api/run');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  row.output += value;
}
row.status = undefined;
\`\`\``,
  accessibility: 'The line is a button with `aria-expanded` once there is output, named by its title. The output is a focusable group named by `output-label`, scrolled with the arrow keys. It is not announced while it streams; the title, with the exit code, is announced once when the command ends. Colour is only as the command printed it, so the title says whether it failed.',
};
