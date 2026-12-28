export default {
  title: 'Button',
  summary: 'A control that triggers an immediate action, or a link styled as one.',
  useWhen: 'submitting, confirming, creating, deleting, or invoking application behavior',
  avoidWhen: 'linking to a page from running text; use a plain anchor',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: '<shadcn-button type="submit">Save changes</shadcn-button>',
  guide: `## In forms

\`type="submit"\` and \`type="reset"\` work as on a native button, including validation, \`name\`, \`value\` and the \`form\` and \`form*\` attributes. The default \`type\` is \`button\`. In the form's \`submit\` listener, \`event.submitter\` is a hidden native button with the same \`name\`, \`value\` and \`form*\` attributes, not the element itself.

## Links and icons

Set \`href\` to render a real link with button styling; \`target\`, \`rel\` and \`download\` are passed on. A disabled link has no \`href\`. Put \`data-icon="inline-start"\` or \`data-icon="inline-end"\` on an icon that sits beside text:

\`\`\`html
<shadcn-button variant="outline"><svg data-icon="inline-start" aria-hidden="true"></svg>New branch</shadcn-button>
<shadcn-button size="icon" variant="ghost" aria-label="Add item"><svg aria-hidden="true"></svg></shadcn-button>
<shadcn-button href="/docs">Read the docs</shadcn-button>
\`\`\``,
  accessibility:
    'The text in the element names the button. Give an icon-only button an `aria-label`. `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-expanded`, `aria-haspopup`, `aria-pressed` and `aria-controls` set on the element reach the button inside it. Do not put another interactive element inside it.',
  rules: {
    do: 'Use `type="submit"` for the action that sends a form, and leave the default `type` for everything else.',
    dont: 'Do not rely on color alone to distinguish destructive actions.',
  },
};
