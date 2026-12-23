export default {
  title: 'Accordion',
  summary: 'A vertically stacked set of expandable sections.',
  useWhen: 'revealing optional or hierarchical content while keeping the page compact',
  avoidWhen: 'the user needs to compare all sections at once; use visible sections or tabs instead',
  category: 'Overlays and disclosure',
  gallery: 'Content and feedback',
  example: `<shadcn-accordion type="single" collapsible>
  <shadcn-accordion-item value="shipping">
    <span slot="trigger">Shipping</span>
    Orders ship in 2-3 business days.
  </shadcn-accordion-item>
</shadcn-accordion>`,
  rules: {
    do: `Give every item a stable unique \`value\`.`,
    dont: 'Do not hide information users must read to complete the current task.',
  },
};
