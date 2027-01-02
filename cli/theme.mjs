/**
 * `npx @billy_mcdowell/shadcn-web-components theme <code>`
 *
 * Writes the theme you designed in the Theme Designer into your project: one CSS
 * file, one import line, and the packages it needs. The work is split over
 * `lib/theme-project.mjs` (what is in the folder), `lib/theme-files.mjs` (what to
 * change), `lib/theme-edit.mjs` (the text edits) and `lib/theme-install.mjs`.
 */
import { createInterface } from 'node:readline/promises';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import * as themeEngine from './lib/theme/index.mjs';
import { buildPlan, CommandError, libraryName, writeChanges } from './lib/theme-files.mjs';
import { fontWeights, installableVersion, installCommand, runInstall } from './lib/theme-install.mjs';
import { createUi, designerUrl, siteUrl } from './lib/theme-output.mjs';
import { detectPackageManager, findProject } from './lib/theme-project.mjs';

export const usage = 'theme <code>';
export const summary = 'Write a theme from the Theme Designer into this project.';

const flagsWithValue = new Set(['--file', '--cwd']);
const flagsWithoutValue = new Set(['--dry-run', '--css', '--overwrite', '--no-install', '--help', '-h']);

const helpText = `Usage: npx @billy_mcdowell/shadcn-web-components@latest theme <code> [options]

Design a theme at ${designerUrl()}
then run the command it gives you. The code can also be a shadcn preset code
(from ui.shadcn.com/create), the link of the designer, or a pasted command.

  --dry-run     say what would change and change nothing
  --css         print the theme's CSS and nothing else
  --file <path> where the theme file goes (default: next to your main stylesheet)
  --cwd <dir>   the project folder (default: this one)
  --overwrite   replace a theme file you edited, without asking
  --no-install  do not install packages
  --help        show this text

To copy the CSS by hand, use --css. Docs: ${siteUrl}`;

/** @returns {{ code: string, file?: string, cwd?: string, dryRun: boolean, css: boolean, overwrite: boolean, install: boolean, help: boolean }} */
function parseArgs(args) {
  const options = { dryRun: false, css: false, overwrite: false, install: true, help: false };
  const words = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const [name, inline] = /^--[\w-]+=/.test(arg) ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, undefined];
    if (flagsWithValue.has(name)) {
      const value = inline ?? args[(index += 1)];
      if (!value || (inline === undefined && value.startsWith('--'))) throw new CommandError(`${name} needs a value.`);
      options[name.slice(2)] = value;
    } else if (flagsWithoutValue.has(name) && inline === undefined) {
      if (name === '--no-install') options.install = false;
      else if (name === '--dry-run') options.dryRun = true;
      else if (name === '-h' || name === '--help') options.help = true;
      else options[name.slice(2)] = true;
    } else if (/^-/.test(arg) && !/\s/.test(arg)) {
      throw new CommandError(`Unknown option "${name}". See --help.`);
    } else {
      words.push(arg);
    }
  }
  return { ...options, code: words.join(' ').trim() };
}

function defaultIo() {
  return {
    engine: themeEngine,
    home: homedir(),
    cwd: process.cwd(),
    env: process.env,
    isTTY: Boolean(process.stdout.isTTY && process.stdin.isTTY),
    write: (text) => process.stdout.write(text),
    writeError: (text) => process.stderr.write(text),
    ask(question) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      return new Promise((resolve) => {
        // Ctrl+C or Ctrl+D at the question means no.
        rl.once('SIGINT', () => resolve(false));
        rl.once('close', () => resolve(false));
        rl.question(`${question} (Y/n) `).then((answer) => resolve(['', 'y', 'yes'].includes(answer.trim().toLowerCase())));
      }).finally(() => rl.close());
    },
    version: (name) => installableVersion(name),
    fontWeights: (name, root) => fontWeights(name, root),
    install: (command, cwd, env) => runInstall(command, cwd, env),
  };
}

const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const short = (name) => name.replace(`${libraryName}`, 'the library');

/**
 * @param {string[]} args
 * @param {Partial<ReturnType<typeof defaultIo>>} [overrides] for tests
 * @returns {Promise<number>} the exit code
 */
export async function run(args, overrides = {}) {
  const io = { ...defaultIo(), ...overrides };
  const ui = createUi({ env: io.env, isTTY: io.isTTY, write: io.write, writeError: io.writeError });
  try {
    return await execute(args, io, ui);
  } catch (error) {
    if (!(error instanceof CommandError) && error?.name !== 'ThemeCodeError' && error?.name !== 'ThemeCssError') throw error;
    ui.fail(error.message);
    return 1;
  }
}

async function execute(args, io, ui) {
  const options = parseArgs(args);
  if (options.help) {
    ui.line(helpText);
    return 0;
  }
  if (!options.code) {
    ui.line(helpText);
    return 1;
  }

  const engine = io.engine;
  const design = engine.decodeDesign(options.code);
  const code = engine.encodeDesign(design);
  if (options.css) {
    io.write(engine.themeCss(design));
    return 0;
  }
  const extras = engine.shadcnExtras?.(options.code) ?? [];
  const url = designerUrl(code);

  const cwd = path.resolve(io.cwd, options.cwd ?? '.');
  if (!existsSync(cwd) || !statSync(cwd).isDirectory()) throw new CommandError(`${cwd} is not a folder.`);
  const project = findProject(cwd, { home: io.home, explicit: options.cwd !== undefined });
  if (!project) throw new CommandError(`No package.json or index.html in ${cwd} or above it. Run this in your project folder, or use --css.`);

  const input = { project, design, code, url, engine, file: options.file, env: io.env };
  // Built from the files as they are now, so it can be built again after an install.
  const weighted = [...new Set([design.font, design.heading, design.mono].map((font) => engine.weightedPackage(font)).filter(Boolean))];
  let unknownWeights = [];
  const makePlan = async () => {
    const built = buildPlan(input);
    const found = await Promise.all(weighted.map(async (name) => [name, await io.fontWeights(name, built.staticPage ? null : project.root)]));
    unknownWeights = found.filter(([, weights]) => weights === null).map(([name]) => name);
    const cdnVersion = built.staticPage && built.changes.some((change) => change.text.includes('/dist/styles/tokens.css')) ? await io.version(libraryName) : undefined;
    if (weighted.length === 0 && cdnVersion === undefined) return built;
    return buildPlan({ ...input, cdnVersion, weights: Object.fromEntries(found.map(([name, weights]) => [name, weights ?? []])) });
  };
  let plan = await makePlan();

  const manager = detectPackageManager(project.root, io.env);
  const toInstall = options.install ? plan.install : [];
  const edited = plan.state === 'edited' && !options.overwrite;
  const foreign = plan.state === 'foreign' && !options.overwrite;

  // The plan is printed for --dry-run, and before the question in a terminal.
  const printPlan = () => {
    ui.line(`${ui.bold(`Theme ${code}`)} ${ui.dim(`${ui.symbols.dot} ${plan.staticPage ? 'plain HTML page' : plan.framework} ${ui.symbols.dot} ${plan.packageManager}`)}`);
    if (plan.changes.length === 0 && toInstall.length === 0 && !plan.manual) ui.line(`  ${plan.themeFile} already has this theme.`);
    if (toInstall.length > 0) ui.line(`  install ${list(toInstall.map(short))} with ${manager.name}`);
    for (const change of plan.changes) {
      const verb = change.action === 'create' ? 'write  ' : change.file === plan.themeFile ? 'replace' : 'edit   ';
      ui.line(`  ${verb} ${change.file}${change.file === plan.themeFile ? '' : ` (${change.note})`}`);
    }
    if (edited) ui.line(`  ${ui.symbols.warn} ${plan.themeFile} was edited by hand: its changes are replaced.`);
    if (foreign) ui.line(`  ${ui.symbols.warn} ${foreignMessage}`);
  };

  const foreignMessage = `${plan.themeFile} exists and was not written by this command. Choose another path with --file, or replace it with --overwrite.`;

  if (options.dryRun) {
    printPlan();
    ui.line('Dry run: nothing was changed.');
    if (plan.manual) ui.line(`Then add this line to ${plan.manual.where}:\n  ${plan.manual.line}`);
    return 0;
  }
  if (foreign) {
    ui.fail(foreignMessage);
    return 1;
  }
  if (edited) {
    if (!io.isTTY) {
      ui.fail(`${plan.themeFile} was edited by hand. Run again with --overwrite to replace it.`);
      return 1;
    }
    printPlan();
    if (!(await io.ask('Continue?'))) {
      ui.line('Nothing was changed.');
      return 1;
    }
  }

  const confirmedEdit = options.overwrite || edited;

  // Install first: a dev server that sees an import of a package which is not there yet shows an error it does not recover from.
  if (toInstall.length > 0) {
    const version = toInstall.includes(libraryName) ? await io.version(libraryName) : null;
    const packages = toInstall.map((name) => (name === libraryName ? `${name}@${version}` : name));
    const command = installCommand(manager, project.root, packages, project.pkg ?? {});
    const shown = `${command.command} ${command.args.join(' ')}`;
    ui.line(ui.dim(`$ ${shown}`));
    const result = await io.install(command, project.root, io.env);
    if (!result.ok) {
      ui.fail(`${result.interrupted ? 'Stopped while installing.' : 'The install failed.'} Nothing was written, so your project works as before.\nThe command was:\n  ${shown}\nFix the problem and run this again, or run it with --no-install to write only the files.`);
      if (result.tail && !result.interrupted) io.writeError(`${result.tail.replace(/^/gm, '    ')}\n`);
      return result.interrupted ? 130 : 1;
    }
    ui.ok(`installed ${list(toInstall.map(short))}`);
    // Someone may have saved files while it ran: plan again from what is on disk now.
    plan = await makePlan();
    if (plan.state === 'foreign' && !options.overwrite) {
      ui.fail(foreignMessage);
      return 1;
    }
    if (plan.state === 'edited' && !confirmedEdit) {
      ui.fail(`${plan.themeFile} was edited by hand. Run again with --overwrite to replace it.`);
      return 1;
    }
  }

  // A Ctrl+C while the files are written waits until they all are.
  const hold = () => {};
  process.on('SIGINT', hold);
  try {
    writeChanges(project.root, plan.changes);
  } finally {
    process.off('SIGINT', hold);
  }
  for (const change of plan.changes) ui.ok(`${change.file} ${change.note}`);
  if (plan.changes.length === 0) ui.ok(`${plan.themeFile} is up to date`);

  if (toInstall.length === 0 && plan.install.length > 0) {
    const command = installCommand(manager, project.root, plan.install, project.pkg ?? {});
    ui.line(`Not installed (--no-install). Run: ${command.command} ${command.args.join(' ')}`);
  }

  if (unknownWeights.length > 0) ui.warn(`Could not check which weights the font has, so the theme loads only the regular weight of ${list(unknownWeights)}. Run this again when it is installed or you are online.`);
  if (plan.library?.tooOld) {
    const command = installCommand(manager, project.root, [`${libraryName}@${await io.version(libraryName)}`], project.pkg ?? {});
    ui.warn(`package.json has ${libraryName} ${plan.library.spec}. The theme needs 0.3 or newer: ${command.command} ${command.args.join(' ')}`);
  }
  if (plan.manual) {
    ui.warn(`One line is left to add, in ${plan.manual.where}:`);
    ui.line(`    ${plan.manual.line}`);
  }
  if (plan.unusedFonts.length > 0) ui.line(`Fonts from the last run that this theme does not use (not removed): ${plan.unusedFonts.join(', ')}`);
  if (extras.length > 0) ui.line(`A shadcn code cannot carry over: ${extras.join('; ')}.`);

  ui.line();
  ui.line('Next');
  for (const { file, tokens } of plan.overrides) {
    const [first, ...more] = tokens;
    const what = more.length === 0 ? `--${first} after the import, so it wins. Remove it` : `--${first} and ${more.length} more token${more.length === 1 ? '' : 's'} after the import, so those win. Remove them`;
    ui.line(`  ${file} also sets ${what} to use the theme.`);
  }
  if (plan.state === 'new' && !plan.darkMode) ui.line('  Dark mode: put class="dark" on <html> (or data-theme="dark").');
  const own = [design.font, design.heading, design.mono].filter((font) => font && typeof font === 'object' && font.source === 'own').map((font) => font.name);
  if (own.length > 0) ui.line(`  Your own font${own.length > 1 ? 's' : ''} ${list([...new Set(own)])}: add the @font-face (or a link) yourself.`);
  ui.line(`  Change this design: ${ui.link(url)}`);
  return 0;
}
