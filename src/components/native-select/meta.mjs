export default {
  title: 'Native Select',
  summary: 'A styled wrapper around a native HTML select.',
  useWhen: 'simple form selection where native platform behavior and mobile pickers are preferred',
  avoidWhen: 'rich option content or custom popup behavior is required; use Select',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-native-select name="country" required aria-label="Country">
  <option value="">Choose a country</option>
  <option value="gb">United Kingdom</option>
  <option value="us">United States</option>
</shadcn-native-select>`,
  accessibility:
    'The control is a native select, so keys, type-to-find and mobile pickers are the browser’s. Name it with a `<label>`, a `shadcn-label`, a `shadcn-field` label or `aria-label`.',
  rules: {
    do: 'Place native `<option>`, `<optgroup>` and `<hr>` elements in the default slot, and set the choice with `value`.',
    dont: 'Do not expect rich HTML inside native options, or set `selected` or `value` as properties on a child option.',
  },
};
