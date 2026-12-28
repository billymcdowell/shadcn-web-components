export default {
  title: 'Plan',
  summary: 'The steps an agent decided on before it started, with how many are done.',
  useWhen: 'the agent names its steps up front and ticks them off',
  avoidWhen: 'the agent only knows the next step once it has taken the last; use Task. For a list that changes as it goes, use Queue',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-plan open steps='[
  { "title": "Read the failing tests", "status": "done" },
  { "title": "Fix the date parser", "status": "running" },
  { "title": "Run the test suite" }
]' status="running">
  <span slot="title">Plan: fix the date tests</span>
</shadcn-ai-plan>`,
  guide: `## The steps

\`steps\` is a list of \`{ title, status, id }\`. \`status\` is \`done\`, \`running\`, \`error\` or \`pending\`, which is what a step without one is. Send the whole list each time, as a new array: rows that are still there are kept. A row is known by its \`id\`, or by its title when it has none.

The description counts the done steps. Change its words with \`progress-label\`, such as \`"{done}/{total}"\`.

A running step shimmers only while the plan's own \`status\` is \`running\`, so a plan that was stopped does not look busy. A failed step shows the plan as failed. The plan does not open or close itself; set \`open\` to show it from the start.

What you put inside, such as a paragraph on why, is shown above the steps.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. Stream the plan as a data part with a fixed \`id\`, so each write replaces it:

\`\`\`js
function update(plan, message, streaming) {
  const part = message.parts.findLast((part) => part.type === 'data-plan');
  if (!part) return;
  plan.querySelector('[slot="title"]').textContent = part.data.title;
  plan.steps = part.data.steps;
  plan.status = streaming ? 'running' : undefined;
}
\`\`\`

## Streaming with fetch

Here each line of the response is the whole list of steps as JSON:

\`\`\`js
const plan = document.querySelector('shadcn-ai-plan');
plan.status = 'running';
const response = await fetch('/api/plan');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
let rest = '';
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  const lines = (rest + value).split('\\n');
  rest = lines.pop();
  for (const line of lines) if (line) plan.steps = JSON.parse(line);
}
plan.status = undefined;
\`\`\``,
  accessibility: 'The plan is a button with `aria-expanded`, named by its title and count, and its steps are a list. Each step is read with its state first, such as "Done:"; change the words with `done-label`, `running-step-label`, `pending-step-label` and `error-step-label`. Steps are not announced as they change; the title and count are announced once, when `status` leaves `running`.',
};
