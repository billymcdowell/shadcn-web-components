export default {
  title: 'Table',
  summary: 'A set of components for semantic tabular data.',
  useWhen: 'data whose row and column relationships are essential',
  avoidWhen: 'layout, cards, or a simple unstructured list',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-table>
  <shadcn-table-caption>Recent invoices</shadcn-table-caption>
  <shadcn-table-header><shadcn-table-row><shadcn-table-head>Invoice</shadcn-table-head><shadcn-table-head>Total</shadcn-table-head></shadcn-table-row></shadcn-table-header>
  <shadcn-table-body><shadcn-table-row><shadcn-table-cell>INV-001</shadcn-table-cell><shadcn-table-cell>$250</shadcn-table-cell></shadcn-table-row></shadcn-table-body>
</shadcn-table>`,
  accessibility: 'Use header cells for column or row labels and provide a caption when the table purpose is not already clear from nearby text.',
};
