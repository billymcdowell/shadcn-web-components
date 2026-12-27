/** Runs the command line on small projects. It reads `dist`, so build first. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { afterEach, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(import.meta.resolve('../../cli/index.mjs'));
const name = '@billy_mcdowell/shadcn-web-components';
const all = `import '${name}';\nimport '${name}/styles/tokens.css';\n`;

const projects = [];
afterEach(() => projects.splice(0).forEach((folder) => rmSync(folder, { recursive: true })));

function run(args, files = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'cli-'));
  projects.push(cwd);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), text);
  }
  const { status, stdout, stderr } = spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8' });
  return { status, output: stdout + stderr };
}

/** What `check` says of one file, in a project that loads everything. */
const check = (file, text) => run(['check'], { 'package.json': '{ "devDependencies": { "tailwindcss": "4" } }', 'src/main.js': all, [file]: text });

describe('check finds', () => {
  for (const [what, file, text, said] of [
    ['an element that does not exist', 'a.html', '<shadcn-buton></shadcn-buton>', 'Did you mean <shadcn-button>?'],
    ['a part that only React has', 'a.html', '<shadcn-form-message></shadcn-form-message>', 'Use <shadcn-field-error>.'],
    ['an icon element', 'a.html', '<shadcn-icon></shadcn-icon>', 'inline <svg>'],
    ['a value that does not exist', 'a.html', '<shadcn-button variant="primary"></shadcn-button>', 'Use "default", "destructive"'],
    ['a boolean turned on by "false"', 'a.html', '<shadcn-switch checked="false"></shadcn-switch>', 'Leave the attribute out.'],
    ['a property written as an attribute in HTML', 'a.html', '<shadcn-dialog-content showCloseButton="false"></shadcn-dialog-content>', 'Write `show-close-button`.'],
    ['a tag that HTML does not close', 'a.html', '<shadcn-input />', 'Write </shadcn-input>.'],
    ['a tag that a Lit template does not close', 'a.ts', 'html`<shadcn-input />`', 'Write </shadcn-input>.'],
    ["React's defaultValue", 'a.jsx', '<shadcn-tabs defaultValue="a" />', 'Set `value`'],
    ['a label as an attribute', 'a.html', '<shadcn-input label="Email"></shadcn-input>', 'Use a <shadcn-label>'],
    ['a button with only an icon and no name', 'a.html', '<shadcn-button size="icon-sm"><svg><path d="M1 1"/></svg></shadcn-button>', 'Say what it does in `aria-label`.'],
    ['a dialog without a title', 'a.html', '<shadcn-sheet-content><p>Text</p></shadcn-sheet-content>', 'Put a <shadcn-sheet-title> in it'],
    ["React's onValueChange", 'a.jsx', '<shadcn-select onValueChange={(value) => set(value)} />', 'Listen to "select-value-change".'],
    ['a short event name in Vue', 'a.vue', '<template><shadcn-tabs @value-change="set" /></template>', 'Listen to "tabs-value-change".'],
    ['a short event name in Svelte', 'a.svelte', '<shadcn-switch oncheckedchange={set}></shadcn-switch>', 'Listen to "change".'],
    ['a short event name in a script', 'a.html', "<shadcn-tabs></shadcn-tabs><script>tabs.addEventListener('value-change', set)</script>", '"tabs-value-change"'],
    ['a class behind what is drawn', 'a.html', '<shadcn-button class="mt-4 rounded-full hover:bg-red-500">A</shadcn-button>', 'Write "[&::part(button)]:rounded-full hover:[&::part(button)]:bg-red-500".'],
    ['the width of a dialog', 'a.jsx', '<shadcn-dialog-content className="sm:max-w-[425px]" />', 'Write "sm:[&::part(content)]:max-w-[425px]".'],
    ['a style behind what is drawn', 'a.html', '<shadcn-popover-content style="width: 20rem; --x: 1"></shadcn-popover-content>', '`width` in `style` does not reach. Style `shadcn-popover-content::part(content)`.'],
    ['an element that a script makes', 'a.js', "document.createElement('shadcn-dialgo')", 'Did you mean <shadcn-dialog>?'],
  ]) {
    test(what, () => {
      const { status, output } = check(file, text);

      assert.ok(output.includes(said), output);
      assert.match(output, new RegExp(`^${file.replace('.', '\\.')}:1:\\d+ `, 'm'));
      assert.equal(status, 1);
    });
  }

  test('what nothing loads, and says how', () => {
    const { status, output } = run(['check'], {
      'package.json': '{}',
      'src/main.js': `import '${name}/dialog';\nimport type { Tabs } from '${name}';`,
      'index.html': '<shadcn-dialog></shadcn-dialog><shadcn-tabs></shadcn-tabs>',
    });

    assert.ok(output.includes(`import '${name}/styles/tokens.css';`), output);
    assert.ok(output.includes(`import '${name}/tabs';`), output);
    assert.ok(!output.includes(`${name}/dialog'`), output);
    assert.equal(status, 1);
  });

  test('the one script, for a page without a build step', () => {
    assert.match(run(['check'], { 'index.html': '<shadcn-card></shadcn-card>' }).output, /<script type="module" src="https:\/\/cdn\.jsdelivr\.net\/npm\/@billy_mcdowell\/shadcn-web-components@[\d.]+\/dist\/cdn\.js">/);
  });
});

describe('check accepts', () => {
  for (const [what, file, text] of [
    ['what every element may have', 'a.html', '<shadcn-button class="x" hx-get="/a" x-on:click="b" data-a="1" aria-label="A" form="f" formnovalidate></shadcn-button>'],
    ['a boolean that is on by default turned off', 'a.html', '<shadcn-dialog-content show-close-button="false" aria-label="A"></shadcn-dialog-content>'],
    ['Lit bindings', 'a.ts', 'html`<shadcn-select .value=${value} ?disabled=${off} @select-value-change=${set} ${ref(select)}></shadcn-select>`'],
    ['values that a template puts in', 'a.ts', 'html`<shadcn-button variant=${variant} size="${size}" ${attributes}></shadcn-button>`'],
    ['React', 'a.tsx', '<shadcn-dialog-content showCloseButton={false} {...props}><shadcn-input value={a > b ? "x" : "y"} onInput={set} /></shadcn-dialog-content>'],
    ['Vue', 'a.vue', '<template><shadcn-input v-model="name" :disabled="off" @input.trim="set" /></template>'],
    ['Angular', 'a.component.html', '<shadcn-button *ngIf="on" [disabled]="off" (click)="save()">Save</shadcn-button>'],
    ["an event of the project's own that bubbles", 'a.vue', '<template><shadcn-card @item-removed="load"></shadcn-card></template>'],
    ['classes that work', 'a.html', '<shadcn-button class="mt-4 w-full flex-1 [&::part(button)]:h-12">A</shadcn-button><shadcn-card class="max-w-sm"><shadcn-card-content class="space-y-4"></shadcn-card-content></shadcn-card>'],
    ['names', 'a.html', '<shadcn-button size="icon" aria-label="Add"><svg></svg></shadcn-button><shadcn-button size="icon"><svg></svg><span class="sr-only">Add</span></shadcn-button><shadcn-dialog-content><shadcn-dialog-title>A</shadcn-dialog-title></shadcn-dialog-content>'],
    ['names that a template or another component may give', 'a.jsx', '<><shadcn-button size="icon" {...props}><Plus /></shadcn-button><shadcn-dialog-content><Header /></shadcn-dialog-content><shadcn-button size="icon">{icon}</shadcn-button></>'],
    ['what is in a comment', 'a.html', '<!-- <shadcn-icon /> --><shadcn-card></shadcn-card>'],
  ]) {
    test(what, () => {
      const { status, output } = check(file, text);

      assert.match(output, /^No mistakes/);
      assert.equal(status, 0);
    });
  }

  test('one script from a CDN', () => {
    const page = `<script type="module" src="https://cdn.jsdelivr.net/npm/${name}@0.3.0/dist/cdn.js"></script><shadcn-card></shadcn-card>`;

    assert.equal(run(['check'], { 'index.html': page }).status, 0);
  });

  test("a copy of that script on the project's own server", () => {
    const page = '<script type="module" src="./vendor/cdn.js"></script><shadcn-card></shadcn-card>';

    assert.equal(run(['check'], { 'index.html': page }).status, 0);
  });

  test("the classes of a project's own stylesheet", () => {
    assert.equal(run(['check'], { 'package.json': '{}', 'main.js': all, 'a.html': '<shadcn-button class="p-button">A</shadcn-button>' }).status, 0);
  });

  test('the tokens that come with the stylesheet for Tailwind', () => {
    const files = {
      'package.json': '{}',
      'main.js': `import '${name}/card';`,
      'app.css': `@import 'tailwindcss';\n@import '${name}/styles/tailwind.css';`,
      'index.html': '<shadcn-card></shadcn-card>',
    };

    assert.equal(run(['check'], files).status, 0);
  });

  test('a component that another one registers', () => {
    const files = {
      'package.json': '{}',
      'main.js': `import '${name}/ai/chat';\nimport '${name}/styles/tokens.css';`,
      'index.html': '<shadcn-ai-chat></shadcn-ai-chat><shadcn-ai-message></shadcn-ai-message>',
    };

    assert.equal(run(['check'], files).status, 0);
  });

  test('a project without the elements', () => {
    assert.equal(run(['check'], { 'index.html': '<p>Text</p>' }).status, 0);
  });
});

test('check says which path does not exist', () => {
  const { status, output } = run(['check', 'nowhere']);

  assert.match(output, /There is no nowhere\./);
  assert.equal(status, 2);
});

describe('docs', () => {
  for (const asked of ['dialog', 'DialogTitle', 'shadcn-dialog-title']) {
    test(`prints the guide for ${asked}`, () => assert.match(run(['docs', asked]).output, /^# Dialog\n/));
  }

  test('prints the guide of a subject', () => assert.match(run(['docs', 'react']).output, /^# React\n/));

  test('prints the list without a name', () => assert.match(run(['docs']).output, /Component chooser/));

  test('suggests a name', () => {
    const { status, output } = run(['docs', 'dialgo']);

    assert.match(output, /Did you mean "dialog"\?/);
    assert.equal(status, 1);
  });
});

test('an unknown command lists the commands', () => {
  const { status, output } = run(['chek']);

  assert.match(output, /There is no command "chek"/);
  assert.match(output, /check \[files or folders\]/);
  assert.equal(status, 1);
});
