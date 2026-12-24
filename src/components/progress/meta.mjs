export default {
  title: 'Progress',
  summary: 'A bar showing how far a task has come.',
  useWhen: 'showing known completion as a value between a minimum and a maximum',
  avoidWhen: 'the task has no bar to fill and is short; use Spinner',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: `<shadcn-progress value="65">
  <shadcn-progress-label>Upload</shadcn-progress-label>
  <shadcn-progress-value></shadcn-progress-value>
</shadcn-progress>`,
  guide: `## The value

\`shadcn-progress-value\` shows the value as a percentage of the range. Set the \`format\` property to format the value itself, or \`value-text\` to replace the text; both are also announced. Set \`indeterminate\`, or \`value = null\`, while the amount of work is not known.

\`\`\`js
progress.format = { style: 'unit', unit: 'megabyte' };
\`\`\``,
  accessibility:
    'Name the bar with a `shadcn-progress-label` or `aria-label`; without either it is named "Progress". Keep `value` in step with the real task, and announce completion in text if it matters.',
};
