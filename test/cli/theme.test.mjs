import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, mkdirSync, utimesSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout } from 'node:timers';
import { afterEach, describe, it } from 'node:test';
import * as realEngine from '../../cli/lib/theme/index.mjs';
import { isOlderThanThemes } from '../../cli/lib/theme-files.mjs';
import { fontWeights } from '../../cli/lib/theme-install.mjs';
import { run } from '../../cli/theme.mjs';

const ansi = new RegExp(`${String.fromCharCode(27)}\\[`);
const tokensImport = '@billy_mcdowell/shadcn-web-components/styles/tokens.css';
const lib = { '@billy_mcdowell/shadcn-web-components': '^0.3.0' };

// A stand-in for engine parts that may not exist yet, so these tests are about the command.
const engine = {
  ...realEngine,
  themeCss: realEngine.themeCss ?? ((design, { imports = [] } = {}) => `${imports.join('\n')}\n\n:root {\n  --radius: ${design.radius}rem;\n}\n\n.dark {\n  --primary: white;\n}\n`),
};
const codeA = realEngine.encodeDesign(realEngine.normalizeDesign({ brand: { light: '#0057ff' }, font: 'inter', radius: 0.9 }));
const codeB = realEngine.encodeDesign(realEngine.normalizeDesign({ font: 'geist', mono: 'jetbrains-mono', radius: 0.3 }));
const codeNoFont = realEngine.encodeDesign(realEngine.normalizeDesign({ radius: 0.5 }));

const folders = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function project(files, name = '') {
  const base = realpathOf(mkdtempSync(path.join(tmpdir(), 'wc-theme-')));
  folders.push(base);
  const dir = path.join(base, name);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), typeof content === 'object' ? `${JSON.stringify(content, null, 2)}\n` : content);
  }
  return dir;
}

const realpathOf = (dir) => readdirSync(path.dirname(dir)) && dir;

const read = (dir, file) => readFileSync(path.join(dir, file), 'utf8');

/** A hash of every file and folder name and content under a folder. */
function snapshot(dir) {
  const hash = createHash('sha256');
  const visit = (current) => {
    for (const name of readdirSync(current).sort()) {
      const full = path.join(current, name);
      hash.update(path.relative(dir, full));
      if (statSync(full).isDirectory()) visit(full);
      else hash.update(readFileSync(full));
    }
  };
  visit(dir);
  return hash.digest('hex');
}

function fakeManager(script) {
  const bin = mkdtempSync(path.join(tmpdir(), 'wc-bin-'));
  folders.push(bin);
  for (const name of ['npm', 'pnpm', 'yarn', 'bun']) {
    writeFileSync(path.join(bin, name), `#!/bin/sh\n${script}\n`);
    chmodSync(path.join(bin, name), 0o755);
  }
  return bin;
}

async function theme(dir, args, extra = {}) {
  let out = '';
  let err = '';
  const bin = extra.bin ?? fakeManager('echo "$0 $@" >> "$WC_LOG"');
  const log = path.join(bin, 'log.txt');
  const code = await run(args, {
    cwd: dir,
    engine,
    env: { PATH: `${bin}:${process.env.PATH}`, WC_LOG: log, HOME: process.env.HOME },
    isTTY: false,
    write: (text) => (out += text),
    writeError: (text) => (err += text),
    version: async () => '0.3.0',
    fontWeights: async () => [],
    ...extra,
  });
  const installs = (() => {
    try {
      return readFileSync(log, 'utf8').trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  })();
  return { code, out, err, installs };
}

const vite = (extra = {}) => ({
  'package.json': { name: 'app', dependencies: lib, devDependencies: { vite: '^7' } },
  'package-lock.json': '{}',
  'index.html': '<!doctype html>\n<html>\n<head>\n  <title>x</title>\n</head>\n<body>\n  <script type="module" src="/src/main.ts"></script>\n</body>\n</html>\n',
  'src/main.ts': "import './style.css';\nconsole.log(1);\n",
  'src/style.css': 'body { margin: 0; }\n',
  ...extra,
});

describe('where the import goes', () => {
  const cases = {
    'vite: after the stylesheet imports of the entry': {
      files: vite(),
      theme: 'src/shadcn-theme.css',
      edited: 'src/style.css',
      expect: (text) => assert.match(text, /^@import ".\/shadcn-theme.css";\nbody/),
    },
    'tailwind: after @import "tailwindcss"': {
      files: vite({ 'src/style.css': '@import "tailwindcss";\n\n@theme {\n  --x: 1;\n}\n' }),
      theme: 'src/shadcn-theme.css',
      edited: 'src/style.css',
      expect: (text) => assert.match(text, /^@import "tailwindcss";\n@import ".\/shadcn-theme.css";\n\n@theme/),
    },
    'charset and layer statements stay first': {
      files: vite({ 'src/style.css': '@charset "utf-8";\n@layer base, ui;\n@import url("a.css");\n.a {}\n' }),
      theme: 'src/shadcn-theme.css',
      edited: 'src/style.css',
      expect: (text) => assert.match(text, /^@charset "utf-8";\n@layer base, ui;\n@import url\("a.css"\);\n@import "\.\/shadcn-theme.css";\n\.a/),
    },
    'angular with scss': {
      files: {
        'package.json': { dependencies: { '@angular/core': '^21', ...lib } },
        'angular.json': { projects: { app: { architect: { build: { options: { styles: ['src/styles.scss'] } } } } } },
        'src/styles.scss': "@use 'sass:math';\n$a: 1;\n",
      },
      theme: 'src/shadcn-theme.css',
      edited: 'src/styles.scss',
      expect: (text) => assert.match(text, /^@use 'sass:math';\n@import ".\/shadcn-theme.css";\n\$a/),
    },
    'next app router': {
      files: {
        'package.json': { dependencies: { next: '16', ...lib } },
        'app/layout.tsx': "import './globals.css';\nexport default function L() { return null; }\n",
        'app/globals.css': ':root {}\n',
      },
      theme: 'app/shadcn-theme.css',
      edited: 'app/globals.css',
      expect: (text) => assert.match(text, /^@import ".\/shadcn-theme.css";/),
    },
    'next pages router': {
      files: {
        'package.json': { dependencies: { next: '16', ...lib } },
        'pages/index.tsx': 'export default () => null;\n',
        'pages/_app.tsx': "import '../styles/globals.css';\nexport default () => null;\n",
        'styles/globals.css': 'html {}\n',
      },
      theme: 'styles/shadcn-theme.css',
      edited: 'styles/globals.css',
      expect: (text) => assert.match(text, /^@import ".\/shadcn-theme.css";/),
    },
    'react router': {
      files: {
        'package.json': { dependencies: { '@react-router/dev': '7', ...lib } },
        'react-router.config.ts': 'export default {};\n',
        'app/root.tsx': "import './app.css';\n",
        'app/app.css': '@import "tailwindcss";\n',
      },
      theme: 'app/shadcn-theme.css',
      edited: 'app/app.css',
      expect: (text) => assert.match(text, /@import "tailwindcss";\n@import ".\/shadcn-theme.css";/),
    },
    laravel: {
      files: {
        'package.json': { devDependencies: { 'laravel-vite-plugin': '^2', vite: '^7' }, dependencies: lib },
        'vite.config.js': "export default { plugins: [laravel({ input: ['resources/css/app.css', 'resources/js/app.js'] })] };\n",
        'resources/css/app.css': '@import "tailwindcss";\n',
        'resources/js/app.js': 'import "./bootstrap";\n',
      },
      theme: 'resources/css/shadcn-theme.css',
      edited: 'resources/css/app.css',
      expect: (text) => assert.match(text, /@import "tailwindcss";\n@import ".\/shadcn-theme.css";/),
    },
    'sveltekit without a stylesheet: in the layout script': {
      files: {
        'package.json': { dependencies: lib, devDependencies: { '@sveltejs/kit': '2' } },
        'src/routes/+layout.svelte': "<script lang=\"ts\">\n  import favicon from '$lib/favicon.svg';\n  let { children } = $props();\n</script>\n\n{@render children()}\n",
      },
      theme: 'src/shadcn-theme.css',
      edited: 'src/routes/+layout.svelte',
      expect: (text) => assert.match(text, /import favicon from '\$lib\/favicon.svg';\n {2}import '..\/shadcn-theme.css';/),
    },
    'astro without a stylesheet: new frontmatter': {
      files: {
        'package.json': { dependencies: { astro: '6', ...lib } },
        'src/pages/index.astro': '<html><body>Hi</body></html>\n',
      },
      theme: 'src/styles/shadcn-theme.css',
      edited: 'src/pages/index.astro',
      expect: (text) => assert.match(text, /^---\nimport '..\/styles\/shadcn-theme.css';\n---\n<html>/),
    },
    'nuxt without a stylesheet: the css option': {
      files: {
        'package.json': { dependencies: { nuxt: '4', ...lib } },
        'nuxt.config.ts': "export default defineNuxtConfig({\n  compatibilityDate: '2025-07-15',\n})\n",
        'app/app.vue': '<template><div /></template>\n',
      },
      theme: 'app/assets/css/shadcn-theme.css',
      edited: 'nuxt.config.ts',
      expect: (text) => assert.match(text, /defineNuxtConfig\(\{\n {2}css: \['~\/assets\/css\/shadcn-theme.css'\],/),
    },
    'nuxt with assets/css/main.css': {
      files: {
        'package.json': { dependencies: { nuxt: '4', ...lib } },
        'nuxt.config.ts': "export default defineNuxtConfig({ css: ['~/assets/css/main.css'] })\n",
        'assets/css/main.css': '@import "tailwindcss";\n',
      },
      theme: 'assets/css/shadcn-theme.css',
      edited: 'assets/css/main.css',
      expect: (text) => assert.match(text, /@import "tailwindcss";\n@import ".\/shadcn-theme.css";/),
    },
  };
  for (const [name, spec] of Object.entries(cases)) {
    it(name, async () => {
      const dir = project(spec.files);
      const result = await theme(dir, [codeA, '--no-install']);
      assert.equal(result.code, 0, result.err + result.out);
      assert.match(read(dir, spec.theme), /Code: w1/);
      spec.expect(read(dir, spec.edited));
    });
  }

  it('plain index.html: links the CDN files and puts the link in <head>', async () => {
    const dir = project({ 'index.html': '<!doctype html>\n<html>\n<head>\n  <title>x</title>\n</head>\n<body></body>\n</html>\n' });
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 0, result.err);
    assert.match(read(dir, 'index.html'), /<title>x<\/title>\n {2}<link rel="stylesheet" href="shadcn-theme.css">\n<\/head>/);
    assert.match(read(dir, 'shadcn-theme.css'), /@import 'https:\/\/cdn.jsdelivr.net\/npm\/@billy_mcdowell\/shadcn-web-components@0.3.0\/dist\/styles\/tokens.css'/);
    assert.match(read(dir, 'shadcn-theme.css'), /cdn.jsdelivr.net\/npm\/@fontsource-variable\/inter@/);
    assert.deepEqual(result.installs, []);
  });

  it('an unknown setup: writes the file and prints the line, exit 0', async () => {
    const dir = project({ 'package.json': { name: 'x', dependencies: lib }, 'src/app.js': 'console.log(1);\n' });
    const result = await theme(dir, [codeA, '--no-install']);
    assert.equal(result.code, 0);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code:/);
    assert.match(result.out, /One line is left to add/);
    assert.match(result.out, /import '\.\/shadcn-theme.css';/);
  });
});

describe('order after tokens.css', () => {
  it('in a script: straight after the tokens import, in that file', async () => {
    const dir = project(vite({ 'src/main.ts': `import '${tokensImport}';\nimport './app.css';\n`, 'src/app.css': 'a {}\n' }));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.equal(result.code, 0, result.err);
    assert.equal(read(dir, 'src/main.ts'), `import '${tokensImport}';\nimport './shadcn-theme.css';\nimport './app.css';\n`);
    assert.equal(read(dir, 'src/app.css'), 'a {}\n');
    assert.doesNotMatch(read(dir, 'src/shadcn-theme.css'), /tokens\.css/);
  });

  it('in the stylesheet: straight after the tokens import', async () => {
    const dir = project(vite({ 'src/style.css': `@import "tailwindcss";\n@import "${tokensImport}";\n@import "other.css";\n` }));
    await theme(dir, [codeA, '--no-install']);
    assert.equal(read(dir, 'src/style.css'), `@import "tailwindcss";\n@import "${tokensImport}";\n@import "./shadcn-theme.css";\n@import "other.css";\n`);
  });

  it('with nothing importing tokens.css, the theme file imports it first', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const text = read(dir, 'src/shadcn-theme.css');
    assert.ok(text.indexOf('/styles/tokens.css') > text.indexOf('@fontsource-variable/inter'));
    assert.ok(text.indexOf('/styles/tokens.css') < text.indexOf('--radius'));
  });

  it('linked from a CDN in HTML: the theme link follows it', async () => {
    const html = '<html>\n<head>\n  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@billy_mcdowell/shadcn-web-components@latest/dist/styles/tokens.css">\n</head>\n<body></body>\n</html>\n';
    const dir = project({ 'index.html': html });
    await theme(dir, [codeA]);
    assert.match(read(dir, 'index.html'), /tokens\.css">\n {2}<link rel="stylesheet" href="shadcn-theme.css">\n<\/head>/);
    assert.doesNotMatch(read(dir, 'shadcn-theme.css'), /tokens\.css/);
  });

  it('listed in angular.json: the theme is listed after it', async () => {
    const dir = project({
      'package.json': { dependencies: { '@angular/core': '21', ...lib } },
      'angular.json': '{\n  "projects": { "a": { "architect": { "build": { "options": {\n    "styles": [\n      "node_modules/@billy_mcdowell/shadcn-web-components/dist/styles/tokens.css",\n      "src/styles.css"\n    ]\n  } } } } }\n}\n',
      'src/styles.css': 'a {}\n',
    });
    await theme(dir, [codeA, '--no-install']);
    assert.match(read(dir, 'angular.json'), /tokens\.css",\n {6}"src\/shadcn-theme\.css",\n {6}"src\/styles\.css"/);
  });
});

describe('the files keep their style', () => {
  it('CRLF, a BOM and single quotes', async () => {
    const dir = project(vite({ 'src/style.css': "﻿@import 'a.css';\r\nbody {}\r\n" }));
    await theme(dir, [codeA, '--no-install']);
    assert.equal(read(dir, 'src/style.css'), "﻿@import 'a.css';\r\n@import './shadcn-theme.css';\r\nbody {}\r\n");
    assert.ok(read(dir, 'src/shadcn-theme.css').includes('\r\n'));
    assert.ok(!/[^\r]\n/.test(read(dir, 'src/shadcn-theme.css')));
  });

  it('script imports keep quotes and semicolons', async () => {
    const dir = project(vite({ 'src/main.ts': `import "${tokensImport}"\nimport x from "x"\n`, 'src/style.css': '' }));
    await theme(dir, [codeA, '--no-install']);
    assert.equal(read(dir, 'src/main.ts'), `import "${tokensImport}"\nimport "./shadcn-theme.css"\nimport x from "x"\n`);
  });
});

describe('running again', () => {
  it('with the same code changes nothing', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const before = snapshot(dir);
    const second = await theme(dir, [codeA, '--no-install']);
    assert.equal(second.code, 0);
    assert.equal(snapshot(dir), before);
  });

  it('with another code changes only the theme file, and names fonts no longer used', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const others = { 'src/style.css': read(dir, 'src/style.css'), 'package.json': read(dir, 'package.json') };
    const second = await theme(dir, [codeB, '--no-install']);
    assert.equal(second.code, 0, second.err);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code: /);
    assert.doesNotMatch(read(dir, 'src/shadcn-theme.css'), /inter/);
    for (const [file, text] of Object.entries(others)) assert.equal(read(dir, file), text);
    assert.match(second.out, /@fontsource-variable\/inter/);
  });

  it('an older formatting of an untouched file is not a hand edit', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const file = path.join(dir, 'src/shadcn-theme.css');
    const text = readFileSync(file, 'utf8');
    // Pretend an older version wrote it: another header line, its own checksum.
    const [, header, body] = /^(\/\*[^]*?\*\/\n)([^]*)$/.exec(text);
    writeFileSync(file, header.replace('Edit freely', 'Edit it') + body);
    const result = await theme(dir, [codeB, '--no-install']);
    assert.equal(result.code, 0, result.err);
  });
});

describe('what it says', () => {
  it('goes ahead without printing a plan first', async () => {
    const result = await theme(project(vite()), [codeA, '--no-install']);
    assert.doesNotMatch(result.out, /^\s+(write|edit|replace) /m);
    assert.match(result.out, /^\+ src\/shadcn-theme.css created$/m);
    assert.match(result.out, /^\+ src\/style.css imports it$/m);
  });

  it('says a hand edit once', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const file = path.join(dir, 'src/shadcn-theme.css');
    writeFileSync(file, `${readFileSync(file, 'utf8')}\n:root { --mine: 1; }\n`);
    const result = await theme(dir, [codeB, '--no-install']);
    assert.equal(result.out, '');
    assert.equal(result.err.match(/edited by hand/g).length, 1);
  });

  it('puts the theme file in an existing styles folder, not a page folder', async () => {
    const files = { 'package.json': { dependencies: { astro: '6', ...lib } }, 'src/pages/index.astro': '<html></html>\n', 'src/css/other.css': 'a {}\n' };
    const dir = project(files);
    await theme(dir, [codeA, '--no-install']);
    assert.match(read(dir, 'src/pages/index.astro'), /import '..\/css\/shadcn-theme.css';/);
  });
});

describe('a theme file edited by hand', () => {
  it('without a terminal: refuses, then --overwrite replaces it', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const file = path.join(dir, 'src/shadcn-theme.css');
    writeFileSync(file, `${readFileSync(file, 'utf8')}\n:root { --mine: 1; }\n`);
    const before = snapshot(dir);
    const refused = await theme(dir, [codeB, '--no-install']);
    assert.equal(refused.code, 1);
    assert.match(refused.err, /edited by hand/);
    assert.equal(snapshot(dir), before);
    const forced = await theme(dir, [codeB, '--no-install', '--overwrite']);
    assert.equal(forced.code, 0);
    assert.doesNotMatch(read(dir, 'src/shadcn-theme.css'), /--mine/);
  });

  it('in a terminal: asks, and "no" changes nothing', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const file = path.join(dir, 'src/shadcn-theme.css');
    writeFileSync(file, `${readFileSync(file, 'utf8')}\n:root { --mine: 1; }\n`);
    const before = snapshot(dir);
    let asked = '';
    const no = await theme(dir, [codeB, '--no-install'], { isTTY: true, ask: async (question) => ((asked = question), false) });
    assert.equal(asked, 'Continue?');
    assert.equal(no.code, 1);
    assert.equal(snapshot(dir), before);
    const yes = await theme(dir, [codeB, '--no-install'], { isTTY: true, ask: async () => true });
    assert.equal(yes.code, 0);
  });

  it('a file that is not ours is named for what it is, and --overwrite replaces it', async () => {
    const dir = project(vite({ 'src/shadcn-theme.css': ':root { --mine: 1; }\n' }));
    const before = snapshot(dir);
    const result = await theme(dir, [codeA, '--no-install', '--file', 'src/shadcn-theme.css']);
    assert.equal(result.code, 1);
    assert.equal(result.err.trim().replace(/^x /, ''), 'src/shadcn-theme.css exists and was not written by this command. Choose another path with --file, or replace it with --overwrite.');
    assert.equal(snapshot(dir), before);
    const forced = await theme(dir, [codeA, '--no-install', '--file', 'src/shadcn-theme.css', '--overwrite']);
    assert.equal(forced.code, 0);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code:/);
  });

  it('in a terminal, a clean file is replaced without asking', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    const result = await theme(dir, [codeB, '--no-install'], { isTTY: true, ask: async () => assert.fail('asked') });
    assert.equal(result.code, 0);
  });
});

describe('--dry-run, --css and --file', () => {
  it('--dry-run changes nothing and installs nothing', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const before = snapshot(dir);
    const result = await theme(dir, [codeA, '--dry-run']);
    assert.equal(result.code, 0);
    assert.equal(snapshot(dir), before);
    assert.deepEqual(result.installs, []);
    assert.match(result.out, /nothing was changed/i);
  });

  it('--css prints the CSS and nothing else, and writes nothing', async () => {
    const dir = project(vite());
    const before = snapshot(dir);
    const result = await theme(dir, [codeA, '--css']);
    assert.equal(result.code, 0);
    assert.match(result.out, /--radius/);
    assert.doesNotMatch(result.out, /Theme w1/);
    assert.equal(snapshot(dir), before);
  });

  it('--file puts the theme file where asked, and the import points at it', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install', '--file', 'src/styles/mine.css']);
    assert.match(read(dir, 'src/style.css'), /@import "\.\/styles\/mine.css";/);
  });

  it('--cwd works from another folder', async () => {
    const dir = project(vite());
    const other = project({});
    const result = await theme(other, [codeA, '--no-install', '--cwd', dir]);
    assert.equal(result.code, 0, result.err);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code:/);
  });
});

describe('paths stay inside the project', () => {
  it('refuses --file ../x', async () => {
    const dir = project(vite());
    const before = snapshot(dir);
    const result = await theme(dir, [codeA, '--no-install', '--file', '../x.css']);
    assert.equal(result.code, 1);
    assert.match(result.err, /outside the project/);
    assert.equal(snapshot(dir), before);
  });

  it('refuses an absolute path elsewhere', async () => {
    const dir = project(vite());
    const result = await theme(dir, [codeA, '--no-install', '--file', path.join(tmpdir(), 'x.css')]);
    assert.equal(result.code, 1);
  });

  it('refuses a folder that is a symlink out of the project', async () => {
    const dir = project(vite());
    const outside = project({});
    symlinkSync(outside, path.join(dir, 'link'));
    const result = await theme(dir, [codeA, '--no-install', '--file', 'link/x.css']);
    assert.equal(result.code, 1);
    assert.deepEqual(readdirSync(outside), []);
  });
});

describe('a font with one file per weight', () => {
  const barlow = { name: 'Barlow', source: 'fontsource' };
  const code = realEngine.encodeDesign(realEngine.normalizeDesign({ font: barlow, heading: barlow }));
  const declared = { ...lib, '@fontsource/barlow': '^6' };
  const packaged = (weights, prefix = 'node_modules') =>
    Object.fromEntries(['package.json', 'index.css', ...weights.map((weight) => `${weight}.css`)].map((file) => [`${prefix}/@fontsource/barlow/${file}`, '{}']));

  it('imports the weights the components use, once each', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', dependencies: declared }, ...packaged([300, 400, 500, 600, 700, 900]) }));
    const result = await theme(dir, [code], { fontWeights });
    assert.equal(result.code, 0, result.err);
    const imports = [...read(dir, 'src/shadcn-theme.css').matchAll(/@import '(@fontsource[^']+)'/g)].map((match) => match[1]);
    assert.deepEqual(imports, ['@fontsource/barlow', '@fontsource/barlow/500.css', '@fontsource/barlow/600.css', '@fontsource/barlow/700.css']);

    const again = await theme(dir, [code], { fontWeights });
    assert.match(again.out, /is up to date/);
    assert.doesNotMatch(again.out, /does not use/);
  });

  it('imports no weight the font does not have', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', dependencies: declared }, ...packaged([400, 700]) }));
    await theme(dir, [code], { fontWeights });
    const css = read(dir, 'src/shadcn-theme.css');
    assert.match(css, /barlow\/700\.css/);
    assert.doesNotMatch(css, /barlow\/[56]00\.css/);
  });

  it('looks after the install, when the files are there', async () => {
    const dir = project(vite());
    const result = await theme(dir, [code], {
      fontWeights: (name, root) => fontWeights(name, root, async () => ({ ok: false })),
      install: async () => {
        for (const file of ['package.json', 'index.css', '500.css', '600.css', '700.css']) {
          mkdirSync(path.join(dir, 'node_modules/@fontsource/barlow'), { recursive: true });
          writeFileSync(path.join(dir, 'node_modules/@fontsource/barlow', file), '{}');
        }
        return { ok: true, tail: '' };
      },
    });
    assert.equal(result.code, 0, result.err);
    assert.match(read(dir, 'src/shadcn-theme.css'), /barlow\/600\.css/);
    assert.doesNotMatch(result.err, /weights/);
  });

  it('names the package once when a later theme leaves the font', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', dependencies: declared }, ...packaged([400, 500, 600, 700]) }));
    await theme(dir, [code], { fontWeights });
    const result = await theme(dir, [codeNoFont], { fontWeights });
    assert.match(result.out, /does not use \(not removed\): @fontsource\/barlow\n/);
  });

  it('links each weight on a plain page', async () => {
    const dir = project({ 'index.html': '<!doctype html><html><head><title>x</title></head><body></body></html>' });
    await theme(dir, [code], { fontWeights: async (name, root) => (assert.equal(root, null), [500, 700]) });
    const css = read(dir, 'shadcn-theme.css');
    for (const file of ['index', '500', '700']) assert.ok(css.includes(`https://cdn.jsdelivr.net/npm/@fontsource/barlow@6/${file}.css`), file);
    assert.doesNotMatch(css, /600\.css/);
  });

  it('asks the CDN what the package has when it is not installed, and says so when it cannot', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', dependencies: declared } }));
    const asked = [];
    const answer = async (url) => (asked.push(url), { ok: true, json: async () => ({ exports: { './400.css': {}, './500.css': {}, './500-italic.css': {} } }) });
    assert.deepEqual(await fontWeights('@fontsource/barlow', dir, answer), [500]);
    assert.deepEqual(asked, ['https://cdn.jsdelivr.net/npm/@fontsource/barlow@6/package.json']);
    assert.equal(await fontWeights('@fontsource/barlow', dir, async () => Promise.reject(new Error('offline'))), null);

    const result = await theme(dir, [code], { fontWeights: async () => null });
    assert.equal(result.code, 0);
    assert.match(result.out + result.err, /only the regular weight of @fontsource\/barlow/);
  });

  it('a variable font needs no more than its one file', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install'], { fontWeights: async () => assert.fail('asked') });
    assert.match(read(dir, 'src/shadcn-theme.css'), /@import '@fontsource-variable\/inter';/);
  });
});

describe('installing', () => {
  it('installs what is missing, with the project\'s package manager, and shows the command', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } }, 'package-lock.json': '', 'pnpm-lock.yaml': '' }));
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 0, result.err);
    assert.equal(result.installs.length, 1);
    assert.match(result.installs[0], /pnpm add @billy_mcdowell\/shadcn-web-components@0.3.0 @fontsource-variable\/inter$/);
    assert.match(result.out, /\$ pnpm add @billy_mcdowell\/shadcn-web-components@0.3.0 @fontsource-variable\/inter/);
  });

  it('installs only a package that is not in package.json yet', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', dependencies: { ...lib, '@fontsource-variable/inter': '^5' } } }));
    const result = await theme(dir, [codeA]);
    assert.deepEqual(result.installs, []);
  });

  it('a system font installs nothing but the library', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const result = await theme(dir, [codeNoFont]);
    assert.match(result.installs[0], /npm install @billy_mcdowell\/shadcn-web-components@0.3.0$/);
  });

  it('installs before it writes: the install sees no theme file and no import yet', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    let seen;
    const result = await theme(dir, [codeA], {
      install: async () => {
        seen = { theme: existsSync(path.join(dir, 'src/shadcn-theme.css')), css: read(dir, 'src/style.css') };
        return { ok: true, tail: '' };
      },
    });
    assert.equal(result.code, 0, result.err);
    assert.deepEqual(seen, { theme: false, css: 'body { margin: 0; }\n' });
    assert.match(read(dir, 'src/style.css'), /shadcn-theme.css/);
    assert.ok(result.out.indexOf('installed') < result.out.indexOf('src/shadcn-theme.css created'));
  });

  it('a failing install writes nothing, shows the end of the output and the command, exits 1', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const before = snapshot(dir);
    const bin = fakeManager('echo "line one"; echo "ERR! no network" >&2; exit 1');
    const result = await theme(dir, [codeA], { bin });
    assert.equal(result.code, 1);
    assert.equal(snapshot(dir), before);
    assert.match(result.err, /Nothing was written/);
    assert.match(result.err, /no network/);
    assert.match(result.err, /npm install @billy_mcdowell\/shadcn-web-components@0.3.0 @fontsource-variable\/inter/);
    assert.match(result.err, /--no-install/);
  });

  it('a stylesheet saved during the install keeps that change and gets the import', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const result = await theme(dir, [codeA], {
      install: async () => {
        writeFileSync(path.join(dir, 'src/style.css'), 'body { margin: 0; }\n/* saved meanwhile */\n');
        return { ok: true, tail: '' };
      },
    });
    assert.equal(result.code, 0, result.err);
    assert.equal(read(dir, 'src/style.css'), '@import "./shadcn-theme.css";\nbody { margin: 0; }\n/* saved meanwhile */\n');
  });

  it('a theme file edited during the install stops the write', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    await theme(dir, [codeB, '--no-install']);
    const file = path.join(dir, 'src/shadcn-theme.css');
    const result = await theme(dir, [codeA], {
      install: async () => {
        writeFileSync(file, `${readFileSync(file, 'utf8')}\n:root { --mine: 1; }\n`);
        return { ok: true, tail: '' };
      },
    });
    assert.equal(result.code, 1);
    assert.match(result.err, /edited by hand/);
    assert.match(read(dir, 'src/shadcn-theme.css'), /--mine/);
  });

  it('--no-install writes the files and prints the command', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.deepEqual(result.installs, []);
    assert.match(result.out, /Not installed/);
  });
});

describe('what you type', () => {
  it('no code: the designer link and the usage, exit 1', async () => {
    const result = await theme(project(vite()), []);
    assert.equal(result.code, 1);
    assert.match(result.out, /shadcn-web-components\/theme\/\n/);
    assert.match(result.out, /Usage/);
  });

  it('--help: exit 0', async () => {
    assert.equal((await theme(project(vite()), ['--help'])).code, 0);
  });

  it('an unknown flag is an error and changes nothing', async () => {
    const dir = project(vite());
    const before = snapshot(dir);
    const result = await theme(dir, [codeA, '--force']);
    assert.equal(result.code, 1);
    assert.match(result.err, /Unknown option "--force"/);
    assert.equal(snapshot(dir), before);
  });

  it('a bad code says so', async () => {
    const dir = project(vite());
    const before = snapshot(dir);
    const result = await theme(dir, ['w1notacode!']);
    assert.equal(result.code, 1);
    assert.ok(result.err.length > 10);
    assert.equal(snapshot(dir), before);
  });

  it('a shadcn code works and the loss is said', async () => {
    const dir = project(vite());
    const result = await theme(dir, ['b27GcrRo', '--no-install']);
    assert.equal(result.code, 0, result.err);
    assert.match(result.out, /style:/);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code: w1/);
  });

  it('a pasted designer link works', async () => {
    const dir = project(vite());
    const result = await theme(dir, [`https://billymcdowell.github.io/shadcn-web-components/iframe.html?id=theme-designer--designer&viewMode=story&args=theme:${codeA}`, '--no-install']);
    assert.equal(result.code, 0, result.err);
    assert.match(read(dir, 'src/shadcn-theme.css'), new RegExp(`Code: ${codeA}`));
  });

  it('a pasted short link works, and so does a link with a shadcn code', async () => {
    const short = await theme(project(vite()), [`https://billymcdowell.github.io/shadcn-web-components/theme/?code=${codeA}`, '--css']);
    assert.equal(short.code, 0, short.err);
    assert.equal(realEngine.decodeDesign(`https://x.dev/theme/?code=${codeA}&a=1`).radius, 0.9);
    assert.equal(realEngine.decodeDesign('https://x.dev/theme/?code=b27GcrRo').radius, realEngine.decodeDesign('b27GcrRo').radius);
  });

  it('the link in the output is the short one', async () => {
    const result = await theme(project(vite()), [codeA, '--no-install']);
    assert.match(result.out, new RegExp(`shadcn-web-components/theme/\\?code=${codeA}`));
  });

  it('a pasted command works', async () => {
    const dir = project(vite());
    const result = await theme(dir, [`npx @billy_mcdowell/shadcn-web-components@latest theme ${codeA}`, '--no-install']);
    assert.equal(result.code, 0, result.err);
  });

  it('no project here', async () => {
    const result = await theme(project({}), [codeA]);
    assert.equal(result.code, 1);
    assert.match(result.err, /No package.json/);
  });

  it('output has no color without a terminal, nor with NO_COLOR', async () => {
    const result = await theme(project(vite()), [codeA, '--no-install']);
    assert.doesNotMatch(result.out, ansi);
    const colored = await theme(project(vite()), [codeA, '--no-install'], { isTTY: true, env: { ...process.env, NO_COLOR: '1', LANG: 'C' } });
    assert.doesNotMatch(colored.out, ansi);
    assert.doesNotMatch(colored.out, /[✓→·]/);
  });
});

describe('what the project says after our import', () => {
  const own = ':root {\n  --primary: red;\n  --radius: 1rem;\n  --mine: 1;\n}\n.dark {\n  --background: black;\n}\n.card { --primary: blue; --accent: pink; }\n';

  it('says that its own tokens win, once, and leaves the file alone', async () => {
    const dir = project(vite({ 'src/style.css': own }));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.match(result.out, /^ {2}src\/style\.css also sets --primary and 2 more tokens after the import, so those win\. Remove them to use the theme\.$/m);
    assert.equal(read(dir, 'src/style.css'), `@import "./shadcn-theme.css";\n${own}`);
  });

  it('counts one token in the singular, and stylesheets imported after ours', async () => {
    const dir = project(vite({ 'src/style.css': `@import "${tokensImport}";\n@import "./extra.css";\n`, 'src/extra.css': ':root { --ring: red; }\n' }));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.match(result.out, /src\/extra\.css also sets --ring after the import, so it wins\. Remove it to use the theme\./);
  });

  it('is silent for rules that come before the import and for other selectors', async () => {
    const dir = project(vite({ 'src/style.css': '@import "a.css";\n.card { --primary: blue; }\n' }));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.doesNotMatch(result.out, /also sets/);
  });
});

describe('the library version and the dark mode hint', () => {
  it('an old library in package.json: one line with the command, nothing upgraded', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', dependencies: { '@billy_mcdowell/shadcn-web-components': '^0.2.1' } } }));
    const result = await theme(dir, [codeNoFont]);
    assert.equal(result.code, 0);
    assert.match(result.out, /package\.json has @billy_mcdowell\/shadcn-web-components \^0\.2\.1\. The theme needs 0\.3 or newer: npm install @billy_mcdowell\/shadcn-web-components@0\.3\.0/);
    assert.deepEqual(result.installs, []);
    assert.equal(isOlderThanThemes('^0.3.0'), false);
    assert.equal(isOlderThanThemes('latest'), false);
    assert.equal(isOlderThanThemes('~0.2.9'), true);
    assert.equal(isOlderThanThemes('file:../pack/shadcn-web-components-0.2.1.tgz'), false);
    assert.equal(isOlderThanThemes('github:billymcdowell/shadcn-web-components#v0.2.1'), false);
  });

  it('the dark mode hint comes once, and not when the page already switches it', async () => {
    const first = project(vite());
    assert.match((await theme(first, [codeA, '--no-install'])).out, /Dark mode/);
    assert.doesNotMatch((await theme(first, [codeB, '--no-install'])).out, /Dark mode/);
    const html = vite()['index.html'].replace('<html>', '<html class="dark">');
    assert.doesNotMatch((await theme(project(vite({ 'index.html': html })), [codeA, '--no-install'])).out, /Dark mode/);
    const script = project(vite({ 'src/main.ts': "import './style.css';\ndocument.documentElement.classList.toggle('dark');\n" }));
    assert.doesNotMatch((await theme(script, [codeA, '--no-install'])).out, /Dark mode/);
    const attr = project(vite({ 'src/main.ts': "import './style.css';\ndocument.documentElement.dataset.x = 'data-theme';\n" }));
    assert.doesNotMatch((await theme(attr, [codeA, '--no-install'])).out, /Dark mode/);
  });
});

describe('limits', () => {
  it('--file must end in .css', async () => {
    const result = await theme(project(vite()), [codeA, '--no-install', '--file', 'src/theme.txt']);
    assert.equal(result.code, 1);
    assert.match(result.err, /must end in \.css/);
  });

  it('a stylesheet over 1 MB is not read: the line is printed, the file is left', async () => {
    const big = 'a { color: red; }\n'.repeat(70_000);
    const dir = project(vite({ 'src/style.css': big }));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.equal(result.code, 0, result.err);
    assert.equal(read(dir, 'src/style.css'), big);
    assert.match(result.out, /One line is left to add, in src\/style\.css, which is larger than 1 MB/);
  });
});

describe('clumsy and hostile situations', () => {
  it('a project path with spaces, quotes, $ and unicode', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }), `my app $HOME 'q' "d" é 日本`);
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 0, result.err);
    assert.match(read(dir, 'src/style.css'), /shadcn-theme.css/);
    assert.equal(result.installs.length, 1);
  });

  it('a read-only stylesheet is not touched: the line is printed', async () => {
    const dir = project(vite());
    chmodSync(path.join(dir, 'src/style.css'), 0o444);
    const result = await theme(dir, [codeA, '--no-install']);
    assert.equal(result.code, 0, result.err);
    assert.equal(read(dir, 'src/style.css'), 'body { margin: 0; }\n');
    assert.match(result.out, /One line is left to add, in src\/style.css, which is read-only/);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code:/);
  });

  it('a read-only theme file stops everything', async () => {
    const dir = project(vite());
    await theme(dir, [codeA, '--no-install']);
    chmodSync(path.join(dir, 'src/shadcn-theme.css'), 0o444);
    const before = snapshot(dir);
    const result = await theme(dir, [codeB, '--no-install']);
    assert.equal(result.code, 1);
    assert.match(result.err, /read-only/);
    assert.equal(snapshot(dir), before);
  });

  it('a stylesheet that is a link inside the project stays a link', async () => {
    const dir = project(vite({ 'shared/real.css': 'a {}\n' }));
    rmSync(path.join(dir, 'src/style.css'));
    symlinkSync('../shared/real.css', path.join(dir, 'src/style.css'));
    await theme(dir, [codeA, '--no-install']);
    assert.ok(lstatSync(path.join(dir, 'src/style.css')).isSymbolicLink());
    assert.match(read(dir, 'shared/real.css'), /shadcn-theme.css/);
  });

  it('a stylesheet that is a link out of the project is not written', async () => {
    const outside = project({ 'real.css': 'a {}\n' });
    const dir = project(vite());
    rmSync(path.join(dir, 'src/style.css'));
    symlinkSync(path.join(outside, 'real.css'), path.join(dir, 'src/style.css'));
    const result = await theme(dir, [codeA, '--no-install']);
    assert.equal(result.code, 0, result.err);
    assert.equal(read(outside, 'real.css'), 'a {}\n');
    assert.match(result.out, /outside the project folder/);
  });

  it('two lock files: the one packageManager names, else the newest', async () => {
    const files = { 'package.json': { name: 'x', packageManager: 'yarn@4.1.0', devDependencies: { vite: '7' } }, 'package-lock.json': '{}', 'yarn.lock': '' };
    const named = await theme(project(vite(files)), [codeNoFont]);
    assert.match(named.installs[0], /yarn add/);
    const dir = project(vite({ ...files, 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    utimesSync(path.join(dir, 'yarn.lock'), new Date(2020, 1, 1), new Date(2020, 1, 1));
    const newest = await theme(dir, [codeNoFont]);
    assert.match(newest.installs[0], /npm install/);
  });

  it('a package.json that is not JSON: says so and changes nothing', async () => {
    const dir = project(vite({ 'package.json': '{ "name": "x", ' }));
    const before = snapshot(dir);
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 1);
    assert.match(result.err, /package\.json is not valid JSON/);
    assert.equal(snapshot(dir), before);
  });

  it('@import inside a comment is not an import', async () => {
    const dir = project(vite({ 'src/style.css': `/* @import "${tokensImport}"; */\n@import "a.css";\nbody {}\n` }));
    await theme(dir, [codeA, '--no-install']);
    assert.equal(read(dir, 'src/style.css'), `/* @import "${tokensImport}"; */\n@import "a.css";\n@import "./shadcn-theme.css";\nbody {}\n`);
    assert.match(read(dir, 'src/shadcn-theme.css'), /tokens\.css/);
  });

  it('an import inside a block comment of a script is not an import', async () => {
    const dir = project(vite({ 'src/main.ts': `/*\nimport '${tokensImport}';\n*/\nimport './style.css';\n` }));
    await theme(dir, [codeA, '--no-install']);
    assert.match(read(dir, 'src/shadcn-theme.css'), /tokens\.css/);
  });

  it('a script with a shebang, a license and a directive keeps them first', async () => {
    const head = "#!/usr/bin/env node\n/* Copyright */\n// more\n'use client'\n";
    const dir = project({
      'package.json': { dependencies: { next: '16', ...lib } },
      'app/layout.tsx': `${head}export default function L() { return null; }\n`,
    });
    await theme(dir, [codeA, '--no-install']);
    assert.equal(read(dir, 'app/layout.tsx'), `${head}import './shadcn-theme.css';\nexport default function L() { return null; }\n`);
  });

  it('a minified one-line index.html', async () => {
    const dir = project({ 'index.html': '<!doctype html><html><head><title>x</title></head><body></body></html>' });
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 0, result.err);
    assert.equal(read(dir, 'index.html'), '<!doctype html><html><head><title>x</title><link rel="stylesheet" href="shadcn-theme.css"></head><body></body></html>');
  });

  it('an HTML page without <head>: writes the file and prints the link', async () => {
    const dir = project({ 'index.html': '<html><body>Hi</body></html>\n' });
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 0, result.err);
    assert.equal(read(dir, 'index.html'), '<html><body>Hi</body></html>\n');
    assert.match(result.out, /<link rel="stylesheet" href="shadcn-theme.css">/);
  });

  it('refuses a project found only in the home folder or the root, unless --cwd names it', async () => {
    const home = project({ 'package.json': { name: 'stray' } });
    const inner = project({}, 'x');
    const nested = path.join(home, 'Downloads');
    mkdirSync(nested);
    const refused = await theme(nested, [codeA], { home });
    assert.equal(refused.code, 1);
    assert.match(refused.err, /above this folder/);
    assert.equal(existsSync(path.join(home, 'src')), false);
    const explicit = await theme(inner, [codeA, '--no-install', '--cwd', nested], { home });
    assert.equal(explicit.code, 0, explicit.err);
  });

  it('refuses to run inside node_modules', async () => {
    const dir = project(vite(), 'node_modules/pkg');
    const result = await theme(dir, [codeA, '--no-install']);
    assert.equal(result.code, 1);
    assert.match(result.err, /node_modules/);
  });

  it('Ctrl+C during the install writes nothing, prints the command and returns 130', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const before = snapshot(dir);
    const bin = fakeManager('sleep 20');
    setTimeout(() => process.emit('SIGINT'), 500);
    const result = await theme(dir, [codeA], { bin });
    assert.equal(result.code, 130);
    assert.equal(snapshot(dir), before);
    assert.match(result.err, /Stopped while installing\. Nothing was written/);
    assert.match(result.err, /npm install @billy_mcdowell/);
  });

  it('a workspace root without a page names the apps', async () => {
    const dir = project({
      'package.json': { name: 'root', private: true, workspaces: ['packages/*'] },
      'packages/web/package.json': { name: 'web', dependencies: { next: '16' } },
      'packages/lib/package.json': { name: 'lib' },
    });
    const before = snapshot(dir);
    const result = await theme(dir, [codeA]);
    assert.equal(result.code, 1);
    assert.match(result.err, /packages\/web/);
    assert.doesNotMatch(result.err, /packages\/lib/);
    assert.equal(snapshot(dir), before);
  });

  it('--cwd to a folder that is not there', async () => {
    const result = await theme(project(vite()), [codeA, '--cwd', 'nope']);
    assert.equal(result.code, 1);
    assert.match(result.err, /not a folder/);
  });
});
