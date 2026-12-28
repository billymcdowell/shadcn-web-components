export default {
  title: 'AI File Tree',
  summary: 'The files of a project, or those an agent changed, as folders that open.',
  useWhen: 'the files that a reply or an agent run touched, for the reader to pick from',
  avoidWhen: 'there is one file; show a tool call or a line of text',
  category: 'AI elements',
  gallery: 'AI elements',
  example: `<shadcn-ai-file-tree selected="app/page.tsx"></shadcn-ai-file-tree>
<script type="module">
  document.querySelector('shadcn-ai-file-tree').files = [
    {
      type: 'folder',
      name: 'app',
      path: 'app',
      children: [{ type: 'file', name: 'page.tsx', path: 'app/page.tsx' }],
    },
  ];
</script>`,
  dependencies: 'Looks like Button’s small ghost variant; importing this subpath registers it.',
  guide: `## Files

\`files\` is a property: an array of \`{ type: 'file', name, path }\` and \`{ type: 'folder', name, path, children, open? }\`. \`path\` tells a row apart from every other, and a second row with the same path is left out. Folders start open unless \`open\` is \`false\`.

Set a new array to change the files. What the reader opened or closed, the selection and the focus stay, by path.

\`selected\` is the path of the selected file. \`ai-file-tree-selected-change\` and \`ai-file-tree-open-change\` come before a user's change and can be cancelled. \`setOpen(path, open)\` and \`isOpen(path)\` work folders from a script.

## From an AI SDK message

An example only, for tool parts that write files. The tool name and its input are the application's:

\`\`\`js
const paths = message.parts
  .filter((part) => part.type === 'tool-writeFile' && part.input?.path)
  .map((part) => part.input.path);
tree.files = toTree(paths); // build the folders from the paths
\`\`\``,
  accessibility:
    'A `tree` with one Tab stop, named by `label`. Up and Down move, Right and Left open, close, enter and leave folders (swapped right to left), Home and End go to the ends, `*` opens the sibling folders, and typing a name goes to it. Enter or Space selects a file or toggles a folder. Names are written left to right.',
  rules: {
    do: 'Give every file and folder its full path as `path`.',
    dont: 'Do not put buttons or links in a tree; show actions for the selected file beside it.',
  },
};
