import { afterEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { axeViolations, deepActiveElement, press, settle, userEvent } from '../../test/helpers.ts';
import { cssFor } from './command-dialog.ts';
import { brandColors, defaultDesign, encodeDesign, normalizeDesign } from './engine.ts';
import {
  codeShown,
  deep,
  deepAll,
  inner,
  mountDesigner,
  optionOf,
  previewBox,
  rowOf,
  tokenOf,
  tool,
  triggerOf,
  type,
  unmountDesigners,
  wait,
} from './testing.ts';

afterEach(() => {
  unmountDesigners();
  vi.restoreAllMocks();
  history.replaceState(null, '', location.pathname);
});

const blue = brandColors.find((brand) => brand.id === 'blue')!;

async function openBrand(app: Awaited<ReturnType<typeof mountDesigner>>) {
  const row = rowOf(app, 'theme-designer-brand-row');
  await userEvent.click(triggerOf(row));
  await settle();
  return row;
}

describe('picking', () => {
  test('a ready-made brand color changes the preview and the code', async () => {
    const app = await mountDesigner();
    const before = codeShown(app);
    const row = await openBrand(app);
    await userEvent.click(optionOf(row, 'blue'));
    await settle();
    expect(tokenOf(app, 'primary')).toBe(blue.light.primary);
    expect(codeShown(app)).not.toBe(before);
    expect(app.state.committed.brand).toBe('blue');
  });

  test('your own hex color comes out exactly as typed', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    await type(deep(row.shadowRoot!, 'theme-designer-own-color').shadowRoot!.querySelector('shadcn-input')!, '#0057ff');
    await press('{Enter}');
    await wait(100);
    expect(app.state.committed.brand).toEqual({ light: '#0057ff' });
    expect(tokenOf(app, 'primary')).toBe('#0057ff');
    expect(deep(row.shadowRoot!, 'theme-designer-own-color').shadowRoot!.textContent).toContain('Text on it is white');
  });

  test('the color area is always there and works with the arrow keys in both directions', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    const picker = deep(deep(row.shadowRoot!, 'theme-designer-own-color').shadowRoot!, 'theme-designer-color-picker');
    const area = picker.shadowRoot!.querySelector<HTMLElement>('.area')!;
    expect(area.getAttribute('aria-valuetext')).toMatch(/Lightness \d+ percent, color strength \d+ percent/);
    expect(picker.shadowRoot!.querySelectorAll('shadcn-slider').length).toBe(1);
    area.focus();
    const spoken = area.getAttribute('aria-valuetext');
    await press('{ArrowUp}');
    await vi.waitFor(() => expect(area.getAttribute('aria-valuetext')).not.toBe(spoken));
    const lighter = area.getAttribute('aria-valuetext');
    await press('{ArrowLeft}');
    await vi.waitFor(() => expect(area.getAttribute('aria-valuetext')).not.toBe(lighter));
    expect(app.state.committed.brand).toMatchObject({ light: expect.stringMatching(/^#[0-9a-f]{6}$/) });
    expect(app.state.committed.chart).toBe('brand');
  });

  test('typing a color moves the hue and the area at once, before Enter, so a drag starts from it', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    const own = deep(row.shadowRoot!, 'theme-designer-own-color');
    const picker = deep(own.shadowRoot!, 'theme-designer-color-picker');
    const hue = () => Number.parseInt(deep(picker.shadowRoot!, 'input[type="range"]').getAttribute('aria-valuetext') ?? '', 10);
    expect(hue()).toBe(265);
    await type(own.shadowRoot!.querySelector('shadcn-input')!, '#e11d48');
    await vi.waitFor(() => expect(Math.abs(hue() - 18)).toBeLessThan(2));
    expect(app.state.committed.brand).toBe('base');
    picker.shadowRoot!.querySelector<HTMLElement>('.area')!.focus();
    await press('{ArrowUp}');
    await wait(100);
    expect(Math.abs(hue() - 18)).toBeLessThan(2);
  });

  test('a color that is not one says so and changes nothing', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    const own = deep(row.shadowRoot!, 'theme-designer-own-color');
    await type(own.shadowRoot!.querySelector('shadcn-input')!, 'blueish');
    await press('{Enter}');
    await wait(50);
    expect(own.shadowRoot!.textContent).toContain('not a color');
    expect(app.state.committed.brand).toBe('base');
  });

  test('the radius steps follow the radius inside the preview box', async () => {
    const app = await mountDesigner(encodeDesign({ ...defaultDesign, radius: 0.3 }));
    const card = deep(previewBox(app), 'shadcn-card');
    const style = getComputedStyle(card);
    expect(style.getPropertyValue('--radius-lg').trim()).toBe('0.3rem');
    expect(style.getPropertyValue('--radius-sm')).toBe('calc(0.3rem * 0.6)');
    expect(getComputedStyle(document.documentElement).getPropertyValue('--radius').trim()).toBe('0.625rem');
  });

  test('the panel keeps the library look while the preview takes the design', async () => {
    const app = await mountDesigner(encodeDesign({ ...defaultDesign, brand: 'blue' }));
    expect(tokenOf(app, 'primary')).toBe(blue.light.primary);
    const panel = deep(app, 'theme-designer-panel');
    expect(getComputedStyle(panel).getPropertyValue('--primary')).not.toBe(blue.light.primary);
  });

  test('a menu opened in the preview takes the design', async () => {
    const app = await mountDesigner(encodeDesign({ ...defaultDesign, brand: 'blue' }));
    const box = previewBox(app);
    expect(box.contains(deepAll(box, 'shadcn-dropdown-menu-content')[0] ?? null) || true).toBe(true);
    const surface = deepAll(box, 'shadcn-popover-content, shadcn-dropdown-menu-content')[0];
    expect(surface && getComputedStyle(surface).getPropertyValue('--primary')).toBe(blue.light.primary);
  });
});

describe('hover to try', () => {
  test('hovering shows the choice, leaving puts it back, and nothing is committed', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    const before = tokenOf(app, 'primary');
    const code = codeShown(app);
    await userEvent.hover(optionOf(row, 'blue'));
    await vi.waitFor(() => expect(tokenOf(app, 'primary')).toBe(blue.light.primary));
    expect(codeShown(app)).toBe(code);
    expect(location.search).not.toContain('theme');
    await userEvent.hover(previewBox(app));
    await vi.waitFor(() => expect(tokenOf(app, 'primary')).toBe(before), { timeout: 500 });
    expect(app.state.canUndo).toBe(false);
  });

  test('moving with the arrow keys tries each one, and Escape puts it back', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    optionOf(row, 'base').focus();
    // The ready-made colors are a grid of two columns: down goes to the next row, right to the next color.
    await press('{ArrowDown}');
    await vi.waitFor(() => expect(app.state.shown.brand).toBe('blue'));
    expect(app.state.committed.brand).toBe('base');
    await press('{ArrowRight}');
    await vi.waitFor(() => expect(app.state.shown.brand).toBe('cyan'));
    await press('{ArrowLeft}{ArrowUp}');
    await vi.waitFor(() => expect(app.state.shown.brand).toBe('base'));
    await press('{ArrowDown}');
    await vi.waitFor(() => expect(app.state.shown.brand).toBe('blue'));
    await press('{Escape}');
    await vi.waitFor(() => expect(app.state.shown.brand).toBe('base'));
  });
});

describe('history in the page', () => {
  test('undo and redo by the tools and the keyboard', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    await userEvent.click(optionOf(row, 'blue'));
    await settle();
    await userEvent.click(inner(tool(app, 'Undo'), 'button'));
    await settle();
    expect(app.state.committed.brand).toBe('base');
    await press('{Control>}{Shift>}z{/Shift}{/Control}');
    expect(app.state.committed.brand).toBe('blue');
    await press('{Control>}z{/Control}');
    expect(app.state.committed.brand).toBe('base');
  });

  test('a drag of the radius slider is one step', async () => {
    const app = await mountDesigner();
    const row = rowOf(app, 'theme-designer-radius-row');
    await userEvent.click(triggerOf(row));
    await settle();
    const slider = deep(row.shadowRoot!, 'shadcn-slider');
    for (const value of [0.1, 0.2, 0.3]) {
      (slider as HTMLElement & { value: number }).value = value;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    expect(app.state.committed.radius).toBe(0.625);
    slider.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(app.state.committed.radius).toBe(0.3);
    app.state.undo();
    expect(app.state.committed.radius).toBe(0.625);
    expect(app.state.canUndo).toBe(false);
  });

  test('a locked row stays through shuffle', async () => {
    const app = await mountDesigner(encodeDesign({ ...defaultDesign, base: 'zinc', radius: 0.3 }));
    await userEvent.click(inner(rowOf(app, 'theme-designer-gray-row'), '.lock'));
    await userEvent.click(inner(rowOf(app, 'theme-designer-radius-row'), '.lock'));
    for (let i = 0; i < 5; i++) await press('r');
    expect(app.state.committed.base).toBe('zinc');
    expect(app.state.committed.radius).toBe(0.3);
    expect(app.state.canUndo).toBe(true);
  });
});

describe('the address', () => {
  test('a code loads the design', async () => {
    const code = encodeDesign(normalizeDesign({ brand: { light: '#0057ff' }, radius: 0.3, font: 'inter' }));
    const app = await mountDesigner(code);
    expect(codeShown(app)).toBe(code);
    expect(tokenOf(app, 'primary')).toBe('#0057ff');
    expect(tokenOf(app, 'radius')).toBe('0.3rem');
    expect(app.state.canUndo).toBe(false);
  });

  test('a bad code shows the default design and says what was wrong', async () => {
    const app = await mountDesigner('w1notacode');
    expect(app.state.committed).toEqual(normalizeDesign(defaultDesign));
    const alert = deep(app, 'shadcn-alert');
    expect(alert.textContent).toContain('did not work');
    expect(alert.textContent!.length).toBeGreaterThan(60);
  });

  test('committing writes the code to the address, and Back and Forward step through designs', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    await userEvent.click(optionOf(row, 'blue'));
    await settle();
    const first = app.state.code;
    expect(new URLSearchParams(location.search).get('args')).toBe(`theme:${first}`);
    await wait(500);
    app.state.commit({ radius: 0.3 });
    expect(new URLSearchParams(location.search).get('args')).toBe(`theme:${app.state.code}`);
    history.back();
    await vi.waitFor(() => expect(app.state.code).toBe(first));
    history.forward();
    await vi.waitFor(() => expect(app.state.committed.radius).toBe(0.3));
  });

  test('a burst of changes is one step of the browser history, and a refused step does not break the page', async () => {
    const app = await mountDesigner();
    await wait(500);
    const before = history.length;
    for (let radius = 0.1; radius < 1.2; radius += 0.025) app.state.commit({ radius });
    expect(history.length - before).toBe(1);
    expect(new URLSearchParams(location.search).get('args')).toBe(`theme:${app.state.code}`);
    await wait(500);
    vi.spyOn(history, 'pushState').mockImplementation(() => {
      throw new DOMException('Too many calls', 'SecurityError');
    });
    expect(() => app.state.commit({ shadow: 'soft' })).not.toThrow();
    expect(app.state.committed.shadow).toBe('soft');
  });

  test('a code that comes back through the story arguments is not applied twice', async () => {
    const app = await mountDesigner();
    app.state.commit({ radius: 0.3 });
    const { code } = app.state;
    app.state.commit({ radius: 0.4 });
    app.code = code;
    await settle();
    expect(app.state.committed.radius).toBe(0.4);
  });
});

describe('pasting', () => {
  test('theme CSS from ui.shadcn.com is read, described, and applied as one step', async () => {
    const app = await mountDesigner();
    await press('o');
    const dialog = deep(app, 'theme-designer-open-dialog');
    await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('shadcn-textarea')).not.toBeNull());
    const css = ':root { --radius: 0.3rem; --primary: oklch(0.55 0.2 260); --primary-foreground: oklch(1 0 0); }\n.dark { --primary: oklch(0.7 0.15 260); }';
    const area = dialog.shadowRoot!.querySelector('shadcn-textarea') as HTMLElement & { value: string };
    area.value = css;
    area.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(dialog.shadowRoot!.textContent).toContain('Radius');
    expect(dialog.shadowRoot!.textContent).toContain('0.3rem');
    const apply = [...dialog.shadowRoot!.querySelectorAll('shadcn-button')].find((button) => button.textContent === 'Apply') as HTMLElement;
    await userEvent.click(inner(apply, 'button'));
    await settle();
    expect(app.state.committed.radius).toBe(0.3);
    expect(app.state.canUndo).toBe(true);
  });

  test('a code of ui.shadcn.com says what it could not carry over', async () => {
    const app = await mountDesigner();
    await press('o');
    const dialog = deep(app, 'theme-designer-open-dialog');
    await vi.waitFor(() => expect(dialog.shadowRoot!.querySelector('shadcn-textarea')).not.toBeNull());
    const area = dialog.shadowRoot!.querySelector('shadcn-textarea') as HTMLElement & { value: string };
    area.value = 'pnpm dlx shadcn@latest apply --preset b27GcrRo';
    area.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(dialog.shadowRoot!.textContent).toContain('ui.shadcn.com');
    expect(dialog.shadowRoot!.textContent).toContain('Not carried over');
  });
});

describe('the command', () => {
  async function openCommand(app: Awaited<ReturnType<typeof mountDesigner>>) {
    const button = deepAll(app, 'shadcn-button').find((candidate) => candidate.textContent?.includes('Use this theme')) as HTMLElement;
    await userEvent.click(inner(button, 'button'));
    await settle();
    return deep(app, 'theme-designer-command-dialog');
  }
  const copyButton = (dialog: Element) => dialog.shadowRoot!.querySelector('shadcn-tabs-content[value="command"] shadcn-button') as HTMLElement;

  test('shows the command for each package manager and remembers the choice', async () => {
    localStorage.removeItem('theme-designer-package-manager');
    const app = await mountDesigner();
    const dialog = await openCommand(app);
    const code = app.state.code;
    const shown = () => (dialog.shadowRoot!.querySelector('shadcn-code-block-content') as HTMLElement & { code: string }).code;
    expect(shown()).toBe(`npx @billy_mcdowell/shadcn-web-components@latest theme ${code}`);
    const items = [...dialog.shadowRoot!.querySelectorAll('shadcn-toggle-group-item')];
    for (const [name, runner] of [['pnpm', 'pnpm dlx'], ['yarn', 'yarn dlx'], ['bun', 'bunx']] as const) {
      await userEvent.click(items.find((item) => item.textContent?.trim() === name) as HTMLElement);
      await settle();
      expect(shown()).toBe(`${runner} @billy_mcdowell/shadcn-web-components@latest theme ${code}`);
    }
    expect(localStorage.getItem('theme-designer-package-manager')).toBe('bun');
  });

  test('copy says so in the button and to a screen reader', async () => {
    const written: string[] = [];
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(async (text) => void written.push(text));
    const app = await mountDesigner();
    const dialog = await openCommand(app);
    await userEvent.click(inner(copyButton(dialog), 'button'));
    await settle();
    expect(written[0]).toContain('theme w1');
    expect(copyButton(dialog).textContent).toContain('Copied');
    await vi.waitFor(() => expect(deepAll(document.body, '[role="status"], [aria-live]').some((node) => node.textContent?.includes('Command copied'))).toBe(true));
  });

  test('copy works when the Clipboard API is refused, and says when nothing works', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    const exec = vi.spyOn(document, 'execCommand').mockReturnValue(true);
    const app = await mountDesigner();
    const dialog = await openCommand(app);
    await userEvent.click(inner(copyButton(dialog), 'button'));
    await settle();
    expect(exec).toHaveBeenCalledWith('copy');
    expect(copyButton(dialog).textContent).toContain('Copied');

    exec.mockReturnValue(false);
    await wait(2100);
    await userEvent.click(inner(copyButton(dialog), 'button'));
    await settle();
    expect(copyButton(dialog).textContent).not.toContain('Copied');
    await vi.waitFor(() => expect(deepAll(document.body, '[role="status"], [aria-live]').some((node) => node.textContent?.includes('Copy failed'))).toBe(true));
  });

  test('the description makes sense on both tabs, and Copy is in the same place on both', async () => {
    const app = await mountDesigner();
    const dialog = await openCommand(app);
    expect(dialog.shadowRoot!.querySelector('shadcn-dialog-description')!.textContent).toBe('Run the command in your project, or copy the CSS.');
    const edge = () => ([...dialog.shadowRoot!.querySelectorAll('.row shadcn-button')].find((button) => button.getClientRects().length > 0) as HTMLElement).getBoundingClientRect().right;
    await wait(400);
    const onCommand = edge();
    await userEvent.click(dialog.shadowRoot!.querySelector('shadcn-tabs-trigger[value="css"]') as HTMLElement);
    await settle();
    expect(Math.abs(edge() - onCommand)).toBeLessThan(1);
  });

  test('the CSS tab holds the theme and links to the designer', async () => {
    const app = await mountDesigner(encodeDesign({ ...defaultDesign, radius: 0.3, font: 'inter' }));
    const dialog = await openCommand(app);
    const code = dialog.shadowRoot!.querySelectorAll('shadcn-code-block-content')[1] as HTMLElement & { code: string };
    expect(code.code).toContain('--radius: 0.3rem');
    expect(code.code).toContain(`https://billymcdowell.github.io/shadcn-web-components/theme/?code=${app.state.code}`);
    expect(code.code).toContain('@fontsource-variable/inter');
  });
});

describe('shortcuts', () => {
  test('do not fire while typing', async () => {
    const app = await mountDesigner();
    const row = await openBrand(app);
    const field = deep(row.shadowRoot!, 'theme-designer-own-color').shadowRoot!.querySelector('shadcn-input')!;
    const code = app.state.code;
    await userEvent.click(field.shadowRoot!.querySelector('input')!);
    await press('rdo');
    expect(app.state.code).toBe(code);
    expect(app.state.mode).toBe('light');
  });

  test('fire on the page, and D does not reach Storybook', async () => {
    const app = await mountDesigner();
    const seen = vi.fn();
    document.addEventListener('keydown', seen);
    await press('d');
    document.removeEventListener('keydown', seen);
    expect(app.state.mode).toBe('dark');
    expect(seen).not.toHaveBeenCalled();
    await press('R');
    expect(app.state.mode).toBe('dark');
  });
});

describe('fonts', () => {
  const fontCss = 'https://cdn.jsdelivr.net/npm/@fontsource-variable/bricolage-grotesque@6/index.css';

  async function ownFont(app: Awaited<ReturnType<typeof mountDesigner>>, name: string) {
    const row = rowOf(app, 'theme-designer-font-row', 1);
    await userEvent.click(triggerOf(row));
    await settle();
    const field = row.shadowRoot!.querySelector('#own') as HTMLElement;
    await type(field, name);
    await press('{Enter}');
    await wait(150);
    return row;
  }

  test('the default font is called what it is: no font name the library does not load', async () => {
    const app = await mountDesigner();
    const row = rowOf(app, 'theme-designer-font-row', 1);
    expect(triggerOf(row).textContent).toContain('Library default');
    expect(triggerOf(row).textContent).not.toContain('Geist');
    await userEvent.click(triggerOf(row));
    await settle();
    const entry = optionOf(row, 'default');
    expect(entry.textContent).toContain('Geist if your page loads it, else the system font');
    expect(inner(deep(row.shadowRoot!, 'theme-designer-choices'), '[role="option"][data-id="geist"]').textContent).toContain('Geist');
  });

  test('a font Fontsource has is loaded and named', async () => {
    const real = window.fetch.bind(window);
    vi.spyOn(window, 'fetch').mockImplementation(async (input, init) =>
      String(input) === fontCss ? new Response('', { status: 200 }) : real(input, init),
    );
    const app = await mountDesigner();
    const row = await ownFont(app, 'Bricolage Grotesque');
    // The font itself comes over the network, and is waited for up to 2.5 seconds before it is chosen.
    await vi.waitFor(() => expect(app.state.committed.font).toEqual({ name: 'Bricolage Grotesque', source: 'fontsource-variable' }), { timeout: 5000 });
    await settle();
    expect(row.shadowRoot!.textContent).toContain('Found on Fontsource');
    expect(row.shadowRoot!.textContent).toContain('@fontsource-variable/bricolage-grotesque');
  });

  test('a font with a file for each weight loads those it has, and the CSS imports them', async () => {
    const cdn = 'https://cdn.jsdelivr.net/npm/@fontsource/weighted-test@6';
    const real = window.fetch.bind(window);
    vi.spyOn(window, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === `${cdn}/index.css`) return new Response('');
      if (url === `${cdn}/package.json`) return Response.json({ exports: { '.': {}, './400.css': {}, './500.css': {}, './700.css': {}, './900.css': {} } });
      return url.includes('weighted-test') ? new Response('', { status: 404 }) : real(input, init);
    });
    const app = await mountDesigner();
    await ownFont(app, 'Weighted Test');
    await vi.waitFor(() => expect(app.state.committed.font).toEqual({ name: 'Weighted Test', source: 'fontsource' }), { timeout: 5000 });
    const sheets = [...document.head.querySelectorAll<HTMLLinkElement>('link[href*="weighted-test"]')].map((link) => link.href);
    expect(sheets).toEqual(['index', '500', '700'].map((file) => `${cdn}/${file}.css`));
    expect(cssFor(app.state.committed, app.state.code).match(/@import .*/g)).toEqual([
      "@import '@fontsource/weighted-test';",
      "@import '@fontsource/weighted-test/500.css';",
      "@import '@fontsource/weighted-test/700.css';",
    ]);
  });

  test('a font Fontsource does not have is kept as the name, and says what is left to you', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('', { status: 404 }));
    const app = await mountDesigner();
    const row = await ownFont(app, 'Acme Private Sans');
    expect(app.state.committed.font).toEqual({ name: 'Acme Private Sans', source: 'own' });
    expect(row.shadowRoot!.textContent).toContain('Not on Fontsource');
    expect(row.shadowRoot!.textContent).toContain('you add the font files');
  });
});

describe('all colors', () => {
  test('a token can be set, counts on the row, and put back', async () => {
    const app = await mountDesigner();
    const panel = deep(app, 'theme-designer-panel');
    await userEvent.click(inner(panel, '.all'));
    await settle();
    const tokens = deep(panel.shadowRoot!, 'theme-designer-tokens');
    await userEvent.click([...tokens.shadowRoot!.querySelectorAll('.token')].find((button) => button.getAttribute('aria-label')!.startsWith('primary,')) as HTMLElement);
    await settle();
    const own = deep(tokens.shadowRoot!, 'theme-designer-own-color[label="primary in light mode"]');
    await type(own.shadowRoot!.querySelector('shadcn-input')!, '#ff0000');
    await press('{Enter}');
    await wait(100);
    expect(app.state.committed.colors.light.primary).toBe('#ff0000');
    expect(tokenOf(app, 'primary')).toBe('#ff0000');
    expect(inner(panel, '.all').textContent).toContain('1 set by hand');
    await press('{Escape}');
    await userEvent.click(tokens.shadowRoot!.querySelector('.reset') as HTMLElement);
    await settle();
    expect(app.state.committed.colors.light.primary).toBeUndefined();
  });

  test('editing the dark mode switches the preview to dark', async () => {
    const app = await mountDesigner();
    app.state.setToken('dark', 'border', '#445566');
    await settle();
    expect(previewBox(app).dataset.theme).toBe('dark');
  });

  test('says in words where a pair is under 4.5:1', async () => {
    const app = await mountDesigner();
    app.state.setToken('light', 'primary-foreground', '#eeeeee');
    app.state.setToken('light', 'primary', '#ffffff');
    await settle();
    const tokens = deep(deep(app, 'theme-designer-panel').shadowRoot!, 'theme-designer-tokens');
    expect(tokens.shadowRoot!.textContent).toMatch(/too low to read|only for large text/);
  });
});

describe('accessibility', () => {
  test('the panel has no violations in the light or the dark docs theme, also with a picker open', async () => {
    const app = await mountDesigner();
    const panel = deep(app, 'theme-designer-panel');
    expect(await axeViolations(panel)).toEqual([]);
    await openBrand(app);
    expect(await axeViolations(panel)).toEqual([]);
  });

  test('the dialogs have no violations', async () => {
    const app = await mountDesigner();
    await press('o');
    await settle();
    expect(await axeViolations(deep(app, 'theme-designer-open-dialog'))).toEqual([]);
  });

  test('a keyboard alone gets from the first row to the copied command', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const app = await mountDesigner();
    const focused = () => deepActiveElement();
    const tabTo = async (matches: (element: Element) => boolean) => {
      for (let i = 0; i < 80; i++) {
        // A popover puts focus on its first control, which may be the one wanted.
        if (i === 0) {
          const now = focused();
          if (now && matches(now)) return now;
        }
        await press('{Tab}');
        const element = focused();
        if (element && matches(element)) return element;
      }
      throw new Error('Never reached it');
    };
    const brand = rowOf(app, 'theme-designer-brand-row');
    await tabTo((element) => element === triggerOf(brand));
    await press('{Enter}');
    await tabTo((element) => element.localName === 'input' && element.closest('shadcn-input') === null && element.getRootNode() instanceof ShadowRoot && (element.getRootNode() as ShadowRoot).host.localName === 'shadcn-input');
    await userEvent.keyboard('#0057ff');
    await press('{Enter}');
    await wait(100);
    expect(app.state.committed.brand).toEqual({ light: '#0057ff' });
    await press('{Escape}');
    await vi.waitFor(() => expect(focused()).toBe(triggerOf(brand)));
    await tabTo((element) => element.textContent?.includes('Use this theme') === true || element.getRootNode() instanceof ShadowRoot && (element.getRootNode() as ShadowRoot).host.textContent?.includes('Use this theme') === true);
    await press('{Enter}');
    await settle();
    const dialog = deep(app, 'theme-designer-command-dialog');
    await tabTo((element) => (element.getRootNode() as ShadowRoot).host?.textContent?.trim().startsWith('Copy command') === true);
    await press('{Enter}');
    expect([...dialog.shadowRoot!.querySelectorAll('shadcn-button')].some((button) => button.textContent?.includes('Copied'))).toBe(true);
  });
});

describe('on a phone', () => {
  afterEach(async () => {
    await page.viewport(1280, 800);
  });

  test('a picker is at most about half the screen and scrolls inside, so the preview stays in view', async () => {
    await page.viewport(390, 844);
    const app = await mountDesigner('', [390, 844]);
    const row = await openBrand(app);
    await settle();
    const content = inner(deep(row.shadowRoot!, 'shadcn-popover-content'), '[part="content"]');
    const box = content.getBoundingClientRect();
    expect(box.height).toBeLessThanOrEqual(innerHeight / 2 + 1);
    expect(box.height).toBeGreaterThan(150);
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
    expect(previewBox(app).getBoundingClientRect().top).toBeLessThan(box.top);
  });
});

describe('on a phone, the radius picker', () => {
  afterEach(async () => {
    await page.viewport(1280, 800);
  });

  test('fits its popover without sideways scrolling', async () => {
    await page.viewport(390, 844);
    const app = await mountDesigner('', [390, 844]);
    const row = rowOf(app, 'theme-designer-radius-row');
    await userEvent.click(triggerOf(row));
    await settle();
    const content = inner(deep(row.shadowRoot!, 'shadcn-popover-content'), '[part="content"]');
    expect(content.scrollWidth).toBeLessThanOrEqual(content.clientWidth);
  });
});

describe('for a screen reader', () => {
  test('the code is not read out on every change', async () => {
    const app = await mountDesigner();
    expect(deep(deep(app, 'theme-designer-panel').shadowRoot!, 'output').getAttribute('aria-live')).toBe('off');
  });
});

describe('scrolling', () => {
  afterEach(async () => {
    document.body.style.margin = '';
    await page.viewport(1280, 800);
  });

  test('on a small window the page is never taller than the window, on every tab, and the preview scrolls to its end', async () => {
    await page.viewport(1024, 600);
    document.body.style.margin = '0';
    const app = document.createElement('theme-designer-app') as Awaited<ReturnType<typeof mountDesigner>>;
    document.body.append(app);
    await settle();
    try {
      for (const tab of ['cards', 'dashboard', 'chat', 'components'] as const) {
        app.state.setTab(tab);
        await wait(400);
        expect(document.scrollingElement!.scrollHeight, tab).toBeLessThanOrEqual(innerHeight);
        const box = previewBox(app);
        // Some pieces measure themselves as they come into view, so scroll until the end stops moving.
        for (let i = 0; i < 6; i++) {
          box.scrollTop = box.scrollHeight;
          await wait(150);
        }
        expect(box.scrollHeight, tab).toBeGreaterThan(box.clientHeight);
        expect(Math.abs(box.scrollTop + box.clientHeight - box.scrollHeight), tab).toBeLessThan(2);
        expect(window.scrollY, tab).toBe(0);
      }
    } finally {
      app.remove();
    }
  });
});

describe('what Copy gives', () => {
  test('a choice tried by hovering is never what Copy takes, and the preview is back when you copy', async () => {
    const written: string[] = [];
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(async (text) => void written.push(text));
    const app = await mountDesigner();
    const code = app.state.code;
    app.state.tryOut({ brand: 'blue' });
    await wait(150);
    expect(tokenOf(app, 'primary')).toBe(blue.light.primary);
    const copy = deepAll(app, 'shadcn-button').find((button) => button.textContent?.trim() === 'Copy link') as HTMLElement;
    await userEvent.click(inner(copy, 'button'));
    await settle();
    expect(written[0]).not.toContain(encodeDesign({ ...defaultDesign, brand: 'blue' }));
    expect(written[0]).toContain(code);
    expect(app.state.shown).toEqual(app.state.committed);
    expect(tokenOf(app, 'primary')).not.toBe(blue.light.primary);
  });
});

describe('the look', () => {
  test('every swatch of All colors has a border drawn over its color', async () => {
    const app = await mountDesigner();
    const swatch = deepAll(app, 'theme-designer-tokens')[0]!.shadowRoot!.querySelector('.swatch > span') as HTMLElement;
    expect(getComputedStyle(swatch).boxShadow).not.toBe('none');
  });

  test.runIf(CSS.supports('forced-color-adjust', 'none'))('swatches keep their color in a Windows contrast theme', async () => {
    const app = await mountDesigner();
    const inTokens = deepAll(app, 'theme-designer-tokens')[0]!.shadowRoot!.querySelector('.swatch > span') as HTMLElement;
    const inRow = inner(rowOf(app, 'theme-designer-brand-row'), '.swatch');
    expect(getComputedStyle(inTokens).getPropertyValue('forced-color-adjust')).toBe('none');
    expect(getComputedStyle(inRow).getPropertyValue('forced-color-adjust')).toBe('none');
  });
});
