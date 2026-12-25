export default {
  title: 'Sonner',
  summary: 'Deprecated: the 0.2.1 form of Toast, which still works.',
  useWhen: 'keeping code written for 0.2.1 working; use Toast in new code',
  avoidWhen: 'writing new code; use shadcn-toaster and toast() from the toast subpath',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-sonner position="bottom-right" rich-colors close-button></shadcn-sonner>',
  accessibility:
    'As for Toast. Alt+T moves focus to the toasts, as F6 does, and the close buttons are named "Dismiss notification".',
  guide: `## Move to Toast

\`shadcn-sonner\` is \`shadcn-toaster\` with the defaults it had in 0.2.1. \`toast()\` is the same function from either subpath, so both can be used while you move.

\`\`\`diff
- import { toast } from '@billy_mcdowell/shadcn-web-components/sonner';
+ import { toast } from '@billy_mcdowell/shadcn-web-components/toast';

- <shadcn-sonner></shadcn-sonner>
+ <shadcn-toaster></shadcn-toaster>
\`\`\`

| \`shadcn-sonner\` | \`shadcn-toaster\` |
| --- | --- |
| \`duration\`, 4000 | \`timeout\`, 5000 |
| \`visible-toasts\` | \`limit\` |
| no close buttons; \`close-button\` adds them | close buttons; \`close-button="false"\` removes them |
| F6 or Alt+T | F6 |

The part names are the same. See the Toast guide for everything else.`,
};
