import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { copyText, shortLink } from './copy.js';
import { icon, type IconName } from './icons.js';
import './pick-color.js';
import './pick-font.js';
import './pick-radius.js';
import './pick-simple.js';
import type { DesignerState } from './state.js';
import './tokens.js';

const mac = /mac|iphone|ipad/i.test(navigator.platform);
const mod = mac ? '⌘' : 'Ctrl';

interface Tool {
  label: string;
  icon: IconName;
  keys: string[];
  act: () => void;
  disabled?: boolean;
  pressed?: boolean;
}

/** The panel: tools on top, the rows, and a footer with the code and the command. */
export class Panel extends LitElement {
  static properties = {
    state: { attribute: false },
    phone: { type: Boolean },
    tokens: { state: true },
    copied: { state: true },
  };
  state!: DesignerState;
  phone = false;
  protected tokens = false;
  protected copied = '';
  private readonly sync = () => this.requestUpdate();
  private timer = 0;

  static styles = css`
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      overflow: hidden;
      border: 1px solid var(--border);
      border-radius: var(--radius-xl);
      background: var(--card);
      color: var(--card-foreground);
      box-shadow: var(--shadow-sm);
    }
    .tools {
      display: flex;
      align-items: center;
      gap: var(--spacing-0-5);
      padding: var(--spacing-2);
      border-block-end: 1px solid var(--border);
    }
    .tools .gap {
      flex: 1;
    }
    shadcn-scroll-area {
      flex: 1;
      min-block-size: 0;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      padding: var(--spacing-2);
    }
    hr {
      inline-size: 100%;
      margin: var(--spacing-1) 0;
      border: 0;
      border-block-start: 1px solid var(--border);
    }
    .all {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--spacing-2);
      inline-size: 100%;
      min-block-size: 3rem;
      padding: var(--spacing-1-5) var(--spacing-3);
      border: 1px solid var(--border);
      border-radius: var(--radius-lg);
      background: transparent;
      color: var(--foreground);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .all:hover {
      background: var(--accent);
    }
    .all:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: 2px;
    }
    .all .text {
      display: flex;
      flex-direction: column;
      line-height: 1.25;
    }
    .all .label {
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
    }
    .all .value {
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
    }
    footer {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      padding: var(--spacing-2);
      border-block-start: 1px solid var(--border);
    }
    .code {
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
      padding-inline-start: var(--spacing-2-5);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      font-family: var(--font-mono);
      font-size: var(--font-size-xs);
    }
    .code output {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      user-select: all;
    }
    .pair {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: var(--spacing-2);
    }
    theme-designer-tokens {
      position: absolute;
      inset: 0;
      z-index: 2;
      transition:
        transform 200ms ease,
        visibility 200ms;
    }
    theme-designer-tokens[hidden-panel] {
      transform: translateX(100%);
      visibility: hidden;
    }
    :host(:dir(rtl)) theme-designer-tokens[hidden-panel] {
      transform: translateX(-100%);
    }
    @media (prefers-reduced-motion: reduce) {
      theme-designer-tokens {
        transition: none;
      }
    }
    @media (max-width: 48rem) {
      :host {
        border-radius: var(--radius-xl);
      }
      shadcn-scroll-area {
        flex: none;
      }
      .rows {
        flex-direction: row;
        align-items: stretch;
        inline-size: max-content;
        padding: var(--spacing-2);
      }
      .rows > hr {
        inline-size: 1px;
        block-size: auto;
        margin: 0 var(--spacing-1);
        border: 0;
        border-inline-start: 1px solid var(--border);
      }
      .all {
        inline-size: auto;
        min-inline-size: 8.5rem;
        background: var(--card);
      }
      .tools {
        padding: var(--spacing-1-5);
      }
      footer {
        flex-direction: row;
        align-items: center;
      }
      .code {
        flex: 1;
        min-inline-size: 0;
      }
      .pair {
        display: flex;
      }
      theme-designer-tokens {
        position: fixed;
      }
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.state.addEventListener('change', this.sync);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.state.removeEventListener('change', this.sync);
    window.clearTimeout(this.timer);
  }

  /** Opens the nested panel from outside: the shortcut for it, and tests. */
  showTokens(open = true): void {
    this.tokens = open;
    if (!open) void this.updateComplete.then(() => (this.renderRoot.querySelector('.all') as HTMLElement | null)?.focus());
  }

  private tool({ label, icon: name, keys, act, disabled, pressed }: Tool): TemplateResult {
    return html`<shadcn-tooltip>
      <shadcn-tooltip-trigger>
        <shadcn-button size="icon" variant="ghost" aria-label=${label} ?disabled=${disabled} aria-pressed=${pressed === undefined ? nothing : String(pressed)} @click=${act}>${icon(name)}</shadcn-button>
      </shadcn-tooltip-trigger>
      <shadcn-tooltip-content>${label}${keys.length ? html` <shadcn-kbd-group>${keys.map((key) => html`<shadcn-kbd>${key}</shadcn-kbd>`)}</shadcn-kbd-group>` : nothing}</shadcn-tooltip-content>
    </shadcn-tooltip>`;
  }

  private async copy(what: 'code' | 'link'): Promise<void> {
    // What is copied is the committed design: the preview goes back to it, so what you see is what you copied.
    this.state.clearTry();
    const text = what === 'code' ? this.state.code : shortLink(this.state.code);
    const done = await copyText(text);
    this.copied = done ? what : '';
    this.state.announce(done ? (what === 'code' ? 'Code copied' : 'Link copied') : 'Copy failed. Select the code and copy it yourself.');
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => (this.copied = ''), 2000);
  }

  override render() {
    const state = this.state;
    const dark = state.mode === 'dark';
    const hand = state.handSet();
    const shared = { state, phone: this.phone };
    return html`<div class="tools" role="toolbar" aria-label="Design tools">
        ${this.tool({ label: 'Undo', icon: 'undo', keys: [mod, 'Z'], act: () => this.dispatch('undo'), disabled: !state.canUndo })}
        ${this.tool({ label: 'Redo', icon: 'redo', keys: ['⇧', mod, 'Z'], act: () => this.dispatch('redo'), disabled: !state.canRedo })}
        ${this.tool({ label: 'Shuffle', icon: 'shuffle', keys: ['R'], act: () => this.dispatch('shuffle') })}
        <span class="gap"></span>
        ${this.tool({ label: dark ? 'Preview in light' : 'Preview in dark', icon: dark ? 'sun' : 'moon', keys: ['D'], act: () => this.dispatch('mode') })}
        ${this.tool({ label: 'Open a code or paste CSS', icon: 'open', keys: ['O'], act: () => this.dispatch('open') })}
        ${this.tool({ label: 'Reset', icon: 'reset', keys: ['⇧', 'R'], act: () => this.dispatch('reset') })}
      </div>
      <shadcn-scroll-area aria-label="Design">
        <div class="rows">
          <theme-designer-gray-row .state=${shared.state} .phone=${shared.phone}></theme-designer-gray-row>
          <theme-designer-brand-row .state=${shared.state} .phone=${shared.phone}></theme-designer-brand-row>
          <theme-designer-chart-row .state=${shared.state} .phone=${shared.phone}></theme-designer-chart-row>
          <hr />
          <theme-designer-font-row .field=${'heading'} .state=${shared.state} .phone=${shared.phone}></theme-designer-font-row>
          <theme-designer-font-row .field=${'font'} .state=${shared.state} .phone=${shared.phone}></theme-designer-font-row>
          <theme-designer-font-row .field=${'mono'} .state=${shared.state} .phone=${shared.phone}></theme-designer-font-row>
          <hr />
          <theme-designer-radius-row .state=${shared.state} .phone=${shared.phone}></theme-designer-radius-row>
          <theme-designer-simple-row .kind=${'shadow'} .state=${shared.state} .phone=${shared.phone}></theme-designer-simple-row>
          <theme-designer-simple-row .kind=${'spacing'} .state=${shared.state} .phone=${shared.phone}></theme-designer-simple-row>
          <theme-designer-simple-row .kind=${'highlight'} .state=${shared.state} .phone=${shared.phone}></theme-designer-simple-row>
          <hr />
          <button class="all" type="button" aria-haspopup="true" aria-expanded=${this.tokens ? 'true' : 'false'} @click=${() => this.showTokens()}>
            <span class="text"><span class="label">All colors</span><span class="value">${hand ? `${hand} set by hand` : 'None set by hand'}</span></span>
            ${icon('next')}
          </button>
        </div>
      </shadcn-scroll-area>
      <footer>
        <div class="code">
          <output aria-label="Code of this design" aria-live="off">${state.code}</output>
          <shadcn-button size="sm" variant="ghost" aria-label=${this.copied === 'code' ? 'Code copied' : 'Copy the code'} @click=${() => void this.copy('code')}>${icon(this.copied === 'code' ? 'check' : 'copy')}</shadcn-button>
        </div>
        <div class="pair">
          <shadcn-button variant="outline" @click=${() => void this.copy('link')}>${this.copied === 'link' ? 'Copied' : 'Copy link'}</shadcn-button>
          <shadcn-button @click=${() => this.dispatch('command')}>${icon('terminal')}Use this theme</shadcn-button>
        </div>
      </footer>
      <theme-designer-tokens
        .state=${state}
        .phone=${this.phone}
        ?hidden-panel=${!this.tokens}
        ?inert=${!this.tokens}
        @back=${() => this.showTokens(false)}
      ></theme-designer-tokens>`;
  }

  private dispatch(name: string): void {
    this.dispatchEvent(new CustomEvent('tool', { detail: name, bubbles: true, composed: true }));
  }
}
customElements.define('theme-designer-panel', Panel);
