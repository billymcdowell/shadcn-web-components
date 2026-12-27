import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, describe, it } from 'node:test';
import * as realEngine from '../../cli/lib/theme/index.mjs';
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

function project(files) {
  const dir = realpathOf(mkdtempSync(path.join(tmpdir(), 'wc-theme-')));
  folders.push(dir);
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
      theme: 'src/routes/shadcn-theme.css',
      edited: 'src/routes/+layout.svelte',
      expect: (text) => assert.match(text, /import favicon from '\$lib\/favicon.svg';\n {2}import '.\/shadcn-theme.css';/),
    },
    'astro without a stylesheet: new frontmatter': {
      files: {
        'package.json': { dependencies: { astro: '6', ...lib } },
        'src/pages/index.astro': '<html><body>Hi</body></html>\n',
      },
      theme: 'src/pages/shadcn-theme.css',
      edited: 'src/pages/index.astro',
      expect: (text) => assert.match(text, /^---\nimport '.\/shadcn-theme.css';\n---\n<html>/),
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

  it('a file that is not ours counts as edited', async () => {
    const dir = project(vite({ 'src/shadcn-theme.css': ':root { --mine: 1; }\n' }));
    const result = await theme(dir, [codeA, '--no-install', '--file', 'src/shadcn-theme.css']);
    assert.equal(result.code, 1);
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

  it('a failing install keeps the files, shows the end of the output and the command, exits 1', async () => {
    const dir = project(vite({ 'package.json': { name: 'x', devDependencies: { vite: '7' } } }));
    const bin = fakeManager('echo "line one"; echo "ERR! no network" >&2; exit 1');
    const result = await theme(dir, [codeA], { bin });
    assert.equal(result.code, 1);
    assert.match(read(dir, 'src/shadcn-theme.css'), /Code:/);
    assert.match(read(dir, 'src/style.css'), /shadcn-theme.css/);
    assert.match(result.err, /no network/);
    assert.match(result.err, /npm install @billy_mcdowell\/shadcn-web-components@0.3.0 @fontsource-variable\/inter/);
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
    assert.match(result.out, /theme-designer/);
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
