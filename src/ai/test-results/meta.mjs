export default {
  title: 'Test Results',
  summary: 'A test run by the agent: the counts on the line, and under it the suites, tests and errors.',
  useWhen: 'showing what a test run passed, failed and skipped',
  avoidWhen: 'you only have the printed output; use Terminal',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-test-results suites='[
  { "name": "user-api.test.ts", "tests": [
    { "name": "creates a user", "status": "passed" },
    { "name": "updates a user profile", "status": "failed", "error": "Expected status 200, received 500", "open": true },
    { "name": "deletes a user", "status": "skipped" }
  ] }
]'></shadcn-ai-test-results>`,
  guide: `## The results

\`suites\` is a list of \`{ name, tests, open, id }\`, and a test is \`{ name, status, error, duration, open, id }\`. \`status\` is \`passed\`, \`failed\`, \`skipped\`, \`running\` or \`pending\`, which is what a test without one is. \`duration\` is in seconds. A suite without a name lists its tests on their own.

Send the whole list each time, as a new array: rows that are still there are kept, and so is what the reader opened. A suite or test is known by its \`id\`, or by its name when it has none.

Every count is made from the tests given. A failure marks the run as failed and opens it, unless the reader has closed it themselves. A suite with a failure is open; a failure's \`error\` shows when its row is opened, or from the start with \`open\`.

Set \`command\` for the title while there are no results, and \`duration\` for how long the run took. The counts take \`test-label\`, \`tests-label\`, \`failed-label\` and \`skipped-label\`, with \`{count}\`; only one and other are told apart.

## From an AI SDK message

An example only; the library does not depend on the AI SDK:

\`\`\`js
function update(row, part, streaming) {
  row.command = part.input?.command ?? 'tests';
  row.suites = part.output?.suites ?? [];
  const waiting = part.state === 'input-streaming' || part.state === 'input-available';
  row.status = waiting && streaming ? 'running' : part.state === 'output-available' ? undefined : 'error';
}
\`\`\`

## Streaming with fetch

Here each line of the response is all the suites so far as JSON:

\`\`\`js
const row = document.querySelector('shadcn-ai-test-results');
row.status = 'running';
const response = await fetch('/api/tests');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
let rest = '';
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  const lines = (rest + value).split('\\n');
  rest = lines.pop();
  for (const line of lines) if (line) row.suites = JSON.parse(line);
}
row.status = undefined;
\`\`\``,
  accessibility: 'The run, each suite and each failure with an error are buttons with `aria-expanded`, and the tests are a list. Each test is read with its result first, such as "Failed:"; a skipped test says so in its title. Results are not announced as they arrive; the counts are announced once, when `status` leaves `running`.',
};
