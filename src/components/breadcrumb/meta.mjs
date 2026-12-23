export default {
  title: 'Breadcrumb',
  summary: 'A hierarchical trail showing the current page location.',
  useWhen: 'sites or applications with multiple navigation levels',
  avoidWhen: 'representing a sequence of steps; use dedicated step navigation',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-breadcrumb aria-label="Breadcrumb">
  <shadcn-breadcrumb-item><shadcn-breadcrumb-link href="/">Home</shadcn-breadcrumb-link></shadcn-breadcrumb-item>
  <shadcn-breadcrumb-separator>/</shadcn-breadcrumb-separator>
  <shadcn-breadcrumb-item><shadcn-breadcrumb-page>Settings</shadcn-breadcrumb-page></shadcn-breadcrumb-item>
</shadcn-breadcrumb>`,
};
