export default {
  title: 'Stack Trace',
  summary: 'A failed call: the error on the line, and its stack frames under it.',
  useWhen: 'a stack that a failed tool or command returned',
  avoidWhen: 'the failure has no stack; use Tool with its error, or Terminal for what a command printed',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-stack-trace open stack="TypeError: Cannot read properties of undefined (reading 'total')
    at formatInvoice (app/lib/billing.ts:42:31)
    at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:14985:18)"></shadcn-ai-stack-trace>`,
  guide: `## The stack

Set \`stack\` to the text of \`error.stack\`. Stacks as Node, Chrome, Firefox and Safari write them are read. Firefox and Safari leave the message out of it, so set \`error\` to the message too.

The first line of the message is the title, and the whole message is at the top of what opens. The app's own frames are listed first; frames of the runtime and of dependencies, such as those under \`node_modules\`, are folded into one line. A stack with no frame that can be read is shown as it is.

A stack shows file paths from your server, so only send one you mean the reader to see.

## Opening a file

A press on a frame fires \`ai-stack-trace-frame-click\`. The element opens nothing itself:

\`\`\`js
document.addEventListener('ai-stack-trace-frame-click', ({ detail }) => {
  openFile(detail.file, detail.line, detail.column);
});
\`\`\`

\`parseStackTrace()\` is exported, for reading a stack without showing it.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. A tool that threw is in the state \`output-error\`. Its \`errorText\` is only the message unless the server returns \`error.stack\` from \`onError\`:

\`\`\`js
function update(row, part) {
  if (part.state === 'output-error') row.stack = part.errorText;
}
\`\`\``,
  accessibility: 'The line is a button with `aria-expanded`, named by the error, and each frame is a button. A frame’s button has its whole line as its title. The folded frames are a list. Failure is in the words as well as the colour.',
};
