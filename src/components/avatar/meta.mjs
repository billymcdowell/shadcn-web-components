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
};
