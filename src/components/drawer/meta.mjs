export default {
  title: 'Drawer',
  summary: 'A modal panel that enters from an edge, optimized for compact screens.',
  useWhen: 'mobile-first supporting tasks, filters, or details',
  avoidWhen: 'showing persistent navigation or desktop utility panels; use Sidebar or Sheet',
  category: 'Overlays and disclosure',
  gallery: 'Menus and overlays',
  example: `<shadcn-drawer show-swipe-handle>
  <shadcn-drawer-trigger><shadcn-button variant="outline">Open filters</shadcn-button></shadcn-drawer-trigger>
  <shadcn-drawer-content>
    <shadcn-drawer-header>
      <shadcn-drawer-title>Filters</shadcn-drawer-title>
      <shadcn-drawer-description>Narrow the results.</shadcn-drawer-description>
    </shadcn-drawer-header>
    <shadcn-drawer-footer>
      <shadcn-drawer-close><shadcn-button>Apply</shadcn-button></shadcn-drawer-close>
    </shadcn-drawer-footer>
  </shadcn-drawer-content>
</shadcn-drawer>`,
  guide: `## Swiping

\`swipe-direction\` on the drawer is \`down\` (default), \`up\`, \`left\` or \`right\`: the way a swipe closes it, and so the edge it is on. A finger can swipe from anywhere; content that scrolls, scrolls first. A mouse drags the handle, which \`show-swipe-handle\` shows. Put \`data-swipe-ignore\` on anything that has its own use for a drag. Inputs, sliders and elements with a \`touch-action\` that claims the direction are left alone already.

Only the header and footer have padding, so give your own content some.

## Snap points

\`snap-points\` lists the sizes the drawer rests at, such as \`"20rem 1"\`: a number up to 1 is a fraction of the viewport, a larger one is pixels, and \`px\` and \`rem\` work too. \`snapPoint\` is where it is. \`drawer-snap-point-change\` fires before a user moves it. With two or more, the handle is shown and is a button: it goes to the next size, and the arrow keys step through them.

## Nested and non-modal

A drawer written inside another stacks on it. With \`modal="false"\` there is no overlay and the page stays usable; add \`disable-pointer-dismissal\` so that using the page does not close it.`,
  accessibility: 'Give every drawer a title, and normally a description. Focus moves in on open, and returns to the trigger on close; a modal drawer makes the page behind inert. Escape and a press outside close it, so nothing needs a swipe: keep a close button for touch screens. Turn closing off with `dismissible="false"`.',
};
