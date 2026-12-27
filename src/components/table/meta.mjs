export default {
  title: 'Table',
  summary: 'A set of elements for tabular data.',
  useWhen: 'data whose row and column relationships are essential',
  avoidWhen: 'laying out a page, cards, or a simple unstructured list',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<shadcn-table>
  <shadcn-table-caption>Recent invoices</shadcn-table-caption>
  <shadcn-table-header><shadcn-table-row><shadcn-table-head>Invoice</shadcn-table-head><shadcn-table-head>Total</shadcn-table-head></shadcn-table-row></shadcn-table-header>
  <shadcn-table-body><shadcn-table-row><shadcn-table-cell>INV-001</shadcn-table-cell><shadcn-table-cell>$250</shadcn-table-cell></shadcn-table-row></shadcn-table-body>
</shadcn-table>`,
  guide: `## Markup

Use these elements, not a native \`<table>\`: the HTML parser does not allow custom elements inside one. A \`colspan\` of up to 12 works on \`shadcn-table-cell\` and \`shadcn-table-head\`; a table that has one shares spare width equally between its columns. \`rowspan\` is not supported.

## Rows, alignment and width

Set \`selected\` on a row, or \`data-state="selected"\`. Align a column with \`style="text-align: end"\` on its heading and cells. Cells do not wrap, so a wide table scrolls sideways; set \`white-space: normal\` on a cell to let it wrap.`,
  accessibility:
    'Give a table a `shadcn-table-caption` or an `aria-label`, use `shadcn-table-head` for column headings and `scope="row"` for row headings. A table that scrolls takes focus and is a region; `scroll-label` names it when it has no caption or label.',
};
