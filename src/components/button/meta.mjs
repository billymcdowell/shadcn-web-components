export default {
  title: 'Button',
  summary: 'A control that triggers an immediate action.',
  useWhen: 'submitting, confirming, creating, deleting, or invoking application behavior',
  avoidWhen: 'navigating to a URL; use a real anchor',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: '<shadcn-button variant="default" type="button">Save changes</shadcn-button>',
  rules: {
    do: `Set \`type="button"\` unless the button should submit or reset a form.`,
    dont: 'Do not rely on color alone to distinguish destructive actions.',
  },
};
