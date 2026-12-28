export default {
  title: 'Skeleton',
  summary: 'A placeholder that approximates content while it loads.',
  useWhen: 'preserving layout and communicating the shape of incoming content',
  avoidWhen: 'a short action has no meaningful content shape; use Spinner',
  category: 'Feedback',
  gallery: 'Content and feedback',
  example: '<shadcn-skeleton style="width: 12rem; height: 1rem"></shadcn-skeleton>',
  guide: 'Size it with styles on the element, or with `width` and `height`, or with a `variant`: `circle`, `text`, `heading`, `avatar`, `button` or `card`. A skeleton with no size has no height.',
  accessibility:
    'Skeletons are hidden from assistive technology. Mark the region that is loading with `aria-busy="true"` and, where the wait matters, say that it is loading in text.',
};
