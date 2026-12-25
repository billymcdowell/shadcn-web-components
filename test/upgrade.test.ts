import { beforeAll, describe, expect, test } from 'vitest';

// Globs, so that a new component is covered without editing this file.
const demos = import.meta.glob<string>(['../src/components/*/demo.html', '../src/ai/*/demo.html'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

const entries = Object.keys(demos).map((path) => path.replace('demo.html', 'index.ts'));

/** The demo without what differs from one load to the next: scripts, pictures from elsewhere and what plays by itself. */
const still = (demo: string) =>
  demo
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, '')
    .replace(/ src="https?:[^"]*"/g, '')
    .replace(/ autoplay(?=[\s>])/g, '');

const nameOf = (path: string) => path.split('/').slice(-2)[0];
const names = Object.keys(demos).map(nameOf);
const markup = Object.entries(demos)
  .map(([path, demo]) => `<section data-demo="${nameOf(path)}">${still(demo)}</section>`)
  .join('');

/**
 * The page as indented text, with its shadow roots. Numbers in ids depend on the
 * order of upgrades, and a skeleton in the sidebar has a random width.
 */
function outline(node: Element | ShadowRoot, depth = 0): string[] {
  const indent = '  '.repeat(depth);
  const lines: string[] = [];
  if ('localName' in node) {
    const attributes = [...node.attributes]
      .map(({ name, value }) => `${name}="${value.replace(/-\d+\b|\b\d+%/g, '-n')}"`)
      .sort();
    lines.push(`${indent}<${[node.localName, ...attributes].join(' ')}>`);
    if (node.shadowRoot) lines.push(...outline(node.shadowRoot, depth + 1));
  }
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && child.textContent!.trim()) lines.push(`${indent}  ${child.textContent!.trim()}`);
    else if (child.nodeType === Node.ELEMENT_NODE) lines.push(...outline(child as Element, depth + 1));
  }
  return lines;
}

/** A page of its own, where no element is registered yet. */
class Page {
  readonly errors: string[] = [];
  private readonly frame = document.createElement('iframe');

  constructor() {
    // All in view, one over the other: WebKit slows the animation frames of a frame that is not.
    this.frame.style.cssText = 'position: fixed; inset: 0; width: 800px; height: 600px';
    document.body.append(this.frame);
    const view = this.frame.contentWindow!;
    view.addEventListener('error', (event) => this.errors.push(event.message));
    view.addEventListener('unhandledrejection', (event) => this.errors.push(String(event.reason)));
  }

  private get document(): Document {
    return this.frame.contentDocument!;
  }

  /** Adds every demo. */
  write(): void {
    this.document.body.innerHTML = markup;
  }

  /** Runs the modules in this order, as script tags on a page do. */
  async load(paths: string[]): Promise<void> {
    await Promise.all(
      paths.map((path) => {
        const script = this.document.createElement('script');
        script.type = 'module';
        script.async = false;
        script.src = new URL(path, import.meta.url).href;
        const loaded = new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = () => reject(new Error(`${path} did not load`));
        });
        this.document.head.append(script);
        return loaded;
      }),
    );
  }

  outline(name: string): string {
    return outline(this.document.querySelector(`[data-demo="${name}"]`)!).join('\n');
  }

  /** Waits until nothing on the page has changed for a while. */
  async settle(): Promise<void> {
    let last: string;
    let now = outline(this.document.body).join('\n');
    do {
      last = now;
      await new Promise((resolve) => setTimeout(resolve, 300));
      now = outline(this.document.body).join('\n');
    } while (now !== last);
  }
}

describe('markup that is on the page before the script', () => {
  let after: Page;
  let before: Page;
  let reversed: Page;

  beforeAll(async () => {
    after = new Page();
    await after.load(entries);
    after.write();

    before = new Page();
    before.write();
    await before.load(entries);

    reversed = new Page();
    reversed.write();
    await reversed.load([...entries].reverse());

    await Promise.all([after.settle(), before.settle(), reversed.settle()]);
  }, 120_000);

  test('no element throws', () => {
    expect(after.errors).toEqual([]);
    expect(before.errors).toEqual([]);
    expect(reversed.errors).toEqual([]);
  });

  test.each(names)('%s becomes the same as markup added after it, whatever loads first', (name) => {
    const expected = after.outline(name);
    expect(expected).toContain('part=');
    expect(before.outline(name)).toBe(expected);
    expect(reversed.outline(name)).toBe(expected);
  });
});
