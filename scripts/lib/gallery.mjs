/** Assembles examples/example.html from the template and each component's demo.html. */

/** The headings of the gallery, in order. */
export const galleryGroups = [
  'Content and feedback',
  'Actions and forms',
  'Layout and data',
  'Navigation',
  'Menus and overlays',
  'AI elements',
];

/**
 * A demo.html is one `<section class="demo">`, optionally followed by a `<style>`
 * and by a `<script>` that runs after the library has loaded, with `library` in scope.
 */
function parseDemo(source, path) {
  const take = (tag) => {
    const match = source.match(new RegExp(`^<${tag}>\\n([\\s\\S]*?)\\n</${tag}>$`, 'm'));
    return match ? match[1] : '';
  };
  const section = source.match(/^<section class="demo[\s\S]*?^<\/section>$/m)?.[0];
  if (!section) throw new Error(`${path} needs a <section class="demo"> starting and ending on its own lines.`);
  return { section, style: take('style'), script: take('script') };
}

const indent = (text, spaces) => text.replace(/^(?=.)/gm, ' '.repeat(spaces));

/** Runtime packages, pinned to the versions this checkout builds with. */
function importMap(pkg) {
  const imports = {};
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies })) {
    const version = (pkg.devDependencies?.[name] ?? pkg.dependencies?.[name] ?? pkg.peerDependencies[name]).replace(
      /^[^\d]*/,
      '',
    );
    imports[name] = `https://esm.sh/${name}@${version}`;
    imports[`${name}/`] = `https://esm.sh/${name}@${version}/`;
  }
  return JSON.stringify({ imports }, null, 2);
}

export function renderGallery(template, entries, pkg) {
  const demos = entries.map(({ component, meta, demo }) => {
    const { section, ...rest } = parseDemo(demo, `${component.path}/demo.html`);
    const element = `${component.tagPrefix}${component.name}`;
    return { group: meta.gallery, section: section.replace('<section', `<section data-element="${element}"`), ...rest };
  });

  const sections = galleryGroups
    .map((group) => {
      const inGroup = demos.filter((demo) => demo.group === group);
      if (!inGroup.length) return '';
      // Not indented: some demos hold text whose spaces show, such as a log.
      const body = inGroup.map((demo) => demo.section).join('\n');
      return `    <h2>${group}</h2>\n    <div class="grid">\n${body}\n    </div>`;
    })
    .filter(Boolean)
    .join('\n\n');

  const styles = demos.flatMap((demo) => (demo.style ? [indent(demo.style, 2)] : [])).join('\n');
  // Each script gets its own block, so that two demos can use the same names.
  const scripts = demos
    .flatMap((demo) => (demo.script ? [indent(`{\n${demo.script}\n}`, 6)] : []))
    .join('\n\n');

  const fill = (html, marker, content) => {
    if (!html.includes(marker)) throw new Error(`The gallery template has no ${marker}`);
    return html.replace(marker, () => content);
  };
  let html = fill(template, '/* gallery:importmap */', indent(importMap(pkg), 4));
  html = fill(html, '    /* gallery:styles */', styles);
  html = fill(html, '<!-- gallery:sections -->', sections);
  return fill(html, '/* gallery:scripts */', scripts);
}
