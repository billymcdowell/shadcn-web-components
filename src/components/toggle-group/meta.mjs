export default {
  title: 'Toggle Group',
  summary: 'A coordinated group of single- or multiple-selection toggles.',
  useWhen: 'compact toolbar choices or segmented selection',
  avoidWhen: 'options need long labels or explanation; use Radio Group or Checkbox',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-toggle-group type="single" value="center" aria-label="Alignment">
  <shadcn-toggle value="left">Left</shadcn-toggle>
  <shadcn-toggle value="center">Center</shadcn-toggle>
  <shadcn-toggle value="right">Right</shadcn-toggle>
</shadcn-toggle-group>`,
};
