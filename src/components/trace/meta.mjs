export default {
  title: 'Trace',
  summary: 'The lines of what an agent did: tool calls, reasoning, sources and plans, with their status.',
  useWhen: 'listing the steps behind an answer, with detail that opens when asked for',
  avoidWhen: 'marking one event or a divider in a conversation; use Marker',
  category: 'Data and content',
  gallery: 'Content and feedback',
  example: `<shadcn-trace aria-label="Steps">
  <shadcn-trace-line>
    <shadcn-trace-icon><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5" /></svg></shadcn-trace-icon>
    <shadcn-trace-title>Ran pnpm install</shadcn-trace-title>
    <shadcn-trace-description>14s</shadcn-trace-description>
  </shadcn-trace-line>
  <shadcn-trace-collapsible>
    <shadcn-trace-collapsible-trigger>
      <shadcn-trace-line status="error">
        <shadcn-trace-title>Failed to run pnpm lint</shadcn-trace-title>
      </shadcn-trace-line>
    </shadcn-trace-collapsible-trigger>
    <shadcn-trace-collapsible-content>2 problems found.</shadcn-trace-collapsible-content>
  </shadcn-trace-collapsible>
</shadcn-trace>`,
  guide: `## Lines

A \`shadcn-trace-line\` holds a \`shadcn-trace-icon\`, a \`shadcn-trace-title\` and, if you want, a \`shadcn-trace-description\` and a second icon at the end. A title is one sentence and is cut off when there is no room; a description is not.

\`status\` is \`running\`, \`error\` or \`pending\`. A running title shimmers. Write the status in the title as well: "Running pnpm build", "Failed to run pnpm lint".

## Making a line do something

A line on its own is text. Wrap it in what it should do:

\`\`\`html
<a href="/files/docs.ts"><shadcn-trace-line>…</shadcn-trace-line></a>

<shadcn-sheet>
  <shadcn-sheet-trigger><shadcn-trace-line>…</shadcn-trace-line></shadcn-sheet-trigger>
  <shadcn-sheet-content>…</shadcn-sheet-content>
</shadcn-sheet>
\`\`\`

Dialog, drawer and popover triggers work the same way. A link that opens a new tab should say so in its title, in text hidden for sight only.

## Lines that open

Put the line in a \`shadcn-trace-collapsible-trigger\` and the detail in a \`shadcn-trace-collapsible-content\`, both inside a \`shadcn-trace-collapsible\`. Add \`open\` to start open. Content stays in the page while closed, so there is nothing like React's \`keepMounted\` to set.

A user's change fires \`trace-collapsible-open-change\` before it happens, and \`preventDefault()\` refuses it. To open a line while it streams and let the reader's click win, stop setting \`open\` once the event has fired:

\`\`\`js
let chosen;
line.addEventListener('trace-collapsible-open-change', (event) => (chosen = event.detail.open));
line.open = chosen ?? running;
\`\`\`

Lay out the detail on its box:

\`\`\`css
shadcn-trace-collapsible-content::part(content) {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
\`\`\`

For text that keeps its line breaks, set \`white-space: pre-wrap\` on \`::part(content)\`.

## Lists

\`shadcn-trace\` is a list, and each of its children is an item. Nest one in the content of a line for the steps inside a step.`,
  accessibility:
    'A trace is a list. Icons are hidden from screen readers, so the title is the name of a line: write it as a sentence. A line that opens is a button with `aria-expanded`; a line in a link or a trigger takes that element’s keyboard and focus behaviour. Status is shown with colour and motion, so put it in the title too. The shimmer stops with reduced motion.',
};
