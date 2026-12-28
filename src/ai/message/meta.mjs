export default {
  title: 'AI Message',
  summary: 'One turn of a conversation with an agent: the person in a bubble, the reply as content, each with actions.',
  useWhen: 'showing what a person asked and what a model replied, with actions such as copy, rate and retry',
  avoidWhen: 'two people are talking, with names and avatars; use Message and Bubble',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-message from="user">How do I add a settings dialog?</shadcn-ai-message>
<shadcn-ai-message>
  <p>Install Dialog, then open it from the gear button.</p>
  <shadcn-ai-message-action slot="actions" label="Copy" copy></shadcn-ai-message-action>
  <shadcn-ai-message-action slot="actions" label="Good response" toggle group="feedback" value="like">
    <svg viewBox="0 0 24 24" aria-hidden="true"></svg>
  </shadcn-ai-message-action>
</shadcn-ai-message>`,
  dependencies: 'Built on Message, Bubble, Tooltip and Button; importing this subpath registers them.',
  guide: `## Turns and actions

\`from="user"\` puts the content in a muted bubble at the end. Anything else is the reply, shown as it is. The element reads no Markdown and no HTML from a string: set \`textContent\`, or add elements. For code, add a \`shadcn-code-block\`.

A \`toggle\` action is a toggle button. Toggles with the same \`group\` in one message release each other. \`ai-message-pressed-change\` fires before the change, so \`preventDefault()\` refuses it. A \`copy\` action copies the text of its message, or \`copy-text\`. For Retry and Edit, put an icon inside and listen for \`click\`: \`label\` names the action and is its tooltip, and is not drawn on it.

\`\`\`js
message.addEventListener('ai-message-pressed-change', (event) => {
  const { value, pressed } = event.detail; // 'like', true
  save(message.id, pressed ? value : null);
});
\`\`\`

## Streaming

Add text to the same node as it arrives, and set \`status="running"\` until it is complete. Screen readers hear the reply once, when \`status\` is removed.

\`\`\`js
const response = await fetch('/reply');
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
const reply = document.createElement('shadcn-ai-message');
const text = document.createElement('p');
reply.status = 'running';
reply.append(text);
thread.append(reply);
for (;;) {
  const { value, done } = await reader.read();
  if (done) break;
  text.textContent += value;
}
reply.status = null;
\`\`\`

## From an AI SDK message

An example only; the library depends on no SDK.

\`\`\`js
const element = document.createElement('shadcn-ai-message');
element.id = message.id;
element.from = message.role === 'user' ? 'user' : 'assistant';
for (const part of message.parts.filter((part) => part.type === 'text')) {
  const text = document.createElement('p');
  text.textContent = part.text;
  element.append(text);
}
\`\`\``,
  accessibility:
    'The side alone does not say who is speaking to a screen reader: the actions of each turn and the flow of the text do. Every action needs a `label`, which is its name. A toggle reports `aria-pressed`. "Copied" is announced.',
  rules: {
    do: 'Give every action a `label`, and set `status="running"` while a reply streams.',
    dont: 'Do not put model output into `innerHTML`.',
  },
};
