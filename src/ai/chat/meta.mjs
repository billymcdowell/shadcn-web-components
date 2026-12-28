export default {
  title: 'AI Chat',
  summary: 'A conversation: a thread that keeps the reader’s place while a reply streams, and the field below it.',
  useWhen: 'building the screen where a person talks to a model or an agent',
  avoidWhen: 'showing messages between people without a reply that streams; use Message Scroller and Message',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-chat placeholder="Ask anything..." style="height: 32rem">
  <shadcn-message-scroller-content>
    <shadcn-message-scroller-item message-id="1" scroll-anchor>
      <shadcn-ai-message from="user">Hello</shadcn-ai-message>
    </shadcn-message-scroller-item>
    <shadcn-message-scroller-item message-id="2">
      <shadcn-ai-message>Hi, what shall we build?</shadcn-ai-message>
    </shadcn-message-scroller-item>
  </shadcn-message-scroller-content>
</shadcn-ai-chat>`,
  dependencies: 'Built on Message Scroller, AI Message and AI Prompt Input; importing this subpath registers them.',
  guide: `## Parts

The page writes a \`shadcn-message-scroller-content\` with one \`shadcn-message-scroller-item\` for each turn, and puts \`scroll-anchor\` on the person's turns so that a new question settles near the top. The chat keeps no history. It is a \`shadcn-message-scroller-provider\`, so \`scrollToEnd()\`, \`scrollToMessage()\` and its events are there.

\`slot="header"\` is above the thread and \`slot="empty"\` shows while there is no turn. The field is a \`shadcn-ai-prompt-input\`; put your own in \`slot="input"\` to give it file limits, tools or translated labels. Give the chat a height.

Set \`status\` to \`pending\` or \`running\` while a reply is on its way. It reaches the prompt input, and the thread is announced once when the reply ends instead of word by word.

## A complete example with a fake stream

\`\`\`html
<shadcn-ai-chat placeholder="Ask anything..." style="height: 32rem">
  <shadcn-message-scroller-content></shadcn-message-scroller-content>
  <p slot="empty">Ask something to begin.</p>
</shadcn-ai-chat>

<script type="module">
  import '@billy_mcdowell/shadcn-web-components/ai/chat';

  const chat = document.querySelector('shadcn-ai-chat');
  const content = chat.querySelector('shadcn-message-scroller-content');
  let timer;
  let turn = 0;

  function add(from) {
    const item = document.createElement('shadcn-message-scroller-item');
    item.messageId = String(++turn);
    item.scrollAnchor = from === 'user';
    const message = document.createElement('shadcn-ai-message');
    message.from = from;
    item.append(message);
    content.append(item);
    return message;
  }

  function end(reply) {
    clearInterval(timer);
    reply.status = null;
    chat.status = '';
  }

  let reply;
  chat.addEventListener('ai-prompt-input-submit', (event) => {
    add('user').textContent = event.detail.text;
    reply = add('assistant');
    reply.status = 'running';
    chat.status = 'running';
    const words = 'This reply is streamed one word at a time.'.split(' ');
    timer = setInterval(() => {
      reply.textContent += words.shift() + ' ';
      if (!words.length) end(reply);
    }, 80);
  });
  chat.addEventListener('ai-prompt-input-stop', () => end(reply));
</script>
\`\`\`

Set text with \`textContent\`. Never put a model's words in \`innerHTML\`.

## With the AI SDK

An example only. Render each \`UIMessage\` once, by id, and update it as it grows:

\`\`\`js
for (const message of messages) {
  const element = elementFor(message.id, message.role); // your own map of id to element
  element.textContent = message.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('');
}
chat.status = status === 'submitted' ? 'pending' : status === 'streaming' ? 'running' : '';
\`\`\`

## With fetch

\`\`\`js
chat.addEventListener('ai-prompt-input-submit', async (event) => {
  add('user').textContent = event.detail.text;
  const reply = add('assistant');
  chat.status = 'pending';
  const response = await fetch('/api/chat', { method: 'POST', body: event.detail.text });
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    chat.status = 'running';
    reply.textContent += value;
  }
  chat.status = '';
});
\`\`\``,
  accessibility:
    'The thread is a region named by `label` with a `log` inside. While a reply streams the log is busy and silent, and the reply is announced once at the end. The chat never moves focus.',
  rules: {
    do: 'Add each turn as its own item and change only the one that streams.',
    dont: 'Do not render the whole thread again for each token.',
  },
};
