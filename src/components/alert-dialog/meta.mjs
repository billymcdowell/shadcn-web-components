export default {
  title: 'Alert Dialog',
  summary: 'A modal question that needs an answer before anything else.',
  useWhen: 'asking the user to confirm or cancel an irreversible or high-impact action',
  avoidWhen: 'showing ordinary content or a low-risk form; use Dialog instead',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-alert-dialog>
  <shadcn-alert-dialog-trigger><shadcn-button variant="outline">Delete project</shadcn-button></shadcn-alert-dialog-trigger>
  <shadcn-alert-dialog-content>
    <shadcn-alert-dialog-header>
      <shadcn-alert-dialog-title>Delete project?</shadcn-alert-dialog-title>
      <shadcn-alert-dialog-description>This cannot be undone.</shadcn-alert-dialog-description>
    </shadcn-alert-dialog-header>
    <shadcn-alert-dialog-footer>
      <shadcn-alert-dialog-cancel>Cancel</shadcn-alert-dialog-cancel>
      <shadcn-alert-dialog-action variant="destructive">Delete</shadcn-alert-dialog-action>
    </shadcn-alert-dialog-footer>
  </shadcn-alert-dialog-content>
</shadcn-alert-dialog>`,
  guide: `## Actions

\`shadcn-alert-dialog-cancel\` and \`shadcn-alert-dialog-action\` draw a button around a label, with \`variant\` and \`size\` as on \`shadcn-button\`; cancel is \`outline\` by default. Put your own control inside instead and they only add the behaviour. Both close the dialog.

For work that may fail, keep it open and close it yourself:

\`\`\`js
action.addEventListener('click', async (event) => {
  event.preventDefault();
  await deleteProject();
  document.querySelector('shadcn-alert-dialog').open = false;
});
\`\`\`

\`size="sm"\` on the content gives a narrow dialog with the two answers side by side. \`shadcn-alert-dialog-media\` in the header holds an icon.`,
  accessibility: 'Always give it a title and a description. Focus starts on the cancel, or on the element with `autofocus`, and the page behind is inert. Escape closes it; a press outside does not.',
};
