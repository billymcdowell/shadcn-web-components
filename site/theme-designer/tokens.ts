import { css, html, LitElement, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { colorTokens, resolveTheme, toHex, type TokenName } from './engine.js';
import { icon } from './icons.js';
import './own-color.js';
import type { DesignerState, Mode } from './state.js';
import { warn } from './words.js';

const hex = (color: string): string => {
  try {
    return toHex(color);
  } catch {
    return color;
  }
};

/** All colors: every token of the theme, in groups, for the mode being edited. */
export class Tokens extends LitElement {
  static properties = { state: { attribute: false }, phone: { type: Boolean }, openToken: { state: true } };
  state!: DesignerState;
  phone = false;
  protected openToken = '';
  private readonly sync = () => this.requestUpdate();

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      block-size: 100%;
      background: var(--card);
    }
    header {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      padding: var(--spacing-3);
      border-block-end: 1px solid var(--border);
    }
    h2 {
      flex: 1;
      margin: 0;
      font-size: var(--font-size-base);
      font-weight: var(--font-semibold);
    }
    shadcn-scroll-area {
      flex: 1;
      min-block-size: 0;
    }
    .list {
      padding: var(--spacing-3);
      /* The scroll area measures its content, and a name that does not wrap would widen it. */
      contain: inline-size;
    }
    h3 {
      margin: var(--spacing-3) 0 var(--spacing-1-5);
      font-size: var(--font-size-xs);
      font-weight: var(--font-medium);
      text-transform: uppercase;
      letter-spacing: var(--tracking-wide, 0.025em);
      color: var(--muted-foreground);
    }
    h3:first-child {
      margin-block-start: 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    li {
      position: relative;
    }
    .token {
      display: flex;
      align-items: center;
      gap: var(--spacing-2-5);
      inline-size: 100%;
      min-block-size: 2.5rem;
      padding: var(--spacing-1) var(--spacing-8) var(--spacing-1) var(--spacing-2);
      border: 0;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--foreground);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .token:hover,
    .token[aria-expanded='true'] {
      background: var(--accent);
    }
    .token:focus-visible,
    .reset:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: -2px;
    }
    .swatch {
      flex-shrink: 0;
      inline-size: 1.5rem;
      block-size: 1.5rem;
      border-radius: var(--radius-sm);
      background-image: repeating-conic-gradient(var(--muted) 0 25%, var(--background) 0 50%);
      background-size: 8px 8px;
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--foreground) 20%, transparent);
      overflow: hidden;
    }
    .swatch > span {
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }
    .names {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      flex: 1;
      line-height: 1.25;
    }
    .name {
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
    }
    .hand {
      display: inline-block;
      inline-size: 0.4rem;
      block-size: 0.4rem;
      margin-inline-start: var(--spacing-1-5);
      border-radius: 50%;
      background: var(--foreground);
      vertical-align: middle;
    }
    .desc,
    .code {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
    }
    .code {
      font-family: var(--font-mono);
    }
    .reset {
      position: absolute;
      inset-block-start: 50%;
      inset-inline-end: var(--spacing-1);
      display: grid;
      place-items: center;
      inline-size: 1.75rem;
      block-size: 1.75rem;
      margin-block-start: -0.875rem;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--muted-foreground);
      cursor: pointer;
    }
    .reset:hover {
      background: var(--background);
      color: var(--foreground);
    }
    .warn {
      margin: 0 0 var(--spacing-1) calc(var(--spacing-2) + 1.5rem + var(--spacing-2-5));
      font-size: var(--font-size-xs);
      color: var(--destructive);
    }
    .picker {
      inline-size: 18rem;
      max-inline-size: 100%;
      padding: var(--spacing-3);
    }
    shadcn-popover-content::part(content) {
      padding: 0;
    }
    @media (max-width: 48rem) {
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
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
  }

  private back(): void {
    this.dispatchEvent(new Event('back', { bubbles: true, composed: true }));
  }

  private partner(name: TokenName): { text: TokenName; surface: TokenName } | null {
    const token = colorTokens.find((entry) => entry.name === name);
    if (!token || name === 'destructive-foreground') return null;
    if (token.foreground && token.foreground !== 'destructive-foreground') return { surface: name, text: token.foreground as TokenName };
    if (token.surface) return { text: name, surface: token.surface as TokenName };
    return null;
  }

  override render() {
    const mode: Mode = this.state.mode;
    const design = this.state.shown;
    const colors = resolveTheme(design)[mode];
    const byHand = design.colors[mode];
    const groups = [...new Set(colorTokens.map((token) => token.group))];
    return html`<header>
        <shadcn-button size="icon" variant="ghost" aria-label="Back to the design" @click=${() => this.back()}>${icon('back')}</shadcn-button>
        <h2>All colors</h2>
        <shadcn-toggle-group type="single" size="sm" variant="outline" aria-label="Mode to edit" value=${mode} @toggle-group-value-change=${(event: CustomEvent<{ value?: string }>) => {
          const value = event.detail?.value;
          if (value === 'light' || value === 'dark') this.state.setMode(value);
          else event.preventDefault();
        }}>
          <shadcn-toggle-group-item value="light">Light</shadcn-toggle-group-item>
          <shadcn-toggle-group-item value="dark">Dark</shadcn-toggle-group-item>
        </shadcn-toggle-group>
      </header>
      <shadcn-scroll-area aria-label="Colors">
        <div class="list">
          ${groups.map(
            (group) => html`<h3>${group}</h3>
              <ul>
                ${colorTokens
                  .filter((token) => token.group === group)
                  .map((token) => {
                    const name = token.name as TokenName;
                    const color = colors[name] ?? 'transparent';
                    const set = name in byHand;
                    const pair = this.partner(name);
                    const problem = pair ? warn(colors[pair.text] ?? '#000', colors[pair.surface] ?? '#fff', colors.background) : '';
                    const edit = (live: boolean) => (event: CustomEvent<string>) => this.state.setToken(mode, name, event.detail, live);
                    return html`<li>
                      <shadcn-popover .open=${this.openToken === name} @popover-open-change=${(event: CustomEvent<{ open: boolean }>) => {
                        if (event.target !== event.currentTarget) return;
                        this.openToken = event.detail.open ? name : this.openToken === name ? '' : this.openToken;
                      }}>
                        <shadcn-popover-trigger>
                          <button class="token" type="button" aria-label=${`${name}, ${hex(color)}${set ? ', set by hand' : ''}. Edit`}>
                            <span class="swatch"><span style=${styleMap({ background: color })}></span></span>
                            <span class="names">
                              <span class="name">${name}${set ? html`<span class="hand" title="Set by hand"></span>` : nothing}</span>
                              <span class="desc">${token.description}</span>
                            </span>
                            <span class="code">${hex(color)}</span>
                          </button>
                        </shadcn-popover-trigger>
                        <shadcn-popover-content side=${this.phone ? 'top' : 'right'} align="start" side-offset="10" collision-padding="8">
                          <div class="picker">
                            <theme-designer-own-color
                              label=${`${name} in ${mode} mode`}
                              .value=${color}
                              alpha
                              open
                              @color-try=${edit(true)}
                              @color-drag=${edit(true)}
                              @color-commit=${edit(false)}
                            ></theme-designer-own-color>
                          </div>
                        </shadcn-popover-content>
                      </shadcn-popover>
                      ${set
                        ? html`<button class="reset" type="button" aria-label=${`Put ${name} back`} title="Put it back" @click=${() => this.state.setToken(mode, name, null)}>${icon('reset')}</button>`
                        : nothing}
                      ${problem ? html`<p class="warn">${problem}</p>` : nothing}
                    </li>`;
                  })}
              </ul>`,
          )}
        </div>
      </shadcn-scroll-area>`;
  }
}
customElements.define('theme-designer-tokens', Tokens);
