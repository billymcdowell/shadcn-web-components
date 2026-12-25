export default {
  title: 'AI Prompt Input',
  summary: 'The field a person writes to a model in, with attachments and a send button that stops a reply.',
  useWhen: 'a person writes a message to a model or an agent, with or without files',
  avoidWhen: 'an ordinary text field of a form; use Textarea or Input Group',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<form>
  <shadcn-ai-prompt-input name="message" placeholder="Ask anything..."></shadcn-ai-prompt-input>
</form>`,
  dependencies: 'Built on Input Group, Attachment and Spinner; importing this subpath registers them.',
  guide: `## Sending

Enter sends and Shift+Enter adds a line. Enter that ends an input method's composition does neither.

\`ai-prompt-input-submit\` carries \`{ text, files }\`. Cancel it to keep them. Otherwise the element submits its form, if it has one, and clears itself. In a form, \`name\` and \`files-name\` (\`files\` by default) say what is submitted, and \`required\`, \`disabled\` and reset work as on a textarea. A required field is satisfied by text or by a file.

Set \`status\` to \`pending\` or \`running\` while a reply is on its way: the send button becomes a stop button and fires \`ai-prompt-input-stop\`. Set it back to \`''\` when the reply ends.

## Files

Files come from the attach button, a paste or a drop. \`accept\`, \`max-files\`, \`max-file-size\` (bytes) and \`multiple="false"\` limit them, and each refusal fires \`ai-prompt-input-file-reject\` with \`{ file, reason }\`. The element reads the refusal to screen readers; showing it on screen is the page's job. \`attachments="false"\` turns files off.

The limits are a convenience for the reader. The server has to check the files again.

## Buttons of your own

\`slot="tools"\` sits before the send button, for a Model Selector. \`slot="attach"\` replaces the attach button; call \`openFileDialog()\` from it.

## With the AI SDK

An example only:

\`\`\`js
prompt.addEventListener('ai-prompt-input-submit', async ({ detail }) => {
  const files = await Promise.all(detail.files.map(asFileUIPart)); // your own helper
  sendMessage({ text: detail.text, files });
});
prompt.addEventListener('ai-prompt-input-stop', () => stop());
// whenever the chat's status changes
prompt.status = status === 'submitted' ? 'pending' : status === 'streaming' ? 'running' : '';
\`\`\`

## With fetch

\`\`\`js
let abort;
prompt.addEventListener('ai-prompt-input-submit', async ({ detail }) => {
  abort = new AbortController();
  prompt.status = 'pending';
  try {
    const response = await fetch('/api/chat', { method: 'POST', body: detail.text, signal: abort.signal });
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      prompt.status = 'running';
      reply.textContent += value;
    }
    prompt.status = '';
  } catch {
    prompt.status = abort.signal.aborted ? '' : 'error';
  }
});
prompt.addEventListener('ai-prompt-input-stop', () => abort.abort());
\`\`\``,
  accessibility:
    'The textarea is named by `label`, or by the page’s label. Each remove button is named for its file. Refused files are announced. The send button is renamed to `stop-label` while a reply runs.',
  rules: {
    do: 'Set `status` while a reply is on its way, so it can be stopped.',
    dont: 'Do not rely on `accept` or `max-file-size` to protect the server.',
  },
};
