export default {
  title: 'AI Inline Citation',
  summary: 'A source in the sentence it supports, with its title and link in a hover card.',
  useWhen: 'naming the source of a claim in the running text of a reply',
  avoidWhen: 'listing all the sources after a reply; use AI Sources',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<p>Next.js streams a route in chunks.
  <shadcn-ai-inline-citation
    url="https://nextjs.org/docs/app/getting-started/linking-and-navigating#streaming"
    heading="Linking and Navigating"
    description="How the App Router streams a route to the browser."
  ></shadcn-ai-inline-citation>
</p>`,
  dependencies: 'Built on Hover Card and Button; importing this subpath registers them.',
  guide: `## Sources

\`url\`, \`heading\` and \`description\` are text. The button shows the name of the site, or \`label\`. Put a quotation or anything else for the card in the element.

The URL is checked: only \`http\`, \`https\`, \`mailto\` and \`tel\` become a link, which opens in a new tab. Other URLs are shown as text.

## From an AI SDK message

An example only, for a \`source-url\` part:

\`\`\`js
const citation = document.createElement('shadcn-ai-inline-citation');
citation.url = part.url;
citation.heading = part.title ?? '';
paragraph.append(citation);
\`\`\``,
  accessibility:
    'The button is named by its text and reports `aria-expanded`. Keyboard focus opens the card, Tab goes to its link and Escape closes it. A tap or a press opens it too. The link says that it opens in a new tab (`new-tab-label`).',
  rules: {
    do: 'Put the citation after the sentence it supports.',
    dont: 'Do not put anything in the card that the sentence cannot do without.',
  },
};
