export default {
  title: 'Chart',
  summary: 'Bar, line, area, pie, radar and radial charts, drawn by Chart.js in the look of the page.',
  useWhen: 'showing trends, comparisons or shares across several values',
  avoidWhen: 'showing one value or how far along something is; use text or Progress',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: '<shadcn-chart type="bar" aria-label="Monthly visitors"></shadcn-chart>',
  accessibility: `The chart is an image named by \`aria-label\` or \`aria-labelledby\`. Its description lists the series and the number of values; say what it shows with \`description\`. Its data is a table beside it, out of sight until \`show-data\` is set.

One Tab stop reads the values: the arrow keys step through them with the tooltip, Home and End jump to the ends and Escape closes the tooltip. Each step is announced.

Do not tell series apart by colour alone: name them in the config, so the legend, tooltip and table do.

Translate \`summary-label\`, \`points-label\`, \`category-label\`, \`series-label\` and \`empty-message\` with the page.`,
  rules: {
    do: `Set \`data\`, \`options\` and \`config\` as properties. Name every chart.`,
    dont: `Do not set colours in \`options\` or \`data\` that only suit one theme; use the theme variables.`,
  },
  dependencies: `Install \`chart.js\` as well: \`npm install chart.js\`. \`dist/cdn.js\` loads it by itself. It is loaded when a chart has data. Without it the chart shows its data as a table and says so in the console.`,
  guide: `## Data and config

\`data\` is Chart.js data. \`config\` says how each series is named and coloured, keyed by the dataset's \`key\`, or else its \`label\`.

\`\`\`js
chart.config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', theme: { light: '#2563eb', dark: '#60a5fa' } },
};
chart.data = {
  labels: ['January', 'February', 'March'],
  datasets: [
    { key: 'desktop', data: [186, 305, 237] },
    { key: 'mobile', data: [80, 200, 120] },
  ],
};
\`\`\`

Rows work too, like the \`chartData\` of a chart in shadcn/ui. The config names the columns to draw, and the first other column has the categories:

\`\`\`js
chart.data = [
  { month: 'January', desktop: 186, mobile: 80 },
  { month: 'February', desktop: 305, mobile: 200 },
];
\`\`\`

In a pie, doughnut, radial or polar area chart the config is keyed by the labels of the slices. A series with no colour takes the next of \`--chart-1\` to \`--chart-5\`. A colour in \`data\` wins over the config, and may be a variable: each config key with a colour defines \`--color-<key>\`. An \`icon\`, a Lit template or a function that returns one or a node, replaces the colour square.

The chart reads the data when the property is set. After changing it in place, call \`chart.requestUpdate()\`.

## Kinds

\`type\` is a Chart.js type, or \`area\` or \`radial\`. A radial chart draws a ring for each value of the first dataset. Stack bars or areas with Chart.js options:

\`\`\`js
chart.options = { scales: { y: { stacked: true } } };
\`\`\`

\`options\` are laid over the chart's own, object by object. \`grid\` is \`solid\`, \`dashed\` or \`none\`.

## Tooltip and legend

A chart has both. Add \`shadcn-chart-tooltip\` or \`shadcn-chart-legend\` inside it to set how they are shown.

\`\`\`html
<shadcn-chart type="line" aria-label="Visitors">
  <shadcn-chart-tooltip indicator="line" hide-label></shadcn-chart-tooltip>
  <shadcn-chart-legend vertical-align="top"></shadcn-chart-legend>
</shadcn-chart>
\`\`\`

\`indicator\` is \`dot\`, \`line\` or \`dashed\`. The tooltip's \`formatter(value, name, item)\` and \`labelFormatter(label, items)\` return text, a Lit template or a node. \`hidden\` on either turns it off, as \`options.plugins.tooltip.enabled\` and \`options.plugins.legend.display\` do.

## Size

The chart is as wide as its box and 16 by 9, or square and at most 250px high for round kinds. Set \`--chart-height\` for a fixed height, or \`--chart-aspect-ratio\`: a \`height\` on the element leaves the chart as tall as it was.`,
};
