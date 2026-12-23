export default {
  title: 'Spinner',
  summary: 'An indeterminate indicator for an in-progress operation.',
  useWhen: 'short operations whose completion percentage is unknown',
  avoidWhen: 'loading a structured page region; use Skeleton',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-spinner size="md" aria-label="Saving"></shadcn-spinner>',
  accessibility: 'Supply an accessible label when the surrounding live-region text does not already announce the operation.',
};
