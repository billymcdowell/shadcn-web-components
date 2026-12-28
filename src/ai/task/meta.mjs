export default {
  title: 'Task',
  summary: 'A piece of work the agent is doing, with each step appearing under it as the agent takes it.',
  useWhen: 'work where the agent only knows the next step once it has taken the last, such as finding files',
  avoidWhen: 'the steps are decided up front; use Plan',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-task open>
  <span slot="title">Found the project files</span>
  <shadcn-trace>
    <shadcn-trace-line><shadcn-trace-title>Searched for app/page.tsx</shadcn-trace-title></shadcn-trace-line>
    <shadcn-trace-line><shadcn-trace-title>Read app/page.tsx</shadcn-trace-title></shadcn-trace-line>
  </shadcn-trace>
</shadcn-ai-task>`,
  guide: `## Task or Plan

|  | Plan | Task |
| --- | --- | --- |
| Steps | Every step, from the start | Each step, once the agent takes it |
| Title | The goal, with how many are done | What the agent is doing, then what it did |

## Status

Set \`status\` from the steps, and write the title to match:

| Steps | \`status\` | Title |
| --- | --- | --- |
| One is running | \`running\` | Updating the page metadata |
| One failed | \`error\` | Failed to update the page metadata |
| All done | none | Updated the page metadata |

A task opens while it runs and closes once it is done, until the reader opens or closes it. The title is a slot, so change its text in place.

\`hide-icon\` leaves the status icon out.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. Stream each task as a data part with its own \`id\` and add the steps that are new:

\`\`\`js
function update(task, data, streaming) {
  task.querySelector('[slot="title"]').textContent = data.title;
  const trace = task.querySelector('shadcn-trace');
  data.steps.forEach((step, index) => {
    let line = trace.children[index];
    if (!line) {
      line = document.createElement('shadcn-trace-line');
      line.append(document.createElement('shadcn-trace-title'));
      trace.append(line);
    }
    line.firstElementChild.textContent = step.title;
    line.status = step.status === 'done' ? undefined : step.status === 'running' && streaming ? 'running' : 'error';
  });
  const failed = [...trace.children].some((line) => line.status === 'error');
  const running = [...trace.children].some((line) => line.status === 'running');
  task.status = failed ? 'error' : running ? 'running' : undefined;
}
\`\`\`

## Streaming with fetch

Here each line of the response is the title of a step:

\`\`\`js
const row = document.querySelector('shadcn-ai-task');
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
  accessibility: 'The task is a button with `aria-expanded`, named by its title, and its steps are a list. New steps are not announced; the title is announced once, when `status` leaves `running`. Say the state in the title, since colour is not read.',
};
