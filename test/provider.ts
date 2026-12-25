import { playwright } from '@vitest/browser-playwright';
import { firefox, type Browser } from 'playwright';

type Provider = ReturnType<ReturnType<typeof playwright>['providerFactory']> & {
  contexts?: Map<string, unknown>;
};

/**
 * Test files run side by side in pages of one browser. Firefox has one mouse
 * for all its pages, so a move or a click in one test takes the pointer, its
 * capture and `:hover` away from another. Here each page gets a Firefox of its
 * own.
 */
export function separateFirefoxes(): ReturnType<typeof playwright> {
  const shared = playwright();
  return {
    ...shared,
    // It would start the browser that is shared.
    prewarm: undefined,
    providerFactory(project) {
      const provider = shared.providerFactory(project) as Provider;
      const { contexts } = provider;
      if (!contexts) throw new Error('This version of Vitest keeps its browser contexts elsewhere.');
      const browsers: Browser[] = [];
      const openPage = provider.openPage.bind(provider);
      const close = provider.close.bind(provider);
      provider.openPage = async (sessionId, url, options) => {
        if (!contexts.has(sessionId)) {
          const browser = await firefox.launch({
            headless: project.config.browser.headless,
            firefoxUserPrefs: { 'dom.multiple_import_maps.enabled': true },
          });
          browsers.push(browser);
          // The provider opens a page in the context it finds here.
          contexts.set(sessionId, await browser.newContext({ ignoreHTTPSErrors: true }));
        }
        await openPage(sessionId, url, options);
      };
      provider.close = async (options) => {
        await close(options);
        await Promise.all(browsers.map((browser) => browser.close()));
      };
      return provider;
    },
  };
}
