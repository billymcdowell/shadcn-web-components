export default {
  title: 'Scroll Area',
  summary: 'A native scroller with scroll bars drawn over its content.',
  useWhen: 'a list, a menu of tags or a strip of pictures that needs the same scroll bars in every browser',
  avoidWhen: 'the whole page scrolls, or the browser’s own scroll bar is fine',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-scroll-area style="height: 12rem; width: 12rem" aria-label="Versions">
  <div>v1.2.0-beta.50</div>
  <div>v1.2.0-beta.49</div>
  <!-- … -->
</shadcn-scroll-area>`,
  guide:
    'Size the element with `height`, `max-height` or `width`. A vertical bar comes with it; add `<shadcn-scroll-bar orientation="horizontal">` for content that is wider than the area. `type` chooses when the bars show: `auto` (while there is something to scroll to, the default), `always`, `scroll` or `hover`. `scroll-fade` fades the edges there is more beyond (`scroll-fade="x"` sideways). Scrolling is the browser’s: `scrollTop`, `scrollTo()` and `scrollBy()` work on the element, and `scroll` events are heard on its `viewport`.',
  accessibility:
    'The viewport is in the Tab order when it scrolls and nothing in it can take focus, so the keys can scroll it. `aria-label` or `aria-labelledby` on the element names it, as a region. The bars are for pointers and are hidden from screen readers.',
};
