export default {
  title: 'Data Table',
  summary: 'A sortable, filterable, paginated table for structured row data.',
  useWhen: 'interactive tabular data with sorting, filtering, pagination, or row selection',
  avoidWhen: 'static semantic tables without built-in data behavior; use Table',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: '<shadcn-data-table page-size="5" selectable filter-placeholder="Filter emails..."></shadcn-data-table>',
  accessibility: 'Column headers must describe the data. Loading and empty states should be understandable from surrounding text or the configured empty message.',
  rules: {
    do: `Assign typed \`columns\` and \`data\` arrays through JavaScript properties. Listen for the documented \`data-table-*\` events instead of reimplementing sort or pagination externally unless necessary.`,
    dont: 'Do not serialize complex column definitions into HTML attributes.',
  },
  guide: `## Configure columns and row data

Assign typed \`columns\` and \`data\` arrays as JavaScript properties. Use attributes such as \`page-size\`, \`selectable\`, \`filter-placeholder\`, \`loading\`, and \`empty-message\` for declarative configuration.

### Plain HTML or JavaScript

\`\`\`html
<shadcn-data-table page-size="5" selectable filter-placeholder="Filter emails..."></shadcn-data-table>

<script type="module">
  import '@billy_mcdowell/shadcn-web-components/data-table';

  const table = document.querySelector('shadcn-data-table');
  table.columns = [
    { accessorKey: 'status', header: 'Status', sortable: true },
    { accessorKey: 'email', header: 'Email', sortable: true, filterable: true },
    { accessorKey: 'amount', header: 'Amount', sortable: true, align: 'right', cell: (value) => \`$\${Number(value).toFixed(2)}\` },
  ];
  table.data = [
    { id: '1', status: 'success', email: 'ada@example.com', amount: 316 },
    { id: '2', status: 'processing', email: 'grace@example.com', amount: 837 },
  ];

  table.addEventListener('data-table-sort-change', (event) => {
    console.log(event.detail);
  });
</script>
\`\`\`

### Events to observe

- \`data-table-sort-change\` — active sort key and direction
- \`data-table-filter-change\` — current filter query
- \`data-table-page-change\` — page, page size, and page count
- \`data-table-selection-change\` — selected row ids and rows
- \`data-table-column-visibility-change\` — column visibility toggles`,
};
