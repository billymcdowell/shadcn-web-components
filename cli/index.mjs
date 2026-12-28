#!/usr/bin/env node
/**
 * `npx @billy_mcdowell/shadcn-web-components <command>`
 *
 * A command is the file of its name in this folder. It exports `usage`, one line
 * of `summary`, and `run(args)`, which returns the exit code. Shared code goes in
 * `cli/lib/`, so that no command has to be listed here.
 */
import { readdirSync } from 'node:fs';

const [name, ...args] = process.argv.slice(2);
const commands = readdirSync(new URL('.', import.meta.url))
  .filter((file) => file.endsWith('.mjs') && file !== 'index.mjs')
  .map((file) => file.replace(/\.mjs$/, ''))
  .sort();

if (commands.includes(name)) {
  const { run } = await import(`./${name}.mjs`);
  process.exitCode = await run(args);
} else {
  const isHelp = !name || /^(help|-h|--help)$/.test(name);
  if (!isHelp) console.error(`There is no command "${name}".\n`);
  const lines = await Promise.all(
    commands.map(async (command) => {
      const { usage, summary } = await import(`./${command}.mjs`);
      return `  ${usage}\n      ${summary}`;
    }),
  );
  console.log(`npx @billy_mcdowell/shadcn-web-components <command>\n\n${lines.join('\n')}`);
  process.exitCode = isHelp ? 0 : 1;
}
