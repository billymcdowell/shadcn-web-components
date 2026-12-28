export default {
  title: 'Spinner',
  summary: 'An indeterminate indicator for an in-progress operation.',
  useWhen: 'short operations whose completion percentage is unknown',
  avoidWhen: 'loading a structured page region; use Skeleton',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-spinner label="Saving"></shadcn-spinner>',
  guide: `## In a button or badge

Text beside the spinner already says what is going on, so make the spinner silent with \`decorative\`, and mark it with \`data-icon\`:

\`\`\`html
<shadcn-button disabled><shadcn-spinner decorative data-icon="inline-start"></shadcn-spinner>Saving</shadcn-button>
\`\`\``,
  accessibility:
    'It is a status named "Loading". Name the work with `label` or `aria-label`, or set `decorative` when text beside it says the same. Screen readers do not all announce a status that is added to the page together with its content; for an announcement that must be heard, keep a live region on the page and put text in it.',
};
