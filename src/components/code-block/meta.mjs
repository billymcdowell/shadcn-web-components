export default {
  title: 'Code Block',
  summary: 'Code, terminal output, logs and diffs, with line numbers, a copy button and optional highlighting.',
  useWhen: 'showing code or the output of a command, as it is',
  avoidWhen: 'marking a word of code in a sentence; use a `code` element',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-code-block>
  <shadcn-code-block-header>
    <shadcn-code-block-title>package.json</shadcn-code-block-title>
    <shadcn-code-block-actions>
      <shadcn-code-block-copy-button></shadcn-code-block-copy-button>
    </shadcn-code-block-actions>
  </shadcn-code-block-header>
  <shadcn-code-block-content language="json" line-numbers>
    <script type="text/plain">
      {
        "name": "chat"
      }
    </script>
  </shadcn-code-block-content>
</shadcn-code-block>`,
  dependencies: `Highlighting needs \`shiki\`, an optional peer: \`npm install shiki\`. It is imported only when a code block has a \`language\`. Without it the code is shown plain and the console says why. On a CDN, add \`shiki\` and \`shiki/\` to your import map.`,
  guide: `## The code

Set \`code\` as a property or an attribute, or write it inside \`shadcn-code-block-content\`: as text, in a \`<pre>\`, in a \`<script type="text/plain">\`, or as a \`shadcn-code-block-line\` for each line. It is always shown as text. The indentation that a \`<script>\` or plain text shares with the markup around it is removed; a \`<pre>\` is taken as it is.

For code you did not write, use the property. Markup inside the element is read by the browser before this component sees it, and a \`</script>\` in such code would end the script.

## Lines

\`line-numbers\` numbers the lines, from \`start-line\`. \`highlighted-lines\`, \`added-lines\` and \`removed-lines\` take numbers and ranges, such as \`2,5-7\`, counted as the gutter counts them. Or give each line as a \`shadcn-code-block-line\` with \`variant="highlighted"\`, \`"added"\` or \`"removed"\`. The content draws the line, so give the element a \`part\` to style one:

\`\`\`css
shadcn-code-block-content::part(hunk) {
  color: var(--muted-foreground);
}
\`\`\`

Copying, by the button or by selecting, leaves out the line numbers and the diff markers.

## Highlighting

\`language\` can be \`bash\`, \`css\`, \`diff\`, \`html\`, \`javascript\`, \`json\`, \`jsx\`, \`markdown\`, \`python\`, \`sql\`, \`tsx\`, \`typescript\`, \`yaml\`, an alias such as \`ts\`, \`js\`, \`sh\` or \`yml\`, or \`ansi\` for the colours of terminal output. ANSI colours do not carry from one line to the next. Any other language is shown plain. The themes are \`github-light-default\` and \`github-dark-default\`, and follow the page's theme.

To choose the languages or themes, make a highlighter and set it once:

\`\`\`js
import {
  createShikiHighlighter,
  setCodeHighlighter,
  shikiLanguages,
} from '@billy_mcdowell/shadcn-web-components/code-block';

setCodeHighlighter(
  createShikiHighlighter({
    languages: { ...shikiLanguages, rust: () => import('shiki/langs/rust.mjs') },
  }),
);
\`\`\`

Another highlighter is an object with \`load(language)\`, which resolves \`true\` when it can highlight that language, and \`highlight(code, language, state)\`, which returns \`{ lines, state }\`: a list of \`{ content, color, darkColor }\` tokens for each line, and whatever it needs to carry on from there. Set it with \`setCodeHighlighter()\`, or as the \`highlighter\` property of one content. \`null\` turns highlighting off.

Code that grows is highlighted from the last whole line, so keep setting \`code\` as it streams.

## Size

Set \`max-height\` on \`shadcn-code-block-content\` to cap it, and \`fade="y"\` to fade its top and bottom edges while it scrolls. For "Show more", change the height from a button in a \`shadcn-code-block-footer\` and give the button \`aria-expanded\` and \`aria-controls\`.`,
  accessibility:
    'The code is in a `pre` that takes focus, so the keyboard can scroll it. It is a group named by `aria-label`, by the title of the block, or by `label` ("Code"). Line numbers are kept out of what is read where the browser allows it, and diff lines carry `+` or `−` as well as a tint. The copy button announces "Copied" or "Copy failed"; translate it with `label`, `copied-label` and `failed-label`. Code reads left to right on every page.',
};
