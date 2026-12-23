export default {
  title: 'Chart',
  summary: 'A responsive Chart.js visualization using the shadcn chart palette.',
  useWhen: 'quantitative trends, comparisons, or distributions that benefit from a canvas chart',
  avoidWhen: 'a single scalar value or known completion percentage; use Progress or typography',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: '<shadcn-chart type="bar" aria-label="Monthly visitors"></shadcn-chart>',
  accessibility: `Set \`aria-label\` (the \`label\` property) to describe the visualization. Do not rely on color alone to distinguish series.`,
  rules: {
    do: `Assign Chart.js \`data\` and \`options\` through JavaScript properties, not HTML attributes.`,
    dont: 'Do not mutate chart configuration by reaching into the canvas shadow root.',
  },
  dependencies: `Chart requires \`chart.js\`. With npm, run \`npm install chart.js\` in addition to the main package. On a CDN, add \`chart.js\` and \`chart.js/\` to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
  guide: `## Configure Chart.js data and options

\`data\` and \`options\` are JavaScript objects and must be assigned as element properties. The \`type\` attribute selects the Chart.js chart type.

### Plain HTML or JavaScript

\`\`\`html
<shadcn-chart type="bar" aria-label="Monthly visitors by device"></shadcn-chart>

<script type="module">
  import '@billy_mcdowell/shadcn-web-components/chart';

  const chart = document.querySelector('shadcn-chart');
  chart.data = {
    labels: ['January', 'February', 'March'],
    datasets: [
      { label: 'Desktop', data: [186, 305, 237] },
      { label: 'Mobile', data: [80, 200, 120] },
    ],
  };
  chart.options = {
    plugins: { legend: { position: 'bottom' } },
    scales: { y: { beginAtZero: true } },
  };
</script>
\`\`\`

### Lit

\`\`\`ts
import { html } from 'lit';
import '@billy_mcdowell/shadcn-web-components/chart';

const view = (data, options) => html\`
  <shadcn-chart
    type="bar"
    aria-label="Monthly visitors by device"
    .data=\${data}
    .options=\${options}
  ></shadcn-chart>
\`;
\`\`\``,
};
