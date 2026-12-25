export default {
  title: 'Message Scroller',
  summary: 'The scrolling of a chat transcript: it follows a reply, keeps the place of a reader and jumps to a message.',
  useWhen: 'a conversation grows while it is being read, such as a chat or an assistant that streams its reply',
  avoidWhen: 'the content does not arrive at the end, such as a long list or panel; use Scroll Area',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-message-scroller-provider auto-scroll default-scroll-position="last-anchor">
  <shadcn-message-scroller style="height: 24rem">
    <shadcn-message-scroller-viewport>
      <shadcn-message-scroller-content>
        <shadcn-message-scroller-item message-id="1" scroll-anchor>
          <shadcn-message align="end">
            <shadcn-message-content>
              <shadcn-bubble><shadcn-bubble-content>Why did the build fail?</shadcn-bubble-content></shadcn-bubble>
            </shadcn-message-content>
          </shadcn-message>
        </shadcn-message-scroller-item>
        <shadcn-message-scroller-item message-id="2">
          <shadcn-message>
            <shadcn-message-content>
              <shadcn-bubble variant="ghost"><shadcn-bubble-content>A workspace package is missing.</shadcn-bubble-content></shadcn-bubble>
            </shadcn-message-content>
          </shadcn-message>
        </shadcn-message-scroller-item>
      </shadcn-message-scroller-content>
    </shadcn-message-scroller-viewport>
    <shadcn-message-scroller-button></shadcn-message-scroller-button>
  </shadcn-message-scroller>
</shadcn-message-scroller-provider>`,
  dependencies: 'Message, Bubble and Marker for what is in the rows. Import them too.',
  guide:
    'Give the scroller a parent with a height, or set one on it. Wrap every child of the content in a `shadcn-message-scroller-item`. Put `scroll-anchor` on the row that starts a turn: when one is added it goes near the top, with `scroll-previous-item-peek` pixels of what came before. `auto-scroll` follows the reply while the reader is at the end, and any scroll away stops it. `default-scroll-position` opens a saved thread at the `end`, the `start` or the `last-anchor`. Earlier messages added above do not move what is being read. On the provider, `scrollToMessage(id)`, `scrollToEnd()` and `scrollToStart()` move it, `scrollable` and `visibility` say where the reader is, and `message-scroller-scrollable-change` and `message-scroller-visibility-change` report changes. Set `message-id` on every message you want to reach or see reported. Animate arriving rows with `transform` or `opacity`, not height. Rows far from view are not drawn (`content-visibility: auto`), so long threads need no virtualizer.',
  accessibility:
    'The viewport is a region named "Messages" that Tab reaches and the keys scroll; rename it with `aria-label` on `shadcn-message-scroller-viewport`. The content is a `log` with `aria-relevant="additions"`. Set `aria-busy="true"` on `shadcn-message-scroller-content` while a reply streams. The scroll button can only be reached while there is somewhere to go.',
};
