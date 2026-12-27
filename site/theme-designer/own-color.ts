import { css, html, LitElement, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import './color-picker.js';
import { icon } from './icons.js';
import { normalizeColor, toHex } from './engine.js';

interface EyeDropperLike {
  open(): Promise<{ sRGBHex: string }>;
}

const hasEyeDropper = () => 'EyeDropper' in window;

/** What the field shows for a color: hex, or the oklch text a design keeps for one typed that way. */
function shown(color: string | null): string {
  if (!color) return '';
  if (/^oklch\(/i.test(color)) return color;
  try {
    return toHex(color);
  } catch {
    return color;
  }
}

/**
 * Your own color: a swatch, a field that reads hex, rgb(), hsl() and oklch(), an eyedropper where the
 * browser has one, and the visual picker under it. `color-try` fires for a color that was typed and
 * reads, `color-drag` while the picker moves, and `color-commit` when one is settled on.
 */
export class OwnColor extends LitElement {
  static properties = {
    value: {},
    label: {},
    placeholder: {},
    words: {},
    alpha: { type: Boolean },
    open: { type: Boolean },
    text: { state: true },
    error: { state: true },
  };

  value: string | null = null;
  label = 'Your own color';
  placeholder = '#0057ff';
  /** A sentence under the field, such as what the text on this color looks like. */
  words = '';
  alpha = false;
  open = false;
  protected text = '';
  protected error = '';
  private editing = false;

  static styles = css`
    :host {
      display: block;
    }
    .line {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
    }
    .swatch {
      flex-shrink: 0;
      inline-size: 2.25rem;
      block-size: 2.25rem;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: repeating-conic-gradient(var(--muted) 0 25%, var(--background) 0 50%) 0 0 / 8px 8px;
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--foreground) 20%, transparent);
      cursor: pointer;
      overflow: hidden;
    }
    .swatch > span {
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }
    .swatch:focus-visible,
    .dropper:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: 2px;
    }
    .line shadcn-input {
      flex: 1;
      min-width: 0;
      font-family: var(--font-mono);
    }
    .dropper {
      display: grid;
      place-items: center;
      flex-shrink: 0;
      inline-size: 2.25rem;
      block-size: 2.25rem;
      padding: 0;
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--foreground);
      cursor: pointer;
    }
    .dropper:hover {
      background: var(--accent);
    }
    .picker {
      margin-block-start: var(--spacing-3);
    }
    shadcn-field-description,
    shadcn-field-error {
      margin-block-start: var(--spacing-1);
    }
  `;

  protected override willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('value') && !this.editing) {
      this.text = shown(this.value);
      this.error = '';
    }
  }

  private fire(name: 'color-try' | 'color-drag' | 'color-commit', color: string): void {
    this.dispatchEvent(new CustomEvent<string>(name, { detail: color, bubbles: true, composed: true }));
  }

  private typed(event: Event): void {
    this.editing = true;
    this.text = (event.target as HTMLInputElement).value;
    const color = normalizeColor(this.text);
    this.error = '';
    if (color) this.fire('color-try', color);
  }

  private settled(event: Event): void {
    this.editing = false;
    this.text = (event.target as HTMLInputElement).value;
    if (!this.text.trim()) {
      this.error = '';
      return;
    }
    const color = normalizeColor(this.text);
    if (!color) {
      this.error = 'That is not a color. Try #0057ff, rgb(0 87 255), hsl(220 100% 50%) or oklch(0.55 0.25 260).';
      return;
    }
    this.error = '';
    this.text = shown(color);
    this.fire('color-commit', color);
  }

  private async pick(): Promise<void> {
    const Dropper = (window as unknown as { EyeDropper: new () => EyeDropperLike }).EyeDropper;
    try {
      const { sRGBHex } = await new Dropper().open();
      this.fire('color-commit', sRGBHex.toLowerCase());
    } catch {
      // Closed without picking.
    }
  }

  override render() {
    const color = this.value && normalizeColor(this.value) ? this.value : null;
    return html`<shadcn-field>
      <shadcn-field-label for="field">${this.label}</shadcn-field-label>
      <div class="line">
        <button
          class="swatch"
          type="button"
          aria-label=${this.open ? 'Hide the color picker' : 'Show the color picker'}
          aria-expanded=${this.open ? 'true' : 'false'}
          aria-controls=${this.open ? 'picker' : nothing}
          @click=${() => (this.open = !this.open)}
        ><span style=${styleMap({ background: color ?? 'transparent' })}></span></button>
        <shadcn-input id="field" aria-label=${this.label} spellcheck="false" autocomplete="off" autocapitalize="off" .value=${this.text} placeholder=${this.placeholder} ?error=${Boolean(this.error)} aria-invalid=${this.error ? 'true' : 'false'} @input=${this.typed} @change=${this.settled}></shadcn-input>
        ${hasEyeDropper() ? html`<button class="dropper" type="button" aria-label="Pick a color from the screen" title="Pick a color from the screen" @click=${this.pick}>${icon('dropper')}</button>` : nothing}
      </div>
      ${this.error ? html`<shadcn-field-error role="alert">${this.error}</shadcn-field-error>` : nothing}
      ${this.words && !this.error ? html`<shadcn-field-description>${this.words}</shadcn-field-description>` : nothing}
    </shadcn-field>
    ${this.open
      ? html`<div class="picker" id="picker"><theme-designer-color-picker .value=${color ?? this.placeholder} ?alpha=${this.alpha}></theme-designer-color-picker></div>`
      : nothing}`;
  }
}
customElements.define('theme-designer-own-color', OwnColor);
