export default {
  title: 'Select',
  summary: 'A form-associated custom popup for choosing one option.',
  useWhen: 'single selection that needs styled options and keyboard navigation',
  avoidWhen: 'native mobile behavior is preferable; use Native Select',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-select name="role" placeholder="Choose a role" required>
  <shadcn-select-trigger><shadcn-select-value></shadcn-select-value></shadcn-select-trigger>
  <shadcn-select-content>
    <shadcn-select-item value="admin">Administrator</shadcn-select-item>
    <shadcn-select-item value="member">Member</shadcn-select-item>
  </shadcn-select-content>
</shadcn-select>`,
  rules: {
    do: `Keep every item \`value\` unique and include the trigger, value, content, and items in the documented hierarchy.`,
    dont: 'Do not put arbitrary interactive controls inside an option.',
  },
};
