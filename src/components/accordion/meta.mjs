export default {
  title: 'Accordion',
  summary: 'A vertically stacked set of expandable sections.',
  useWhen: 'revealing optional or hierarchical content while keeping the page compact',
  avoidWhen: 'the user needs to compare all sections at once; use visible sections or tabs instead',
  category: 'Overlays and disclosure',
  gallery: 'Content and feedback',
  example: `<shadcn-accordion collapsible>
  <shadcn-accordion-item value="shipping">
    <shadcn-accordion-trigger>Shipping</shadcn-accordion-trigger>
    <shadcn-accordion-content>Orders ship in 2 to 3 business days.</shadcn-accordion-content>
  </shadcn-accordion-item>
</shadcn-accordion>`,
  guide:
    'Each item holds a trigger and a content. `value` lists the open items, separated by commas. `type="single"` (the default) keeps one open, and only closes it on a second press with `collapsible`; `type="multiple"` opens any number. Set `heading-level` to fit the page’s outline; it is 3 by default. A user’s press fires `accordion-value-change` before the change; `preventDefault()` keeps things as they are.',
  accessibility:
    'Each trigger is a button inside a heading, and each open content is a region named by it. Arrows, Home and End move between headings. Closed content is out of the Tab order and the accessibility tree; where the browser has `hidden="until-found"`, find in page searches it and opens it.',
  rules: {
    do: `Give every item a stable unique \`value\`, and set \`heading-level\` to suit the page.`,
    dont: 'Do not hide information users must read to complete the current task.',
  },
};
