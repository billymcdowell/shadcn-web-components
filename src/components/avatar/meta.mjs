export default {
  title: 'Avatar',
  summary: 'A compact representation of a person or entity with fallback content.',
  useWhen: 'identity in profiles, comments, lists, and account controls',
  avoidWhen: 'the image is content rather than identity; use a normal image',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-avatar>
  <shadcn-avatar-image src="ada.jpg" alt="Ada Lovelace"></shadcn-avatar-image>
  <shadcn-avatar-fallback>AL</shadcn-avatar-fallback>
</shadcn-avatar>`,
  guide: `## Image and fallback

The fallback shows while the image loads and if it fails; an image the browser already has is shown at once. \`src\` can be changed at any time.

## Sizes, badges and groups

\`size\` is \`sm\`, \`default\` or \`lg\`, and \`--avatar-size\` sets any other size. \`shadcn-avatar-badge\` marks a corner. Wrap avatars in \`shadcn-avatar-group\` to overlap them, and end with \`shadcn-avatar-group-count\`:

\`\`\`html
<shadcn-avatar-group aria-label="Reviewers">
  <shadcn-avatar><shadcn-avatar-fallback>AL</shadcn-avatar-fallback></shadcn-avatar>
  <shadcn-avatar><shadcn-avatar-fallback>GH</shadcn-avatar-fallback></shadcn-avatar>
  <shadcn-avatar-group-count>+3</shadcn-avatar-group-count>
</shadcn-avatar-group>
\`\`\``,
  accessibility:
    'Give the image an `alt`, or leave it empty when the name is written beside the avatar. The fallback is read as its text, so keep the name nearby when initials are not enough. Give a badge an `aria-label` if it says something, and name a group with `aria-label`.',
};
