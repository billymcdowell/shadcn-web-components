export default {
  title: 'Bubble',
  summary: 'The surface of a chat message, with variants, alignment and reactions.',
  useWhen: 'framing chat text, quoted replies, suggestions and their reactions',
  avoidWhen: 'you need the sender, avatar or actions of a message; wrap the bubble in Message',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-bubble variant="muted">
  <shadcn-bubble-content>The stale route is gone.</shadcn-bubble-content>
  <shadcn-bubble-reactions aria-label="Reactions: thumbs up"><span>👍</span></shadcn-bubble-reactions>
</shadcn-bubble>`,
  guide:
    'Variants are `default`, `secondary`, `muted`, `tinted`, `outline`, `ghost` and `destructive`. A bubble is as wide as its content up to 80% of the column; `ghost` has no surface and takes the whole column, for long answers and Markdown. Lay bubbles out in a flex column so `align="end"` can place them. `type="button"` or `href` on the content makes it a suggestion to press or a link. Reactions take `side` (`top`, `bottom`) and `align` (`start`, `end`), and lie over the edge, so leave room. A long message folds with a `shadcn-collapsible` in the content.',
  accessibility:
    'Give a row of emoji reactions an `aria-label`; it is then read as one image. Reactions that are buttons stay buttons, and each needs its own name. Do not rely on a variant’s colour to say something failed: say it in the text.',
};
