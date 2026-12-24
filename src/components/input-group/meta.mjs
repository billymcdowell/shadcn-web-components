export default {
  title: 'Input Group',
  summary: 'An input or textarea with text, icons or buttons inside its border.',
  useWhen: 'units, icons, actions, or fixed text attached to a form control',
  avoidWhen: 'several independent form fields need grouping',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-input-group>
  <shadcn-input-group-input name="domain" aria-label="Domain"></shadcn-input-group-input>
  <shadcn-input-group-addon>
    <shadcn-input-group-text>https://</shadcn-input-group-text>
  </shadcn-input-group-addon>
  <shadcn-input-group-addon align="inline-end">
    <shadcn-input-group-button>Copy</shadcn-input-group-button>
  </shadcn-input-group-addon>
</shadcn-input-group>`,
  guide: `## Parts

\`align\` on an add-on is \`inline-start\` (default), \`inline-end\`, \`block-start\` or \`block-end\`. Put the control first in the markup so that Tab reaches it before the buttons; \`align\` places the add-ons.

To draw a line between a block add-on and the control, style \`::part(addon)\`. To push a button to the end of a block add-on, give it \`style="margin-inline-start: auto"\`.

The \`prefix\` and \`suffix\` slots of earlier versions still work.`,
  accessibility:
    'The add-ons are not part of the control’s name. Name the control with a label or `aria-label`, and give an icon button an `aria-label`.',
  rules: {
    do: 'Use `shadcn-input-group-input` or `shadcn-input-group-textarea` as the control.',
    dont: 'Do not place more than one control in one input group.',
  },
};
