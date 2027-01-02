import { css, html, LitElement, nothing } from 'lit';
import { copyText } from './copy.js';
import { fontPackage, themeCss, type FontChoice } from './engine.js';
import { fontEvents, importsOf } from './fonts.js';
import type { DesignerState } from './state.js';

const library = '@billy_mcdowell/shadcn-web-components';
const siteUrl = 'https://billymcdowell.github.io/shadcn-web-components/';

const runners = { npm: 'npx', pnpm: 'pnpm dlx', yarn: 'yarn dlx', bun: 'bunx' } as const;
type Manager = keyof typeof runners;
const managers = Object.keys(runners) as Manager[];
const storeKey = 'theme-designer-package-manager';

export const commandFor = (manager: Manager, code: string): string => `${runners[manager]} ${library}@latest theme ${code}`;

function remembered(): Manager {
  try {
    const value = localStorage.getItem(storeKey);
    return managers.includes(value as Manager) ? (value as Manager) : 'npm';
  } catch {
    return 'npm';
  }
}

/** The packages a design asks the command to install, what the theme file imports of them, and the fonts it cannot install. */
function fontsOf(design: DesignerState['committed']): { packages: string[]; imports: string[]; own: string[] } {
  const packages = new Set<string>();
  const imports = new Set<string>();
  const own: string[] = [];
  for (const font of [design.font, design.heading, design.mono] as FontChoice[]) {
    if (font === 'body') continue;
    const name = fontPackage(font);
    importsOf(font).forEach((spec) => imports.add(spec));
    if (name) packages.add(name);
    else if (typeof font === 'object') own.push(font.name);
  }
  return { packages: [...packages], imports: [...imports], own };
}

/** The CSS the command writes, as it would read in the project. */
export function cssFor(design: DesignerState['committed'], code: string): string {
  const header = [
    'Theme for @billy_mcdowell/shadcn-web-components',
    `Code: ${code}`,
    `Change it: ${siteUrl}theme/?code=${code}`,
  ].join('\n');
  return themeCss(design, { header, imports: fontsOf(design).imports });
}

/** Use this theme: the command to run, the CSS it writes, and what it will do to the project. */
export class CommandDialog extends LitElement {
  static properties = { state: { attribute: false }, open: { type: Boolean }, manager: { state: true }, copied: { state: true }, tab: { state: true } };
  state!: DesignerState;
  open = false;
  protected manager: Manager = remembered();
  protected copied = '';
  protected tab = 'command';
  private timer = 0;

  static styles = css`
    :host {
      display: contents;
    }
    shadcn-dialog-content::part(content) {
      inline-size: min(40rem, calc(100vw - 2rem));
      max-inline-size: none;
      /* Never taller than the window: the code scrolls inside, and the buttons stay in view. */
      max-block-size: calc(100dvh - 2rem);
      overflow-y: auto;
    }
    .scroll {
      max-block-size: max(8rem, calc(100dvh - 17rem));
      overflow-y: auto;
    }
    .pane {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-3);
      padding-block-start: var(--spacing-3);
      min-inline-size: 0;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-2);
      justify-content: space-between;
    }
    .row p {
      flex: 1 1 12rem;
    }
    /* Both tabs: the copy button is at the end of the line, also when the text wraps above it. */
    .row shadcn-button {
      margin-inline-start: auto;
    }
    shadcn-code-block {
      min-inline-size: 0;
    }
    /* The dialog fits the window: only the code scrolls, and the copy button stays below it. */
    shadcn-code-block-content.css {
      max-block-size: max(8rem, calc(100dvh - 22rem));
    }
    h4 {
      margin: 0;
      font-size: var(--font-size-sm);
    }
    ul {
      margin: 0;
      padding-inline-start: var(--spacing-5);
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      font-size: var(--font-size-sm);
    }
    code {
      font-family: var(--font-mono);
      font-size: 0.9em;
    }
    p {
      margin: 0;
      font-size: var(--font-size-sm);
      color: var(--muted-foreground);
    }
  `;

  /** The CSS names the weights of a font, which are known once it has loaded. */
  private readonly sync = () => this.requestUpdate();

  override connectedCallback(): void {
    super.connectedCallback();
    fontEvents.addEventListener('ready', this.sync);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    fontEvents.removeEventListener('ready', this.sync);
  }

  private choose(manager: Manager): void {
    this.manager = manager;
    try {
      localStorage.setItem(storeKey, manager);
    } catch {
      // Remembering is a courtesy.
    }
  }

  private async copy(what: string, text: string, said: string): Promise<void> {
    this.state.clearTry();
    const done = await copyText(text);
    this.copied = done ? what : '';
    this.state.announce(done ? said : 'Copy failed. Select the text and copy it yourself.');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => (this.copied = ''), 2000);
  }

  private changes() {
    const design = this.state.committed;
    const { packages, own } = fontsOf(design);
    const hand = this.state.handSet();
    return html`<ul>
      <li>It finds your project: <code>package.json</code>, your package manager, your framework and the file where your styles start.</li>
      <li>
        It installs what is missing with your package manager: <code>${library}</code>${packages.length
          ? html` and ${packages.map((name, index) => html`${index ? ', ' : ''}<code>${name}</code>`)}`
          : nothing}. ${packages.length ? '' : 'Your design needs no font package.'}
      </li>
      <li>
        It writes one file, <code>shadcn-theme.css</code>, next to your main stylesheet: ${design.radius}rem radius${hand ? `, ${hand} colors you set by hand` : ''} and every color token for light and dark. It also writes the library's <code>tokens.css</code> there if nothing in your project imports it yet.
      </li>
      <li>It adds one import line for that file, straight after <code>tokens.css</code> where you import it, so the theme wins.</li>
      <li>It tells you what it did, file by file. Nothing else in your project changes.</li>
    </ul>
    <h4>What is left to you</h4>
    <ul>
      <li>Dark mode: put the class <code>dark</code>, or <code>data-theme="dark"</code>, on an element to turn it and everything in it dark.</li>
      ${own.length ? html`<li>${own.map((name, index) => html`${index ? ', ' : ''}<strong>${name}</strong>`)}: not on Fontsource, so the command does not install it. Add its font files and an <code>@font-face</code> yourself.</li>` : nothing}
    </ul>
    <p>Running it again replaces that file and changes nothing else. If you edited the file, it asks first. Add <code>--dry-run</code> to see what it would do without changing anything.</p>`;
  }

  override render() {
    const { code, committed } = this.state;
    const command = commandFor(this.manager, code);
    const css = cssFor(committed, code);
    const said = (what: string, label: string) => (this.copied === what ? 'Copied' : label);
    return html`<shadcn-dialog .open=${this.open} @dialog-open-change=${(event: CustomEvent<{ open: boolean }>) => {
      if (event.target === event.currentTarget) this.open = event.detail.open;
    }}>
      <shadcn-dialog-content>
        <shadcn-dialog-header>
          <shadcn-dialog-title>Use this theme</shadcn-dialog-title>
          <shadcn-dialog-description>Run the command in your project, or copy the CSS.</shadcn-dialog-description>
        </shadcn-dialog-header>
        <shadcn-tabs value=${this.tab} @tabs-value-change=${(event: CustomEvent<{ value: string }>) => (this.tab = event.detail.value)}>
          <shadcn-tabs-list aria-label="Ways to take the theme">
            <shadcn-tabs-trigger value="command">Command</shadcn-tabs-trigger>
            <shadcn-tabs-trigger value="css">CSS</shadcn-tabs-trigger>
            <shadcn-tabs-trigger value="changes">What it changes</shadcn-tabs-trigger>
          </shadcn-tabs-list>
          <shadcn-tabs-content value="command">
            <div class="pane">
              <shadcn-toggle-group type="single" variant="outline" size="sm" aria-label="Package manager" value=${this.manager} @toggle-group-value-change=${(event: CustomEvent<{ value?: string }>) => {
                const value = event.detail?.value as Manager | undefined;
                if (value && managers.includes(value)) this.choose(value);
                else event.preventDefault();
              }}>
                ${managers.map((name) => html`<shadcn-toggle-group-item value=${name}>${name}</shadcn-toggle-group-item>`)}
              </shadcn-toggle-group>
              <shadcn-code-block><shadcn-code-block-content language="bash" wrap .code=${command}></shadcn-code-block-content></shadcn-code-block>
              <div class="row">
                <p>Needs Node 20 or newer. It works offline when nothing has to be installed.</p>
                <shadcn-button @click=${() => void this.copy('command', command, 'Command copied')}>${said('command', 'Copy command')}</shadcn-button>
              </div>
            </div>
          </shadcn-tabs-content>
          <shadcn-tabs-content value="css">
            <div class="pane">
              <shadcn-code-block><shadcn-code-block-content class="css" language="css" wrap .code=${css}></shadcn-code-block-content></shadcn-code-block>
              <div class="row">
                <p>The same file the command writes. Paste it after <code>tokens.css</code>.</p>
                <shadcn-button @click=${() => void this.copy('css', css, 'CSS copied')}>${said('css', 'Copy CSS')}</shadcn-button>
              </div>
            </div>
          </shadcn-tabs-content>
          <shadcn-tabs-content value="changes"><div class="pane scroll">${this.changes()}</div></shadcn-tabs-content>
        </shadcn-tabs>
      </shadcn-dialog-content>
    </shadcn-dialog>`;
  }
}
customElements.define('theme-designer-command-dialog', CommandDialog);
