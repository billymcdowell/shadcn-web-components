export default {
  title: 'Toast',
  summary: 'A succinct message that is displayed temporarily.',
  useWhen: 'confirming completed actions or reporting passing application status',
  avoidWhen: 'the message must stay available or needs a decision; use visible content or Alert Dialog',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-toaster></shadcn-toaster>',
  guide: `## Show a toast

Put one \`<shadcn-toaster>\` on the page and call \`toast()\` from any script. Toasts made before the toaster is there wait for it.

\`\`\`js
import { toast } from '@billy_mcdowell/shadcn-web-components/toast';

toast('Event created', { description: 'Sunday, December 3 at 9:00 AM' });
toast.success('Changes saved');
toast.error('Could not save');
toast.info('A new version is out');
toast.warning('Your session ends soon');
\`\`\`

Current shadcn's form, with one object, works too:

\`\`\`js
const id = toast.add({
  title: 'Event created',
  actionProps: { children: 'Undo', onClick: () => toast.close(id) },
});
toast.update(id, { description: 'Sunday at 9:00' });
\`\`\`

A string is always shown as text. Pass an element of your own as the title, or as \`content\`, to show it in the toast. It stays in the light DOM of the toaster, so page styles reach it. A \`<shadcn-toast-close>\` in it closes the toast.

## Actions

\`action\` and \`cancel\` are \`{ label, onClick }\`, and close the toast after \`onClick\`. The button of \`actionProps\` leaves it open.

## Loading and promises

\`toast.loading()\` stays until it is updated or closed. \`toast.promise()\` shows a loading toast and turns it into a success or an error. Each state is a title, an object of options, or a function of the result that returns either.

\`\`\`js
toast.promise(saveEvent(), {
  loading: 'Creating event…',
  success: (event) => \`\${event.name} created.\`,
  error: 'Could not create event.',
});
\`\`\`

## Time, place and number

A toast closes after \`duration\` milliseconds, or after the toaster's \`timeout\` (5000). \`Infinity\` keeps it. Timers stop while the pointer or keyboard is on the toasts and while the page is hidden or the window is not in use.

\`position\` is one of the six corners and edges. \`limit\` (3) is how many are shown; older ones wait behind. \`expand\` keeps the stack open and \`rich-colors\` colors toasts by type. \`close-button="false"\` removes the close buttons; \`closeButton\` on one toast decides for that one. A toast can be swiped off towards the edges it is near.

## Closing

Before a user closes a toast it fires \`toast-open-change\`, which \`preventDefault()\` refuses. \`toast.dismiss(id)\` and \`toast.close(id)\` close from a script and fire nothing. Without an id they close all.

## Dialogs

While a modal is open the toasts are shown inside it, because everything outside it is inert. The toaster makes a copy of itself there with the same tag, attributes and classes, so \`::part()\` styles apply. A selector that depends on the toaster's id or place in the page does not.

## More than one toaster

The first toaster on the page shows the toasts of \`toast()\`. For a second set, make a function of its own:

\`\`\`js
const uploads = createToastManager();
document.querySelector('#uploads').manager = uploads;
uploads('Uploading file…');
\`\`\``,
  accessibility:
    'The toasts are in a region named Notifications (change it with `aria-label`). Each toast is announced once, politely, or at once for errors and `priority: \'high\'`. F6 moves focus to the toasts and back; Tab goes through them; Escape closes the focused one, and focus moves to the next. Do not put anything in a toast that the user cannot also reach another way, because it goes away.',
  rules: {
    do: 'Mount one toaster, high in the page, and keep it there.',
    dont: 'Do not wrap the toaster in a live region of your own.',
  },
};
