export default {
  title: 'Tooltip',
  summary: 'A brief, non-interactive label shown on hover or focus.',
  useWhen: 'clarifying an unfamiliar icon or terse control',
  avoidWhen: 'content is essential, lengthy, or interactive; keep it visible or use Popover',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-tooltip>
  <shadcn-tooltip-trigger><shadcn-button size="icon" aria-label="Archive">⌄</shadcn-button></shadcn-tooltip-trigger>
  <shadcn-tooltip-content side="top">Archive</shadcn-tooltip-content>
</shadcn-tooltip>`,
  accessibility: 'The trigger must remain understandable without hover. Tooltips also open on keyboard focus and are not a place for interactive content.',
};
