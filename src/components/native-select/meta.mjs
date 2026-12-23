export default {
  title: 'Native Select',
  summary: 'A styled wrapper around a native HTML select.',
  useWhen: 'simple form selection where native platform behavior and mobile pickers are preferred',
  avoidWhen: 'rich option content or custom popup behavior is required; use Select',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-native-select name="country" required>
  <option value="">Choose a country</option>
  <option value="gb">United Kingdom</option>
  <option value="us">United States</option>
</shadcn-native-select>`,
  rules: {
    do: `Place native \`<option>\` elements in the default slot.`,
    dont: 'Do not expect rich HTML inside native options.',
  },
};
