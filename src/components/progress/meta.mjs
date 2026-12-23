export default {
  title: 'Progress',
  summary: 'A visual indicator of determinate task completion.',
  useWhen: 'showing known completion as a value between zero and a maximum',
  avoidWhen: 'duration or completion is unknown; use Spinner',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-progress value="65" max="100" aria-label="Upload progress"></shadcn-progress>',
  accessibility: `Supply a concise \`aria-label\`, and keep \`value\` and \`max\` synchronized with real progress.`,
};
