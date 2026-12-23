export default {
  title: 'Radio Group',
  summary: 'A form control for choosing exactly one option from a visible set.',
  useWhen: 'a small set of mutually exclusive options that benefit from comparison',
  avoidWhen: 'zero or multiple options may be selected; use Checkbox',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-radio-group name="plan" value="pro" aria-label="Plan">
  <shadcn-radio value="free">Free</shadcn-radio>
  <shadcn-radio value="pro">Pro</shadcn-radio>
</shadcn-radio-group>`,
};
