/** Finds how the types that the API tables name are defined, in the TypeScript sources. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from '@typescript/typescript6';
import { rootDir } from './components.mjs';

/** The interfaces and type aliases the sources export, by name. */
function exportedTypes() {
  const types = new Map();
  const files = readdirSync(join(rootDir, 'src'), { recursive: true }).filter((file) => /^(?:components|ai)\/.*(?<!\.(?:test|stories|d))\.ts$/.test(file));
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(join(rootDir, 'src', file), 'utf8'), ts.ScriptTarget.Latest, true);
    for (const statement of source.statements) {
      if (!ts.isInterfaceDeclaration(statement) && !ts.isTypeAliasDeclaration(statement)) continue;
      if (statement.modifiers?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)) {
        types.set(statement.name.text, source.text.slice(statement.getStart(source, true), statement.end).replace(/^export /m, ''));
      }
    }
  }
  return types;
}

const definitions = exportedTypes();

/** The definitions of the types that `texts` name, and of those they name in turn. */
export function definitionsFor(texts) {
  const found = new Map();
  const look = (text) => {
    // Not in the comments: a type is not used because a sentence has its name.
    for (const [name] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\b[A-Z]\w*/g)) {
      if (found.has(name) || !definitions.has(name)) continue;
      found.set(name, definitions.get(name));
      look(definitions.get(name));
    }
  };
  texts.forEach(look);
  return [...found.values()];
}
