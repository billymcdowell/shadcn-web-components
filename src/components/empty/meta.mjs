export default {
  title: 'Empty',
  summary: 'A composed empty-state message with optional icon and action.',
  useWhen: 'explaining an empty collection, search result, or first-use state',
  avoidWhen: 'the interface is loading; use Skeleton or Spinner',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-empty heading="No projects" description="Create your first project to get started.">
  <shadcn-button slot="action">Create project</shadcn-button>
</shadcn-empty>`,
};
