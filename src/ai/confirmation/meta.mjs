export default {
  title: 'AI Confirmation',
  summary: 'Asks for approval before a tool runs, and says what was answered.',
  useWhen: 'an agent needs a yes or no from the person before it does something',
  avoidWhen: 'the decision must block the page; use Alert Dialog',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-confirmation value="approval-1">
  <span slot="title">Run <code dir="ltr">rm -rf dist</code>?</span>
  The command runs in this project.
</shadcn-ai-confirmation>`,
  dependencies: 'Built on Item and Button; importing this subpath registers them.',
  guide: `## Answering

\`ai-confirmation-approval\` fires once, before the answer is taken. \`preventDefault()\` leaves the question open, for example when sending the answer failed. \`approval\` is \`requested\` until there is an answer, then \`approved\` or \`denied\`; a script or the markup can set it.

\`\`\`js
confirmation.addEventListener('ai-confirmation-approval', (event) => {
  const { approved, value } = event.detail;
  answer(value, approved);
});
\`\`\`

What the person sees after answering is \`approved-label\` or \`denied-label\`, or your own content in the \`approved\` and \`denied\` slots. Keep code and commands left to right with \`dir="ltr"\`.

## With the AI SDK

An example only, for a tool part in the \`approval-requested\` state:

\`\`\`js
confirmation.value = part.approval.id;
confirmation.addEventListener('ai-confirmation-approval', ({ detail }) =>
  addToolApprovalResponse({ id: detail.value, approved: detail.approved }),
);
\`\`\``,
  accessibility:
    'The element is a group named by its question. It never takes focus, and Deny comes before Approve in the Tab order. When the answer is given, focus stays on the result and the result is announced.',
  rules: {
    do: 'Say in the question what will run.',
    dont: 'Do not focus the Approve button, or approve on a timer.',
  },
};
