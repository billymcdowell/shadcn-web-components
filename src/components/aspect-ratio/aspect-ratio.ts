import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { inlineStyle } from '../_internal/inline-style.js';

/** `16 / 9`, `16/9` or `1.5` as a number; 1 for anything that is not a shape. */
function parseRatio(value: unknown): number {
  const [width, height = 1, ...rest] = String(value ?? '')
    .split('/')
    .map((side) => (side.trim() ? Number(side) : NaN));
  const ratio = width / height;
  return !rest.length && Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}

/**
 * A box that keeps its width-to-height ratio. It is as wide as its container,
 * and what is put in it fills it.
 *
 * @element shadcn-aspect-ratio
 *
 * @slot - The content, such as an image or an iframe.
 *
 * @csspart container - The box. A `border-radius` set on the element applies to it.
 */
@customElement('shadcn-aspect-ratio')
export class AspectRatio extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    .ratio {
      position: relative;
      width: 100%;
      overflow: hidden;
      border-radius: inherit;
    }

    ::slotted(*) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `;

  private _ratio = 1;

  /** Width divided by height, as a number or as text such as `16 / 9`. Read back, it is a number. */
  @property()
  get ratio(): number {
    return this._ratio;
  }

  set ratio(value: number | string) {
    this._ratio = parseRatio(value);
  }

  override render() {
    return html`<div part="container" class="ratio" style=${inlineStyle({ 'aspect-ratio': `${this._ratio}` })}>
      <slot></slot>
    </div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-aspect-ratio': AspectRatio;
  }
}
