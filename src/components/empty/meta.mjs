export default {
  title: 'Empty',
  summary: 'A composed empty-state message with optional media and actions.',
  useWhen: 'explaining an empty collection, search result, or first-use state',
  avoidWhen: 'the interface is loading; use Skeleton or Spinner',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-empty>
  <shadcn-empty-header>
    <shadcn-empty-media variant="icon"><svg aria-hidden="true"></svg></shadcn-empty-media>
    <shadcn-empty-title>No projects yet</shadcn-empty-title>
    <shadcn-empty-description>Create your first project to get started.</shadcn-empty-description>
  </shadcn-empty-header>
  <shadcn-empty-content><shadcn-button>Create project</shadcn-button></shadcn-empty-content>
</shadcn-empty>`,
  guide: `## The short form

\`<shadcn-empty heading="No results" description="Try a different search."></shadcn-empty>\` draws an icon, a heading and the text by itself, with the slots \`icon\`, \`title\`, \`description\` and \`action\`.

## Looks

The border is dashed and has no width; show it with \`shadcn-empty::part(empty) { border-width: 1px; }\`. \`shadcn-empty-content\` is a column; set \`flex-direction: row\` on its \`content\` part to put buttons side by side.`,
  accessibility:
    'Hide decorative icons with `aria-hidden="true"`. `shadcn-empty-title` is not a heading element; add `role="heading"` and `aria-level` where the empty state needs one. If it appears after a search, announce the result in a live region.',
};
