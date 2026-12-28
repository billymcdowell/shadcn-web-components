export default {
  title: 'Sources',
  summary: 'The links an agent used for a reply: a line that says how many, and opens into them.',
  useWhen: 'listing the pages a reply was built from',
  avoidWhen: 'marking where in the text one source was used; use a link or a citation there',
  category: 'Data and content',
  gallery: 'AI elements',
  example: `<shadcn-ai-sources open sources='[
  { "url": "https://lit.dev/docs/", "title": "Lit documentation" },
  { "url": "https://developer.mozilla.org/en-US/docs/Web/API/Web_components", "title": "Web Components on MDN" }
]'></shadcn-ai-sources>`,
  guide: `## The links

\`sources\` is a list of \`{ url, title }\`. Without a title the host of the URL is shown. A URL that comes twice is listed once. Send the whole list each time, as a new array: links that are still there are kept.

A URL can come from a model, so only \`http\`, \`https\`, \`mailto\`, \`tel\` and the page's own scheme become links. Anything else, such as \`javascript:\`, is shown as text.

With no sources and no \`status\`, the element shows nothing, so it can sit in every reply. While \`status\` is \`running\` the line says the agent is searching.

\`item-icons\` puts a globe before each link. The words take \`label\` and \`one-label\`, with \`{count}\`, \`running-label\`, \`error-label\`, \`pending-label\` and \`new-tab-label\`.

## From an AI SDK message

An example only; the library does not depend on the AI SDK. The \`source-url\` parts of a message are its sources:

\`\`\`js
function update(element, message) {
  element.sources = message.parts
    .filter((part) => part.type === 'source-url')
    .map((part) => ({ url: part.url, title: part.title }));
}
\`\`\`

## Streaming with fetch

Here each line of the response is one source as JSON:

\`\`\`js
const element = document.querySelector('shadcn-ai-sources');
element.status = 'running';
const response = await fetch('/api/sources');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
const sources = [];
let rest = '';
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  const lines = (rest + value).split('\\n');
  rest = lines.pop();
  for (const line of lines) if (line) sources.push(JSON.parse(line));
  element.sources = [...sources];
}
element.status = undefined;
\`\`\``,
  accessibility: 'The line is a button with `aria-expanded`, and the sources are a list of links. Each link says it opens in a new tab. Sources are not announced as they arrive; the count is announced once, when `status` leaves `running`. The icons are hidden from screen readers.',
};
