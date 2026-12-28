export default {
  title: 'Data Table',
  summary: 'A table that sorts, filters, pages, chooses rows, hides columns and has a menu for each row.',
  useWhen: 'rows of data the user sorts, filters, pages through or chooses from, in the browser or on a server',
  avoidWhen: 'the user only reads the table; use Table',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-data-table aria-label="Payments" page-size="10" selectable></shadcn-data-table>
<script type="module">
  const table = document.querySelector('shadcn-data-table');
  table.columns = [
    { accessorKey: 'email', header: 'Email', sortable: true },
    { accessorKey: 'amount', header: 'Amount', sortable: true, align: 'end' },
  ];
  table.data = [{ id: '1', email: 'ada@example.com', amount: 316 }];
</script>`,
  accessibility:
    'Name the table with `aria-label` or `aria-labelledby`. The column that is sorted has `aria-sort`, sortable headers are buttons, and the number of results is announced after a filter. Give `row-actions-label`, `select-row-label` and the other labels in the language of the page.',
  rules: {
    do: 'Set `columns` and `data` from a script, give every row an `id`, and set new arrays when they change.',
    dont: 'Do not change `data` or a row in place and expect the table to notice: set a new array, or call `refresh()`.',
  },
  guide: `## Columns

\`\`\`js
table.columns = [
  { accessorKey: 'status', header: 'Status' },
  { accessorKey: 'email', header: 'Email', sortable: true, hideable: false },
  { id: 'name', header: 'Name', accessorFn: (row) => \`\${row.first} \${row.last}\` },
  { accessorKey: 'amount', header: 'Amount', sortable: true, align: 'end', cell: (value) => money.format(value) },
];
\`\`\`

\`cell(value, row)\` returns text, an element or a Lit template. A string is always text. The table draws cells in its shadow root, so a stylesheet of the page does not reach them: use this library's elements, a \`style\` attribute or your own custom elements. An element that \`cell\` returns is kept until that row object or value changes. \`headerContent()\` does the same for a header; \`header\` stays the column's name.

Give every row an \`id\`, or name another property with \`row-id-key\`. Choices are held by it through sorting, filtering and new data.

## Filters

The input searches every column that is not \`filterable: false\`, or only \`filter-column\`. For controls of your own, put them in the \`toolbar\` slot and set \`columnFilters\`, such as \`{ status: 'failed' }\`.

## Row actions

\`\`\`js
table.rowActions = [
  { id: 'copy', label: 'Copy ID' },
  { id: 'delete', label: 'Delete', variant: 'destructive', separator: true },
];
table.addEventListener('data-table-row-action', ({ detail }) => {
  console.log(detail.action, detail.rowId, detail.row);
});
\`\`\`

## Server side

With \`manual\`, \`data\` is the rows of one page and \`rowCount\` the number of all of them. The sort, filter and page events fire before the change and have the query as it will be. Set \`loading\` while you fetch, and \`errorMessage\` if it fails.

\`\`\`js
async function load(query) {
  table.loading = true;
  table.errorMessage = '';
  try {
    const { rows, total } = await fetchRows(query);
    table.data = rows;
    table.rowCount = total;
  } catch {
    table.errorMessage = 'Could not load the rows.';
  }
  table.loading = false;
}
for (const name of ['data-table-sort-change', 'data-table-filter-change', 'data-table-page-change']) {
  table.addEventListener(name, (event) => load(event.detail.query));
}
load(table.query);
\`\`\`

The filter event fires on every keystroke, so wait for a pause before fetching, and ignore an answer that arrives after a newer one was asked for.

## Events

Every event fires before the change and is cancelable: read its \`detail\`, not the element. A script that sets a property, or calls \`nextPage()\`, fires nothing.`,
};
