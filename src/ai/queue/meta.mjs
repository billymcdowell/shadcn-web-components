export default {
  title: 'Queue',
  summary: 'The agent’s todo list, split into what is left and what is done, each with its count.',
  useWhen: 'the agent keeps a list it adds to and ticks off as it works',
  avoidWhen: 'the steps are fixed and their order matters; use Plan',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-queue open todos='[
  { "title": "Update the header", "status": "running", "description": "Use the new logo." },
  { "title": "Fix the footer links" },
  { "title": "Read the brief", "status": "done" }
]'></shadcn-ai-queue>`,
  guide: `## The todos

\`todos\` is a list of \`{ title, status, description, id }\`. \`status\` is \`done\`, \`running\` or \`pending\`, which is what a todo without one is. A todo with a \`description\` opens to show it. Send the whole list each time, as a new array: rows that are still there are kept, open or closed, and focus follows a todo that moves to the completed section. A row is known by its \`id\`, or by its title when it has none.

\`open\` shows what is left and \`completed-open\` what is done. \`ai-queue-open-change\` comes before the reader changes one, with the \`section\`, and \`preventDefault()\` refuses it. A section with nothing in it is not shown.

A running todo shimmers only while the queue's \`status\` is \`running\`.

The headings take \`label\`, \`one-label\`, \`completed-label\` and \`completed-one-label\`, with \`{count}\`. Only one and other are told apart.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. Stream the list as a data part with a fixed \`id\`, so each write replaces it:

\`\`\`js
function update(queue, message, streaming) {
  const part = message.parts.findLast((part) => part.type === 'data-todos');
  if (!part) return;
  queue.todos = part.data.todos;
  queue.status = streaming ? 'running' : undefined;
}
\`\`\`

## Streaming with fetch

Here each line of the response is the whole list as JSON:

\`\`\`js
const queue = document.querySelector('shadcn-ai-queue');
queue.status = 'running';
const response = await fetch('/api/todos');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
let rest = '';
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  const lines = (rest + value).split('\\n');
  rest = lines.pop();
  for (const line of lines) if (line) queue.todos = JSON.parse(line);
}
queue.status = undefined;
\`\`\``,
  accessibility: 'Each section is a button with `aria-expanded`, named by its count, and its todos are a list. Each todo is read with its state first, such as "To do:"; change the words with `done-label`, `running-step-label` and `pending-step-label`. `aria-label` names the whole list. Todos are not announced as they change; the counts are announced once, when `status` leaves `running`.',
};
