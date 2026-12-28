export default {
  title: 'Breadcrumb',
  summary: 'A trail showing where the current page is.',
  useWhen: 'sites or applications with multiple navigation levels',
  avoidWhen: 'representing a sequence of steps; use dedicated step navigation',
  category: 'Navigation',
  gallery: 'Navigation',
  example: `<shadcn-breadcrumb>
  <shadcn-breadcrumb-list>
    <shadcn-breadcrumb-item><shadcn-breadcrumb-link href="/">Home</shadcn-breadcrumb-link></shadcn-breadcrumb-item>
    <shadcn-breadcrumb-separator></shadcn-breadcrumb-separator>
    <shadcn-breadcrumb-item><shadcn-breadcrumb-page>Settings</shadcn-breadcrumb-page></shadcn-breadcrumb-item>
  </shadcn-breadcrumb-list>
</shadcn-breadcrumb>`,
  guide:
    'Put items and separators in a `shadcn-breadcrumb-list`. A separator shows a chevron, or the mark you put in it. To fold pages away, put a `shadcn-breadcrumb-ellipsis` in a Dropdown Menu trigger, with an `aria-label` on the button around it. A client-side router can call `preventDefault()` on a link’s `click`; middle and modified clicks still open the `href`.',
  accessibility:
    'It is a navigation landmark named “breadcrumb”; change the name with `aria-label` or `label`. The last crumb is marked as the current page. Separators are not read.',
};
