export default {
  title: 'Attachment',
  summary: 'A file or picture with its name, upload state and actions.',
  useWhen: 'showing files in a composer, a message or an upload list',
  avoidWhen: 'choosing files, which is an input of type file; or a general list row, which is Item',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-attachment>
  <shadcn-attachment-media>PDF</shadcn-attachment-media>
  <shadcn-attachment-content>
    <shadcn-attachment-title>sales-dashboard.pdf</shadcn-attachment-title>
    <shadcn-attachment-description>PDF · 2.4 MB</shadcn-attachment-description>
  </shadcn-attachment-content>
  <shadcn-attachment-actions>
    <shadcn-attachment-action aria-label="Remove sales-dashboard.pdf">✕</shadcn-attachment-action>
  </shadcn-attachment-actions>
</shadcn-attachment>`,
  dependencies: 'Attachment actions are Buttons; this import registers them.',
  guide:
    '`state` is `idle`, `uploading`, `processing`, `error` or `done`; the title shimmers while busy. `size` is `default`, `sm` or `xs`, and `orientation="vertical"` puts the media above the words. Put `<shadcn-attachment-media variant="image">` around an `img` for a preview. A `shadcn-attachment-trigger` makes the whole card a button, or a link with `href`, under the actions; wrap it in a `shadcn-dialog-trigger` to open a dialog. `shadcn-attachment-group` is a row that scrolls and snaps.',
  accessibility:
    'Give each icon-only action an `aria-label` that names the file, and the trigger one that says what it does. The trigger and the actions are separate buttons, never one inside another. Say why an upload failed in the description. A group with nothing focusable in it is a Tab stop while it scrolls; name it with `aria-label`.',
};
