export default {
  title: 'Input Group',
  summary: 'A layout wrapper for an input with prefix or suffix content.',
  useWhen: 'units, icons, actions, or fixed text attached to a form control',
  avoidWhen: 'several independent form fields need grouping',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-input-group>
  <span slot="prefix">https://</span>
  <shadcn-input name="domain" aria-label="Domain"></shadcn-input>
  <span slot="suffix">.com</span>
</shadcn-input-group>`,
  rules: {
    do: 'The prefix and suffix are visual; ensure the contained input still has an accessible label.',
    dont: 'Do not place multiple primary inputs in one input group.',
  },
};
