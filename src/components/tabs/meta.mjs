export default {
  title: 'Tabs',
  summary: 'A set of layered panels where one panel is visible at a time.',
  useWhen: 'switching between peer views within the same context',
  avoidWhen: 'content should be scanned or compared simultaneously',
  category: 'Navigation',
  gallery: 'Layout and data',
  example: `<shadcn-tabs value="account">
  <shadcn-tabs-list><shadcn-tabs-trigger value="account">Account</shadcn-tabs-trigger><shadcn-tabs-trigger value="security">Security</shadcn-tabs-trigger></shadcn-tabs-list>
  <shadcn-tabs-content value="account">Account settings</shadcn-tabs-content>
  <shadcn-tabs-content value="security">Security settings</shadcn-tabs-content>
</shadcn-tabs>`,
  rules: {
    do: `Give every trigger and its content the same unique \`value\`.`,
    dont: 'Do not nest unrelated controls inside the tab list.',
  },
};
