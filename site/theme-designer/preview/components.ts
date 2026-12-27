import { html, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { ref } from 'lit/directives/ref.js';
import * as library from '../../../src/index.js';
import { galleryGroups } from '../../../scripts/lib/gallery.mjs';
import { baseStyles, styleTag } from './styles.js';

interface Meta {
  title: string;
  summary: string;
  gallery: string;
}

interface Demo {
  name: string;
  title: string;
  group: string;
  wide: boolean;
  section: string;
  style: string;
  script: string;
  /** What the find box searches. */
  text: string;
}

const sources = import.meta.glob<string>('../../../src/{components,ai}/*/demo.html', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const metas = import.meta.glob<Meta>('../../../src/{components,ai}/*/meta.mjs', { import: 'default', eager: true });

/** The same three parts the generated gallery takes from a demo.html. */
function parseDemo(source: string): Pick<Demo, 'section' | 'style' | 'script'> {
  const take = (tag: string) => source.match(new RegExp(`^<${tag}>\\n([\\s\\S]*?)\\n</${tag}>$`, 'm'))?.[1] ?? '';
  return {
    section: source.match(/^<section class="demo[\s\S]*?^<\/section>$/m)?.[0] ?? '',
    style: take('style'),
    script: take('script'),
  };
}

const demos: Demo[] = Object.entries(sources)
  .map(([path, source]) => {
    const name = path.split('/').at(-2) ?? path;
    const meta = metas[path.replace('demo.html', 'meta.mjs')];
    const parts = parseDemo(source);
    return {
      name,
      title: meta?.title ?? name,
      group: meta?.gallery ?? '',
      wide: /^<section class="demo[^"]*\bwide\b/.test(parts.section),
      text: `${meta?.title ?? ''} ${name} ${meta?.summary ?? ''}`.toLowerCase(),
      ...parts,
    };
  })
  .filter((demo) => demo.section);

const groups = galleryGroups
  .map((title) => ({ title, demos: demos.filter((demo) => demo.group === title) }))
  .filter((group) => group.demos.length);

const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (
  ...args: string[]
) => (library: unknown) => Promise<void>;

/** The demo's section, then its script, which like the gallery's runs once the markup is there. */
function mount(slot: HTMLElement, demo: Demo): void {
  slot.innerHTML = demo.section;
  slot.dataset.mounted = '';
  if (!demo.script) return;
  new AsyncFunction('library', demo.script)(library).catch((error: unknown) => console.error(`The ${demo.name} demo`, error));
}

// Demo styles are written for a whole page; nesting keeps them inside this tab.
const demoStyles = demos.map((demo) => demo.style).join('\n');

const componentStyles = `
.pv-find {
  position: sticky; inset-block-start: 0; z-index: 2; display: flex; align-items: center; gap: var(--spacing-3);
  margin-block-end: var(--spacing-4); padding-block: var(--spacing-3); background: var(--background);
}
.pv-find shadcn-input { flex: 1; max-width: 24rem; }
.pv-find-count { color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
.pv-group-title { margin: var(--spacing-8) 0 var(--spacing-4); padding-block-end: var(--spacing-2); border-block-end: 1px solid var(--border); font-family: var(--font-heading, var(--font-sans)); font-size: var(--font-size-xl); font-weight: var(--font-semibold); }
.pv-group:first-of-type .pv-group-title { margin-block-start: 0; }
.pv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); gap: var(--spacing-4); }
.pv-slot { min-width: 0; content-visibility: auto; contain-intrinsic-size: auto 16rem; }
.pv-slot:not([data-mounted]) { min-height: 10rem; border-radius: var(--radius-lg); background: var(--muted); opacity: 0.5; }
.pv-slot.pv-wide { grid-column: 1 / -1; }
.pv-slot[hidden], .pv-group[hidden] { display: none; }
.pv-components .demo { min-width: 0; height: 100%; padding: var(--spacing-5); border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--card); color: var(--card-foreground); }
.pv-components .demo h3 { margin: 0 0 var(--spacing-4); font-size: var(--font-size-base); font-weight: var(--font-semibold); }
.pv-components .demo p { margin: var(--spacing-2) 0; }
.pv-components .demo a { color: inherit; }
.pv-components .muted { color: var(--muted-foreground); }
.pv-components .stack { display: flex; flex-direction: column; gap: var(--spacing-3); }
.pv-components .row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--spacing-3); }
.pv-components .menu-panel { display: grid; gap: var(--spacing-2); min-width: 14rem; padding: var(--spacing-2); }
.pv-components .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); gap: var(--spacing-4); }
.pv-components .wide { grid-column: 1 / -1; }
.pv-components-empty { margin-block: var(--spacing-8); }
.pv-components-empty[hidden] { display: none; }
.pv-components {
${demoStyles.replace(/^/gm, '  ')}
}
`;

function setUp(element?: Element): void {
  observer?.disconnect();
  observer = undefined;
  if (!element) return;
  const byName = new Map(demos.map((demo) => [demo.name, demo]));
  const watching = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const slot = entry.target as HTMLElement;
      watching.unobserve(slot);
      const demo = byName.get(slot.dataset.name ?? '');
      if (demo) mount(slot, demo);
    }
  });
  observer = watching;
  // The slots are added after this element, in the same render.
  queueMicrotask(() => element.querySelectorAll('.pv-slot').forEach((slot) => watching.observe(slot)));
}

let observer: IntersectionObserver | undefined;

function find(event: Event): void {
  const input = event.target as HTMLInputElement;
  const root = input.closest('.pv-components')!;
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
  const byName = new Map(demos.map((demo) => [demo.name, demo]));
  let shown = 0;
  root.querySelectorAll<HTMLElement>('.pv-slot').forEach((slot) => {
    const text = byName.get(slot.dataset.name ?? '')?.text ?? '';
    const match = words.every((word) => text.includes(word));
    slot.hidden = !match;
    if (match) shown += 1;
  });
  root.querySelectorAll<HTMLElement>('.pv-group').forEach((group) => {
    group.hidden = !group.querySelector('.pv-slot:not([hidden])');
  });
  root.querySelector<HTMLElement>('.pv-components-empty')!.hidden = shown > 0;
  root.querySelector('.pv-find-count')!.textContent = shown === demos.length ? `${shown} components` : `${shown} of ${demos.length}`;
}

export function renderComponents(): TemplateResult {
  return html`${styleTag(baseStyles + componentStyles)}
    <div class="pv pv-components" ${ref(setUp)}>
      <div class="pv-page">
      <div class="pv-find">
        <shadcn-input type="search" aria-label="Find a component" placeholder="Find a component" @input=${find}></shadcn-input>
        <span class="pv-find-count" role="status">${demos.length} components</span>
      </div>
      ${groups.map(
        (group) => html`<section class="pv-group" aria-labelledby=${`pv-group-${group.title.replaceAll(' ', '-')}`}>
          <h2 class="pv-group-title" id=${`pv-group-${group.title.replaceAll(' ', '-')}`}>${group.title}</h2>
          <div class="pv-grid">
            ${repeat(
              group.demos,
              (demo) => demo.name,
              (demo) => html`<div class="pv-slot ${demo.wide ? 'pv-wide' : ''}" data-name=${demo.name}></div>`,
            )}
          </div>
        </section>`,
      )}
      <shadcn-empty class="pv-components-empty" hidden heading="No component matches" description="Try another word."></shadcn-empty>
      </div>
    </div>`;
}
