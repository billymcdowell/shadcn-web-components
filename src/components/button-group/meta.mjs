export default {
  title: 'Button Group',
  summary: 'A layout primitive that visually joins related buttons and fields.',
  useWhen: 'grouping adjacent actions of equal weight, or a field with the buttons that act on it',
  avoidWhen: 'the choice stays selected; use Toggle Group, or Radio Group in a form',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-button-group aria-label="Text alignment">
  <shadcn-button variant="outline">Left</shadcn-button>
  <shadcn-button variant="outline">Center</shadcn-button>
  <shadcn-button variant="outline">Right</shadcn-button>
</shadcn-button-group>`,
  guide:
    'Put `shadcn-button`, `shadcn-input`, `shadcn-input-group`, `shadcn-native-select` or a button in a dropdown menu, popover or tooltip trigger straight into the group. A field takes the width that is left in a row. `orientation="vertical"` makes a column.\n\n`shadcn-button-group-text` adds text, an icon or a label, and `shadcn-button-group-separator` draws a line between two filled buttons. To keep sets apart, put button groups inside a button group. Controls wrapped in an element of your own, such as a `div`, are not joined.',
  accessibility:
    'The group has `role="group"`. Name it with `aria-label` or `aria-labelledby`. Every control keeps its own Tab stop. Name icon-only buttons with `aria-label`.',
  rules: {
    do: 'Use `variant="outline"`, or a separator between filled buttons.',
    dont: 'Do not use it to hold a selection; use Toggle Group.',
  },
};
