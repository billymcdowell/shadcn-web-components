export default {
  title: 'Pagination',
  summary: 'Navigation links for moving between paged result sets.',
  useWhen: 'splitting long lists or tables across numbered pages with previous and next controls',
  avoidWhen: 'a table needs paging with built-in controls; use Data Table',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-pagination>
  <shadcn-pagination-content>
    <shadcn-pagination-item><shadcn-pagination-previous href="?page=1"></shadcn-pagination-previous></shadcn-pagination-item>
    <shadcn-pagination-item><shadcn-pagination-link href="?page=1">1</shadcn-pagination-link></shadcn-pagination-item>
    <shadcn-pagination-item><shadcn-pagination-link href="?page=2" current>2</shadcn-pagination-link></shadcn-pagination-item>
    <shadcn-pagination-item><shadcn-pagination-ellipsis></shadcn-pagination-ellipsis></shadcn-pagination-item>
    <shadcn-pagination-item><shadcn-pagination-next href="?page=3"></shadcn-pagination-next></shadcn-pagination-item>
  </shadcn-pagination-content>
</shadcn-pagination>`,
  guide:
    'The links look like buttons and are real anchors, so middle and modified clicks work. For a client-side router, call `preventDefault()` on a link’s `click` when no modifier key is held. Below 640px, previous and next show only their chevrons. `text` and `label` translate them.',
  accessibility: `Mark the current page with the \`current\` attribute on \`shadcn-pagination-link\`. Disable \`shadcn-pagination-previous\` on the first page.`,
  rules: {
    do: `Use real \`href\` values for page links; mark the active page with \`current\`.`,
    dont: 'Do not disable every control when only the previous link should be unavailable on page one.',
  },
};
