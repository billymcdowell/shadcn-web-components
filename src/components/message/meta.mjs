export default {
  title: 'Message',
  summary: 'One message of a conversation: avatar, alignment, header and footer around a bubble.',
  useWhen: 'laying out what each side of a conversation said',
  avoidWhen: 'there is no sender or side, such as a line about what happened; use Marker',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-message>
  <shadcn-message-avatar>
    <shadcn-avatar><shadcn-avatar-fallback>OL</shadcn-avatar-fallback></shadcn-avatar>
  </shadcn-message-avatar>
  <shadcn-message-content>
    <shadcn-message-header>Olivia</shadcn-message-header>
    <shadcn-bubble variant="muted">
      <shadcn-bubble-content>I already checked the logs.</shadcn-bubble-content>
    </shadcn-bubble>
    <shadcn-message-footer>Read yesterday</shadcn-message-footer>
  </shadcn-message-content>
</shadcn-message>`,
  dependencies: 'Bubble for the surface, and Avatar. Import them too.',
  guide:
    '`align="end"` puts a message on the reader’s own side. `shadcn-message` lays out the row only: put a `shadcn-bubble`, an `shadcn-attachment` or your own element in the content. Stack messages of one sender in a `shadcn-message-group`, with an empty `shadcn-message-avatar` on all but the last. The avatar stays level with the message when there is a footer, and beside a `ghost` bubble the header and footer are not indented. For a scrolling conversation use Message Scroller.',
  accessibility:
    'A message adds no role or name. Say who is speaking in text, such as a header, or in the `alt` of the avatar: the side alone does not. Give each footer button that is only an icon an `aria-label`, and announce progress with a `shadcn-marker role="status"`.',
};
