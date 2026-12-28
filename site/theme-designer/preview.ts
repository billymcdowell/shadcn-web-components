import { css, html, LitElement } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { resolveTheme } from './engine.js';
import { fontEvents, isFontReady, loadFont } from './fonts.js';
import { renderPreview } from './preview/index.js';
import type { DesignerState } from './state.js';

/** Which font slot of the design each font variable holds. */
const fontVariables = { 'font-sans': 'font', 'font-heading': 'heading', 'font-mono': 'mono' } as const;

/**
 * The steps of the radius, as tokens.css works them out from `--radius` where it is declared.
 * The box is in a shadow root, which the document's stylesheet does not reach, so it declares them
 * again here or they would keep the radius of the page.
 */
const radiusSteps = {
  '--radius-sm': 'calc(var(--radius) * 0.6)',
  '--radius-md': 'calc(var(--radius) * 0.8)',
  '--radius-lg': 'var(--radius)',
  '--radius-xl': 'calc(var(--radius) * 1.4)',
  '--radius-2xl': 'calc(var(--radius) * 1.8)',
  '--radius-3xl': 'calc(var(--radius) * 2.2)',
  '--radius-4xl': 'calc(var(--radius) * 2.6)',
};

/**
 * The preview box. The tokens of the design are set on the box as custom properties, so the
 * library's components inside, and the menus and dialogs they open, take the design while
 * the panel around keeps the library's own look. A font shows once it has loaded, so the
 * text never jumps from one face to another.
 */
export class Preview extends LitElement {
  static properties = { state: { attribute: false } };
  state!: DesignerState;

  private readonly applied: Record<string, string> = {};
  private fontsDrawn = '{}';
  private readonly sync = () => this.requestUpdate();

  static styles = css`
    :host {
      display: block;
      min-block-size: 0;
    }
    .frame {
      block-size: 100%;
      border: 1px solid var(--border);
      border-radius: var(--radius-xl);
      overflow: hidden;
      background: var(--muted);
    }
    .box {
      /* The containing block of every absolutely placed piece in the preview, so none of them reaches the document. */
      position: relative;
      block-size: 100%;
      overflow: auto;
      background: var(--background);
      color: var(--foreground);
      font-family: var(--font-sans);
      overscroll-behavior: contain;
    }
    .box:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: -2px;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.state.addEventListener('change', this.sync);
    fontEvents.addEventListener('ready', this.sync);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.state.removeEventListener('change', this.sync);
    fontEvents.removeEventListener('ready', this.sync);
  }

  /** The custom properties the box holds for a mode. */
  variables(): Record<string, string> {
    const design = this.state.shown;
    const theme = resolveTheme(design);
    const vars: Record<string, string> = { ...radiusSteps };
    for (const [name, value] of Object.entries({ ...theme.shared, ...theme[this.state.mode] })) {
      if (name in fontVariables) continue;
      vars[`--${name}`] = value;
    }
    for (const [name, slot] of Object.entries(fontVariables)) {
      const value = theme.shared[name];
      const choice = design[slot];
      if (!value || choice === 'body') delete this.applied[name];
      else if (isFontReady(choice)) this.applied[name] = value;
      else void loadFont(choice);
      if (this.applied[name]) vars[`--${name}`] = this.applied[name];
    }
    return vars;
  }

  /**
   * A chart paints its labels on a canvas in the font it finds when it draws, and does not draw
   * again when a font arrives later. A bare requestUpdate() is the chart's own way to say "draw again".
   */
  protected override updated(): void {
    const fonts = JSON.stringify(this.applied);
    if (fonts === this.fontsDrawn) return;
    this.fontsDrawn = fonts;
    for (const chart of this.renderRoot.querySelectorAll('shadcn-chart')) chart.requestUpdate();
  }

  override render() {
    return html`<div class="frame"><div class="box" data-theme=${this.state.mode} style=${styleMap(this.variables())} role="region" aria-label="Preview of the design" tabindex="0">${renderPreview(this.state.tab)}</div></div>`;
  }
}
customElements.define('theme-designer-preview', Preview);
