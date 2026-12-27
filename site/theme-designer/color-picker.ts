import { css, html, LitElement, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { oklch, parseColor, toHex } from './engine.js';
import { oklchToSrgb } from './oklab.js';

const width = 256;
const height = 160;

/** The most chroma sRGB allows at a lightness and hue, found by halving. */
export function maxChroma(l: number, h: number): number {
  if (l <= 0 || l >= 1) return 0;
  let low = 0;
  let high = 0.4;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (oklchToSrgb(l, mid, h).inGamut) low = mid;
    else high = mid;
  }
  return low;
}

interface Slider extends HTMLElement {
  value: number | number[];
}

/**
 * A color picker in OKLCH: a full rectangle of real colors at the current hue, lightness up the side and, across,
 * the share of the most chroma sRGB allows there; under it a hue slider and, if asked, opacity.
 * `color-drag` fires while one is moved and `color-commit` when it is let go.
 */
export class ColorPicker extends LitElement {
  static properties = {
    value: {},
    alpha: { type: Boolean },
    l: { state: true },
    x: { state: true },
    h: { state: true },
    a: { state: true },
  };

  /** Any color the engine reads. Its form decides the form of what comes out: hex stays hex. */
  value = '#0057ff';
  /** Whether to show an opacity slider. */
  alpha = false;
  protected l = 0.5;
  /** Share of the most chroma that fits at this lightness and hue, 0 to 1. */
  protected x = 0.8;
  protected h = 260;
  protected a = 1;

  private dragging = false;
  private sent = '';
  private drawn = '';

  static styles = css`
    :host {
      display: block;
    }
    .area {
      position: relative;
      inline-size: 100%;
      aspect-ratio: 19 / 9;
      touch-action: none;
      cursor: crosshair;
      outline: none;
    }
    .area:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: 2px;
    }
    canvas {
      border-radius: var(--radius-md);
      display: block;
      inline-size: 100%;
      block-size: 100%;
    }
    .marker {
      position: absolute;
      inline-size: 1rem;
      block-size: 1rem;
      margin: -0.5rem 0 0 -0.5rem;
      border: 2px solid white;
      border-radius: 50%;
      box-shadow: 0 0 0 1px rgb(0 0 0 / 0.5), inset 0 0 0 1px rgb(0 0 0 / 0.3);
      pointer-events: none;
    }
    .sliders {
      display: grid;
      gap: var(--spacing-2);
      margin-block-start: var(--spacing-3);
    }
    .slider {
      display: grid;
      grid-template-columns: 5rem 1fr 3.25rem;
      align-items: center;
      gap: var(--spacing-2);
      font-size: var(--font-size-xs);
      color: var(--muted-foreground);
    }
    .readout {
      text-align: end;
      font-variant-numeric: tabular-nums;
      color: var(--foreground);
    }
    .track {
      position: relative;
      display: flex;
      align-items: center;
    }
    .bar {
      position: absolute;
      inset-inline: 0.375rem;
      block-size: 0.5rem;
      border-radius: var(--radius-full);
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--foreground) 15%, transparent);
      pointer-events: none;
    }
    .track.opacity .bar {
      background-color: transparent;
    }
    shadcn-slider {
      position: relative;
      --slider-track-bg: transparent;
      --slider-range-bg: transparent;
      --slider-thumb-bg: white;
    }
    @media (pointer: coarse) {
      .slider {
        grid-template-columns: 4.5rem 1fr 3rem;
      }
      shadcn-slider {
        padding-block: var(--spacing-2);
      }
    }
  `;

  protected override willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('value') && !this.dragging && this.value !== this.sent) {
      const parsed = parseColor(this.value);
      if (parsed) {
        this.l = parsed.l;
        // Gray has no hue; keep the one the person had.
        if (parsed.c > 0.002) this.h = parsed.h;
        const most = maxChroma(this.l, this.h);
        this.x = most > 0 ? Math.min(1, parsed.c / most) : 0;
        this.a = parsed.alpha;
      }
    }
  }

  protected override updated(): void {
    this.draw();
  }

  private get c(): number {
    return this.x * maxChroma(this.l, this.h);
  }

  private get color(): string {
    const color = oklch(this.l, this.c, this.h, this.a);
    return /^oklch\(/i.test(this.value.trim()) ? color : toHex(color);
  }

  private send(name: 'color-drag' | 'color-commit'): void {
    const color = this.color;
    this.sent = color;
    this.dispatchEvent(new CustomEvent<string>(name, { detail: color, bubbles: true, composed: true }));
  }

  private draw(): void {
    const canvas = this.renderRoot.querySelector('canvas');
    const key = String(Math.round(this.h * 2));
    if (!canvas || key === this.drawn) return;
    this.drawn = key;
    const context = canvas.getContext('2d');
    if (!context) return;
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      const l = 1 - y / (height - 1);
      const most = maxChroma(l, this.h);
      for (let x = 0; x < width; x++) {
        // Every pixel is inside sRGB by construction, so the rectangle is full.
        const { rgb } = oklchToSrgb(l, (x / (width - 1)) * most, this.h);
        const at = (y * width + x) * 4;
        image.data[at] = rgb[0];
        image.data[at + 1] = rgb[1];
        image.data[at + 2] = rgb[2];
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  private fromPointer(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    this.x = x;
    this.l = 1 - y;
    this.send('color-drag');
  }

  private down(event: PointerEvent): void {
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    (event.currentTarget as HTMLElement).focus();
    this.dragging = true;
    this.fromPointer(event);
  }

  private move(event: PointerEvent): void {
    if (this.dragging) this.fromPointer(event);
  }

  private up(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.send('color-commit');
  }

  private key(event: KeyboardEvent): void {
    const big = event.shiftKey ? 10 : 1;
    const step: Record<string, [number, number]> = {
      ArrowRight: [0.01 * big, 0],
      ArrowLeft: [-0.01 * big, 0],
      ArrowUp: [0, 0.01 * big],
      ArrowDown: [0, -0.01 * big],
      PageUp: [0, 0.1],
      PageDown: [0, -0.1],
      Home: [-1, 0],
      End: [1, 0],
    };
    const move = step[event.key];
    if (!move) return;
    event.preventDefault();
    this.x = Math.min(1, Math.max(0, this.x + move[0]));
    this.l = Math.min(1, Math.max(0, this.l + move[1]));
    this.send('color-drag');
    this.send('color-commit');
  }

  private slide(which: 'h' | 'a', event: Event, commit: boolean): void {
    const value = Number((event.target as Slider).value);
    if (which === 'h') this.h = value;
    else this.a = value;
    this.send(commit ? 'color-commit' : 'color-drag');
  }

  private stops(which: 'h' | 'a'): string {
    const list: string[] = [];
    const steps = which === 'h' ? 12 : 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (which === 'h') list.push(oklch(this.l, this.x * maxChroma(this.l, t * 360), t * 360));
      else list.push(oklch(this.l, this.c, this.h, t));
    }
    return `linear-gradient(to right, ${list.join(', ')})`;
  }

  private slider(which: 'h' | 'a', label: string, min: number, max: number, step: number, readout: string) {
    const value = which === 'h' ? this.h : this.a;
    return html`<div class="slider">
      <span aria-hidden="true">${label}</span>
      <div class="track ${which === 'a' ? 'opacity' : ''}">
        <div class="bar" style=${styleMap({ background: this.stops(which) })}></div>
        <shadcn-slider
          aria-label=${label}
          min=${min}
          max=${max}
          step=${step}
          .value=${value}
          .getValueText=${() => readout}
          @input=${(event: Event) => this.slide(which, event, false)}
          @change=${(event: Event) => this.slide(which, event, true)}
        ></shadcn-slider>
      </div>
      <span class="readout" aria-hidden="true">${readout}</span>
    </div>`;
  }

  override render() {
    const reading = `Lightness ${Math.round(this.l * 100)} percent, color strength ${Math.round(this.x * 100)} percent`;
    return html`<div
        class="area"
        role="slider"
        tabindex="0"
        aria-label="Color: lightness up and down, strength across"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${Math.round(this.l * 100)}
        aria-valuetext=${reading}
        aria-roledescription="2D slider"
        @pointerdown=${this.down}
        @pointermove=${this.move}
        @pointerup=${this.up}
        @pointercancel=${this.up}
        @keydown=${this.key}
      >
        <canvas width=${width} height=${height}></canvas>
        <span class="marker" style=${styleMap({ left: `${this.x * 100}%`, top: `${(1 - this.l) * 100}%` })}></span>
      </div>
      <div class="sliders">
        ${this.slider('h', 'Hue', 0, 360, 1, `${Math.round(this.h)}°`)}
        ${this.alpha ? this.slider('a', 'Opacity', 0, 1, 0.01, `${Math.round(this.a * 100)}%`) : nothing}
      </div>`;
  }
}
customElements.define('theme-designer-color-picker', ColorPicker);
