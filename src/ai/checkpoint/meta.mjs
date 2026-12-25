export default {
  title: 'AI Checkpoint',
  summary: 'A point in a conversation to go back to: a separator with a label and a Restore button.',
  useWhen: 'an agent changed something and the person may want to return to the state after an earlier turn',
  avoidWhen: 'the line only says what happened; use Marker',
  category: 'AI elements',
  gallery: 'AI elements',
  example: '<shadcn-ai-checkpoint value="message-4">Button renamed</shadcn-ai-checkpoint>',
  dependencies: 'Built on Marker, Button and Tooltip; importing this subpath registers them. The demo uses AI Message.',
  guide: `## Restoring

The element removes nothing. The page does, and then says that there is nothing left to restore:

\`\`\`js
thread.addEventListener('ai-checkpoint-restore', (event) => {
  const checkpoint = event.target;
  while (checkpoint.nextElementSibling) checkpoint.nextElementSibling.remove();
  checkpoint.restorable = false;
});
\`\`\`

\`value\` is in the event's detail, for a page that keeps its own list of messages.

## With the AI SDK

An example only. Keep the message id in \`value\`:

\`\`\`js
const index = messages.findIndex((message) => message.id === event.detail.value);
setMessages(messages.slice(0, index + 1));
\`\`\``,
  accessibility:
    'The label is read as text. The button is named "Restore to" and the label (`restore-to-label`). Restore cannot be undone by the element, so say in the label what comes back.',
  rules: {
    do: 'Set `restorable="false"` on a checkpoint with nothing after it.',
    dont: 'Do not put other controls in the label.',
  },
};
