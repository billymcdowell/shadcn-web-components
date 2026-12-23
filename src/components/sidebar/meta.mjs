export default {
  title: 'Sidebar',
  summary: 'A persistent, optionally collapsed side-region container.',
  useWhen: 'application navigation or tools that remain available beside main content',
  avoidWhen: 'temporary or modal supporting content; use Sheet or Drawer',
  category: 'Navigation',
  gallery: 'Layout and data',
  example: `<shadcn-sidebar>
  <nav aria-label="Primary"><a href="/dashboard">Dashboard</a><a href="/settings">Settings</a></nav>
</shadcn-sidebar>`,
};
