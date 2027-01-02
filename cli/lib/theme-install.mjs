/**
 * Installs the packages a theme needs, with the package manager of the project.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { extraWeights, fontManifestUrl, weightsInManifest } from './theme/index.mjs';

const registry = 'https://registry.npmjs.org';

/** The version of the library that is running this command. */
export const ownVersion = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

/** `version` when the registry has it, else `latest`: a build that is not published yet has no package to install. */
export async function installableVersion(name, version = ownVersion, fetchImpl = globalThis.fetch) {
  try {
    const response = await fetchImpl(`${registry}/${name.replace('/', '%2F')}/${version}`, { signal: AbortSignal.timeout(4000), headers: { accept: 'application/json' } });
    return response.ok ? version : 'latest';
  } catch {
    return 'latest';
  }
}

/**
 * The extra weights a font package has: read from the project when it is
 * installed there, else asked of jsDelivr. An import of a file that is not
 * there would break the build.
 * @param {string} name
 * @param {string | null} root the project folder, or `null` for a page that loads the font from the CDN
 * @returns {Promise<number[] | null>} `null` when nobody could say
 */
export async function fontWeights(name, root, fetchImpl = globalThis.fetch) {
  for (let dir = root; dir !== null; dir = path.dirname(dir) === dir ? null : path.dirname(dir)) {
    const folder = path.join(dir, 'node_modules', name);
    if (existsSync(path.join(folder, 'package.json'))) return extraWeights.filter((weight) => existsSync(path.join(folder, `${weight}.css`)));
  }
  try {
    const response = await fetchImpl(fontManifestUrl(name), { signal: AbortSignal.timeout(4000) });
    return response.ok ? weightsInManifest(await response.json()) : null;
  } catch {
    return null;
  }
}

/**
 * @param {{ name: 'npm' | 'pnpm' | 'yarn' | 'bun', lockDir: string | null }} manager
 * @param {string} root the project folder
 * @param {string[]} packages `name` or `name@version`
 * @param {{ workspaces?: unknown }} pkg
 * @returns {{ command: string, args: string[] }}
 */
export function installCommand(manager, root, packages, pkg = {}) {
  const atWorkspaceRoot = Boolean(pkg.workspaces) || (manager.name === 'pnpm' && manager.lockDir !== null && path.resolve(manager.lockDir) === path.resolve(root) && hasFile(root, 'pnpm-workspace.yaml'));
  switch (manager.name) {
    case 'pnpm':
      return { command: 'pnpm', args: ['add', ...(atWorkspaceRoot ? ['-w'] : []), ...packages] };
    case 'yarn':
      return { command: 'yarn', args: ['add', ...(pkg.workspaces && isYarnClassic(manager.lockDir) ? ['-W'] : []), ...packages] };
    case 'bun':
      return { command: 'bun', args: ['add', ...packages] };
    default:
      return { command: 'npm', args: ['install', ...packages] };
  }
}

function hasFile(dir, name) {
  try {
    readFileSync(path.join(dir, name));
    return true;
  } catch {
    return false;
  }
}

function isYarnClassic(lockDir) {
  try {
    return readFileSync(path.join(lockDir ?? '.', 'yarn.lock'), 'utf8').includes('yarn lockfile v1');
  } catch {
    return false;
  }
}

/** Ends the process and what it started: the group on Linux and macOS, `taskkill /T` on Windows. */
function endTree(child, signal) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  try {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', ...(signal === 'SIGKILL' ? ['/F'] : [])]);
    else process.kill(-child.pid, signal);
  } catch {
    child.kill(signal);
  }
}

/** Runs an install and keeps the end of what it printed. Ctrl+C stops it. @returns {Promise<{ ok: boolean, tail: string, interrupted?: boolean }>} */
export function runInstall({ command, args }, cwd, env = process.env) {
  return new Promise((resolve) => {
    let output = '';
    let interrupted = false;
    const windows = process.platform === 'win32';
    // Alone in its own process group, so that Ctrl+C can reach the package manager and everything it started.
    const child = spawn(command, args, { cwd, env, shell: windows, detached: !windows, stdio: ['ignore', 'pipe', 'pipe'] });
    const stop = () => {
      interrupted = true;
      endTree(child, 'SIGINT');
      setTimeout(() => endTree(child, 'SIGKILL'), 5000).unref();
    };
    process.once('SIGINT', stop);
    const keep = (chunk) => {
      output = (output + chunk).slice(-8000);
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const tail = () => output.trim().split(/\r?\n/).slice(-8).join('\n');
    child.on('error', (error) => {
      process.off('SIGINT', stop);
      resolve({ ok: false, tail: error.code === 'ENOENT' ? `${command} is not installed or not on your PATH.` : error.message });
    });
    child.on('close', (code) => {
      process.off('SIGINT', stop);
      resolve({ ok: code === 0 && !interrupted, tail: tail(), interrupted });
    });
  });
}
