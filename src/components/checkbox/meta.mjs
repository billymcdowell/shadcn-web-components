export default {
  title: 'Checkbox',
  summary: 'A form control for an independent boolean choice.',
  useWhen: 'one or more options that may each be selected independently',
  avoidWhen: 'the choice takes effect immediately and represents on/off state; use Switch',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: '<label><shadcn-checkbox name="updates" value="yes"></shadcn-checkbox> Email me updates</label>',
  rules: {
    do: `Listen for \`checkbox-change\` or read the form value; do not attach behavior to shadow-DOM internals.`,
    dont: 'Do not use one checkbox to represent a mutually exclusive group.',
  },
};
