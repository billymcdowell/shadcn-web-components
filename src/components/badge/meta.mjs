export default {
  title: 'Badge',
  summary: 'A small label for a status, a count or a category, or a link styled as one.',
  useWhen: 'short statuses, counts, versions, or categories attached to other content',
  avoidWhen: 'the label performs an action; use Button or Toggle instead',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: '<shadcn-badge variant="secondary">Draft</shadcn-badge>',
  guide: `## Links and icons

Set \`href\` to render a real link; \`target\`, \`rel\` and \`download\` are passed on. Put \`data-icon="inline-start"\` or \`data-icon="inline-end"\` on an icon or a spinner that sits beside the text:

\`\`\`html
<shadcn-badge variant="secondary"><shadcn-spinner decorative data-icon="inline-start"></shadcn-spinner>Saving</shadcn-badge>
<shadcn-badge href="/releases" variant="outline">Release notes</shadcn-badge>
\`\`\`

\`--badge-bg\`, \`--badge-color\` and \`--badge-border\` set other colours.`,
  accessibility:
    'A badge without `href` is plain text, so write the meaning in it and do not rely on its colour. A badge with `href` is a link named by its text or its `aria-label`.',
  rules: {
    do: 'Use `href` for a badge that goes somewhere.',
    dont: 'Do not add a click listener to a badge without `href`; it cannot be reached by keyboard.',
  },
};
