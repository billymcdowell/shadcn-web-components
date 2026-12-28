import { css, html, LitElement, nothing } from 'lit';
import { decodeDesign, defaultDesign, normalizeDesign, parseThemeCss, shadcnExtras, type ThemeDesign } from './engine.js';
import { designLines } from './labels.js';
import type { DesignerState } from './state.js';

interface Reading {
  design?: ThemeDesign;
  error?: string;
  /** What it could not carry over, each in a sentence. */
  left: string[];
  source?: string;
}

/** Reads a code, a link, a whole command, a shadcn preset or theme CSS into a design, and says what came out of it. */
export function readInput(text: string): Reading {
  const input = text.trim();
  if (!input) return { left: [] };
  if (/[{}]/.test(input) && /--[\w-]+\s*:/.test(input)) {
    try {
      const { design, ignored, notes } = parseThemeCss(input);
      const left = [...notes];
      if (ignored.length) left.push(`${ignored.length} ${ignored.length === 1 ? 'value was' : 'values were'} left out: ${ignored.slice(0, 6).join(', ')}${ignored.length > 6 ? ', and more' : ''}.`);
      return { design: normalizeDesign({ ...defaultDesign, ...design }), left, source: 'Theme CSS' };
    } catch (error) {
      return { left: [], error: error instanceof Error ? error.message : 'That CSS could not be read.' };
    }
  }
  try {
    const design = decodeDesign(input);
    const extras = shadcnExtras(input);
    return {
      design,
      left: extras.map((extra) => `${extra} is not part of a theme here, so it is left out.`),
      source: /(?<![0-9A-Za-z])w\d[0-9A-Za-z]*/.test(input) ? 'A code from this designer' : 'A code from ui.shadcn.com',
    };
  } catch (error) {
    return { left: [], error: error instanceof Error ? error.message : 'That could not be read.' };
  }
}

/** Open a code or paste CSS. */
export class OpenDialog extends LitElement {
  static properties = { state: { attribute: false }, open: { type: Boolean }, text: { state: true } };
  state!: DesignerState;
  open = false;
  protected text = '';

  static styles = css`
    :host {
      display: contents;
    }
    .pane {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-3);
      padding-block: var(--spacing-3);
    }
    .read {
      min-block-size: 4rem;
      font-size: var(--font-size-sm);
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: var(--spacing-1) var(--spacing-3);
      margin: var(--spacing-1) 0 0;
    }
    dt {
      color: var(--muted-foreground);
    }
    dd {
      margin: 0;
    }
    p {
      margin: 0;
    }
    ul {
      margin: var(--spacing-1) 0 0;
      padding-inline-start: var(--spacing-5);
      color: var(--muted-foreground);
    }
    .error {
      color: var(--destructive);
    }
    .hint {
      color: var(--muted-foreground);
    }
  `;

  private close(): void {
    this.open = false;
    this.text = '';
  }

  private apply(design: ThemeDesign): void {
    this.state.load(design);
    this.state.announce('Design applied. Undo goes back to the one before.');
    this.close();
  }

  override render() {
    const reading = readInput(this.text);
    return html`<shadcn-dialog .open=${this.open} @dialog-open-change=${(event: CustomEvent<{ open: boolean }>) => {
      if (event.target !== event.currentTarget) return;
      this.open = event.detail.open;
      if (!event.detail.open) this.text = '';
    }}>
      <shadcn-dialog-content>
        <shadcn-dialog-header>
          <shadcn-dialog-title>Open a code or paste CSS</shadcn-dialog-title>
          <shadcn-dialog-description>A code from this designer or from ui.shadcn.com, a link, the whole command, or the theme CSS of ui.shadcn.com or tweakcn.</shadcn-dialog-description>
        </shadcn-dialog-header>
        <div class="pane">
          <shadcn-textarea
            aria-label="Code, link, command or CSS"
            placeholder="w1… or b27GcrRo or :root { --primary: … }"
            rows="6"
            spellcheck="false"
            autofocus
            .value=${this.text}
            @input=${(event: Event) => (this.text = (event.target as HTMLTextAreaElement).value)}
          ></shadcn-textarea>
          <div class="read" role="status" aria-live="polite">
            ${reading.error
              ? html`<p class="error">${reading.error}</p>`
              : reading.design
                ? html`<p>${reading.source} read. This is what it gives:</p>
                    <dl>${designLines(reading.design).map((line) => html`<dt>${line.label}</dt><dd>${line.value}</dd>`)}</dl>
                    ${reading.left.length ? html`<p class="hint">Not carried over:</p><ul>${reading.left.map((line) => html`<li>${line}</li>`)}</ul>` : nothing}`
                : html`<p class="hint">Nothing is changed until you apply it, and undo brings back what you have now.</p>`}
          </div>
        </div>
        <shadcn-dialog-footer>
          <shadcn-button variant="outline" @click=${() => this.close()}>Cancel</shadcn-button>
          <shadcn-button ?disabled=${!reading.design} @click=${() => reading.design && this.apply(reading.design)}>Apply</shadcn-button>
        </shadcn-dialog-footer>
      </shadcn-dialog-content>
    </shadcn-dialog>`;
  }
}
customElements.define('theme-designer-open-dialog', OpenDialog);
