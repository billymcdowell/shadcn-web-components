import { chromium, firefox, webkit } from 'playwright';

const engines = { chromium, firefox, webkit };
type BrowserName = keyof typeof engines;

/**
 * CI runs all three engines and fails if one cannot start. A development machine
 * may lack the system libraries for one, so it is skipped there with a warning.
 */
export async function browsersToRun(): Promise<BrowserName[]> {
  const names = Object.keys(engines) as BrowserName[];
  if (process.env.CI) return names;

  const started = await Promise.all(
    names.map(async (name) => {
      try {
        await (await engines[name].launch()).close();
        return name;
      } catch (error) {
        const reason = error instanceof Error ? error.message.split('\n').slice(0, 2).join(' ') : String(error);
        console.warn(
          `\nSKIPPING ${name.toUpperCase()} TESTS: it cannot start on this machine. CI still runs them.\n` +
            `Install it with "npx playwright install ${name}"; "npx playwright install-deps ${name}" lists missing system libraries.\n` +
            `${reason}\n`,
        );
        return null;
      }
    }),
  );
  return started.filter((name): name is BrowserName => name !== null);
}
