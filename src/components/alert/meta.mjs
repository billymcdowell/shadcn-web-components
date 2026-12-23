export default {
  title: 'Alert',
  summary: 'A persistent inline message for important contextual information.',
  useWhen: 'showing status, warnings, errors, or guidance near the content they affect',
  avoidWhen: 'the message requires an immediate decision; use Alert Dialog instead',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-alert variant="default">
  <shadcn-alert-title>Saved</shadcn-alert-title>
  <shadcn-alert-description>Your changes are live.</shadcn-alert-description>
</shadcn-alert>`,
};
