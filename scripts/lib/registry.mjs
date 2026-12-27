/**
 * The library as a registry for shadcn's command line and MCP server, which the site serves at `/r`.
 * An item installs the package and says how to write the element. It copies no source.
 */
const packageName = '@billy_mcdowell/shadcn-web-components';
const site = 'https://billymcdowell.github.io/shadcn-web-components';

/** Packages that a component loads only when it needs them. */
const optional = { chart: ['chart.js'], 'code-block': ['shiki'] };

export function renderRegistry(components) {
  const items = components.filter(({ meta }) => !meta.summary.startsWith('Deprecated')).map(({ component, meta, imports }) => {
    const own = `${component.tagPrefix}${component.name}`;
    const tag = component.tags.includes(own) ? own : component.tags[0];
    const load = [...imports, 'styles/tokens.css'].map((path) => `import '${packageName}/${path}';`).join('\n');
    return {
      name: component.subpath.replace('/', '-'),
      type: 'registry:item',
      title: meta.title,
      description: `<${tag}>: ${meta.summary}`,
      dependencies: [packageName, ...(optional[component.name] ?? [])],
      docs: `${load}\n\n${meta.example}\n\nAttributes, events and slots: npx ${packageName} docs ${component.subpath}`,
      categories: [meta.category],
    };
  });
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  return {
    'registry/registry.json': json({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'shadcn-wc', homepage: `${site}/`, items }),
    ...Object.fromEntries(items.map((item) => [`registry/${item.name}.json`, json({ $schema: 'https://ui.shadcn.com/schema/registry-item.json', ...item })])),
  };
}
