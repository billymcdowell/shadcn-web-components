export default {
  title: 'Collapsible',
  summary: 'A disclosure that shows or hides one content region.',
  useWhen: 'optional details controlled by one trigger',
  avoidWhen: 'managing several related disclosure sections; use Accordion',
  category: 'Overlays and disclosure',
  gallery: 'Layout and data',
  example: `<shadcn-collapsible>
  <shadcn-collapsible-trigger>
    <shadcn-button variant="outline">Advanced settings</shadcn-button>
  </shadcn-collapsible-trigger>
  <shadcn-collapsible-content>Advanced settings go here.</shadcn-collapsible-content>
</shadcn-collapsible>`,
  guide:
    'Put your own control in the trigger, or only text to get a plain button. The content animates to its height and grows with what is in it. Style `shadcn-collapsible-content::part(content)`; the element itself has no box. A user’s change fires `collapsible-open-change` before it happens; `preventDefault()` keeps it as it is.',
  accessibility:
    'The trigger carries `aria-expanded`. Closed content is out of the Tab order and the accessibility tree. Where the browser has `hidden="until-found"`, find in page searches it and opens it.',
};
