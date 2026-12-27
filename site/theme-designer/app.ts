import { css, html, LitElement, nothing } from 'lit';
import { toast } from '../../src/index.js';
import '../../src/index.js';
import './command-dialog.js';
import type { CommandDialog } from './command-dialog.js';
import { decodeDesign, defaultDesign, encodeDesign, type ThemeDesign } from './engine.js';
import { icon } from './icons.js';
import { designLines } from './labels.js';
import './open-dialog.js';
import type { OpenDialog } from './open-dialog.js';
import './panel.js';
import type { Panel } from './panel.js';
import './preview.js';
import { DesignerState, type CommitDetail, type PreviewTabId } from './state.js';
import { codeInAddress, writeAddress } from './url.js';
import { previewTabs } from './preview/index.js';

const phoneQuery = '(max-width: 48rem)';

/** Names of the rows that differ between two designs. */
function changedRows(from: ThemeDesign, to: ThemeDesign): string {
  const before = designLines(from);
  const names = designLines(to)
    .filter((line, index) => before[index]?.label !== line.label || before[index]?.value !== line.value)
    .map((line) => line.label.toLowerCase());
  return names.length ? names.join(', ') : 'the last change';
}

/**
 * The theme designer. `code` is the code of the design: set it from the address or the
 * story's arguments. `code-change` fires when the person commits a design, with the new code.
 */
export class Designer extends LitElement {
  static readonly tag = 'theme-designer-app';

  static properties = {
    code: {},
    phone: { state: true },
    commandOpen: { state: true },
    openOpen: { state: true },
  };

  code = '';
  protected phone = window.matchMedia(phoneQuery).matches;
  protected commandOpen = false;
  protected openOpen = false;

  readonly state = new DesignerState();
  /** Codes this page sent out and has not yet seen come back through `code`. */
  private readonly sent: string[] = [];
  private started = false;
  private applying = false;
  private readonly media = window.matchMedia(phoneQuery);

  static styles = css`
    :host {
      /* The page is exactly one window high. Hidden pieces placed with position: absolute (screen reader text, inputs of sliders) must never make the document taller. */
      position: relative;
      overflow: clip;
      display: block;
      block-size: 100dvh;
      box-sizing: border-box;
      background: var(--background);
      color: var(--foreground);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
    }
    .app {
      display: grid;
      grid-template-columns: 20rem minmax(0, 1fr);
      gap: var(--spacing-3);
      block-size: 100%;
      box-sizing: border-box;
      padding: var(--spacing-3);
    }
    theme-designer-panel {
      min-block-size: 0;
    }
    .stage {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      min-inline-size: 0;
      min-block-size: 0;
    }
    .bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--spacing-2);
    }
    .bar .gap {
      flex: 1;
    }
    theme-designer-preview {
      flex: 1;
    }
    a.link {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: var(--spacing-1-5);
      min-block-size: 2rem;
      padding-inline: var(--spacing-2-5);
      border-radius: var(--radius-md);
      color: var(--foreground);
      font-size: var(--font-size-sm);
      text-decoration: none;
    }
    a.link:hover {
      background: var(--accent);
    }
    a.link:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: 2px;
    }
    shadcn-alert {
      flex-shrink: 0;
    }
    @media (max-width: 48rem) {
      .bar {
        flex-wrap: nowrap;
      }
      .bar shadcn-tabs {
        min-inline-size: 0;
        overflow-x: auto;
      }
      /* Narrow: the link is an icon, and keeps its name for a screen reader and a long press. */
      a.link {
        flex-shrink: 0;
        inline-size: 2.25rem;
        block-size: 2.25rem;
        justify-content: center;
        padding: 0;
        border: 1px solid var(--border);
      }
      a.link .name {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .app {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
        padding: var(--spacing-2);
        gap: var(--spacing-2);
      }
      .stage {
        order: -1;
      }
      theme-designer-panel {
        max-block-size: 50dvh;
      }
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    const state = this.state;
    state.addEventListener('change', this.sync);
    state.addEventListener('commit', this.committed as EventListener);
    state.addEventListener('announce', this.announced as EventListener);
    window.addEventListener('keydown', this.keydown, true);
    window.addEventListener('popstate', this.popstate);
    this.media.addEventListener('change', this.resized);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    const state = this.state;
    state.removeEventListener('change', this.sync);
    state.removeEventListener('commit', this.committed as EventListener);
    state.removeEventListener('announce', this.announced as EventListener);
    window.removeEventListener('keydown', this.keydown, true);
    window.removeEventListener('popstate', this.popstate);
    this.media.removeEventListener('change', this.resized);
  }

  private readonly sync = () => this.requestUpdate();
  private readonly resized = () => (this.phone = this.media.matches);
  private readonly announced = (event: CustomEvent<string>) => void toast(event.detail);

  protected override willUpdate(changed: Map<string, unknown>): void {
    if (!changed.has('code') && this.started) return;
    const code = this.code ?? '';
    if (!this.started) {
      this.started = true;
      this.arrive(code, true);
      return;
    }
    const echo = this.sent.indexOf(code);
    if (echo >= 0) {
      this.sent.splice(0, echo + 1);
      return;
    }
    this.arrive(code, false);
  }

  /** A code that came from outside: the address at the start, Back or Forward, or the Controls panel. */
  private arrive(code: string, first: boolean): void {
    this.applying = true;
    try {
      if (!code) {
        if (first) this.state.adopt(defaultDesign);
        else this.state.load(defaultDesign);
        return;
      }
      const design = decodeDesign(code);
      if (encodeDesign(design) === this.state.code) return;
      if (first) this.state.adopt(design);
      else this.state.load(design);
    } catch (error) {
      this.state.fail(error instanceof Error ? error.message : 'The code could not be read.', first);
    } finally {
      this.applying = false;
    }
  }

  private readonly committed = (event: CustomEvent<CommitDetail>) => {
    const { code, kind } = event.detail;
    this.sent.push(code);
    if (this.sent.length > 20) this.sent.shift();
    // Back and Forward already moved the address; a code that came in through it is not written again.
    if (!this.applying) writeAddress(code, kind === 'undo' || kind === 'redo');
    this.dispatchEvent(new CustomEvent('code-change', { detail: code, bubbles: true, composed: true }));
  };

  private readonly popstate = () => {
    const code = codeInAddress() ?? '';
    if (code !== this.state.code) this.arrive(code, false);
  };

  private tool(name: string): void {
    const state = this.state;
    const before = state.committed;
    if (name === 'undo' && state.undo()) state.announce(`Undid ${changedRows(state.committed, before)}.`);
    else if (name === 'redo' && state.redo()) state.announce(`Redid ${changedRows(before, state.committed)}.`);
    else if (name === 'shuffle') {
      if (state.shuffle()) {
        const locked = [...state.locks];
        state.announce(`Shuffled.${locked.length ? ` Kept: ${locked.join(', ')}.` : ''} Undo goes back.`);
      }
    } else if (name === 'reset') {
      if (state.reset()) state.announce('Back to the default design. Undo brings yours back.');
    } else if (name === 'mode') state.setMode(state.mode === 'dark' ? 'light' : 'dark');
    else if (name === 'open') this.openDialog('open');
    else if (name === 'command') this.openDialog('command');
  }

  /** Opens a dialog from the page. */
  openDialog(which: 'open' | 'command'): void {
    this.state.clearTry();
    if (which === 'open') this.openOpen = true;
    else this.commandOpen = true;
  }

  private readonly keydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.isComposing || event.repeat) return;
    const path = event.composedPath();
    const target = path[0] as HTMLElement | undefined;
    const typing = target instanceof HTMLElement && (/^(input|textarea|select)$/i.test(target.localName) || target.isContentEditable);
    const inLayer = path.some((node) => node instanceof HTMLElement && /^shadcn-(popover|dropdown-menu|dialog|tooltip)-content$/.test(node.localName));
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    let handled = true;
    if (mod) {
      if (typing || inLayer || (key !== 'z' && !(key === 'y' && event.ctrlKey))) return;
      this.tool(key === 'y' || event.shiftKey ? 'redo' : 'undo');
    } else if (typing || inLayer || event.ctrlKey || event.metaKey) {
      return;
    } else if (event.key === 'R') this.tool('reset');
    else if (key === 'r') this.tool('shuffle');
    else if (key === 'd') this.tool('mode');
    else if (key === 'o') this.tool('open');
    else handled = false;
    if (handled) {
      event.preventDefault();
      // Storybook listens too, and gives `D` to its own panel.
      event.stopPropagation();
    }
  };

  private get framed(): boolean {
    return window.parent !== window;
  }

  render() {
    const state = this.state;
    const standalone = new URL(`iframe.html?id=theme-designer--designer&viewMode=story&args=theme:${state.code}`, location.href).href;
    const docs = new URL(`./?path=/story/theme-designer--designer&args=theme:${state.code}`, location.href).href;
    return html`<shadcn-tooltip-provider>
        <div class="app">
          <theme-designer-panel .state=${state} .phone=${this.phone} @tool=${(event: CustomEvent<string>) => this.tool(event.detail)}></theme-designer-panel>
          <div class="stage">
            ${state.problem
              ? html`<shadcn-alert variant="destructive" role="alert"><shadcn-alert-title>That code did not work</shadcn-alert-title><shadcn-alert-description>${state.problem} The default design is shown instead.</shadcn-alert-description></shadcn-alert>`
              : nothing}
            <div class="bar">
              <shadcn-tabs value=${state.tab} @tabs-value-change=${(event: CustomEvent<{ value: string }>) => state.setTab(event.detail.value as PreviewTabId)}>
                <shadcn-tabs-list aria-label="What to preview">
                  ${previewTabs.map((tab) => html`<shadcn-tabs-trigger value=${tab.id}>${tab.title}</shadcn-tabs-trigger>`)}
                </shadcn-tabs-list>
              </shadcn-tabs>
              <span class="gap"></span>
              ${this.framed
                ? html`<a class="link" href=${standalone} target="_blank" rel="noreferrer" title="Open on its own page">${icon('external')}<span class="name">Open on its own page</span></a>`
                : html`<a class="link" href=${docs} title="Back to the docs">${icon('back')}<span class="name">Back to the docs</span></a>`}
            </div>
            <theme-designer-preview .state=${state}></theme-designer-preview>
          </div>
        </div>
        <theme-designer-command-dialog .state=${state} .open=${this.commandOpen} @dialog-open-change=${(event: CustomEvent<{ open: boolean }>) => (this.commandOpen = event.detail.open)}></theme-designer-command-dialog>
        <theme-designer-open-dialog .state=${state} .open=${this.openOpen} @dialog-open-change=${(event: CustomEvent<{ open: boolean }>) => (this.openOpen = event.detail.open)}></theme-designer-open-dialog>
        <shadcn-toaster position=${this.phone ? 'top-center' : 'bottom-right'}></shadcn-toaster>
      </shadcn-tooltip-provider>`;
  }

  get panel(): Panel | null {
    return this.renderRoot.querySelector('theme-designer-panel');
  }

  get commandDialog(): CommandDialog | null {
    return this.renderRoot.querySelector('theme-designer-command-dialog');
  }

  get openDialogElement(): OpenDialog | null {
    return this.renderRoot.querySelector('theme-designer-open-dialog');
  }
}
customElements.define(Designer.tag, Designer);
