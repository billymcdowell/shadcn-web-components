import { css, html, LitElement, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { oklch, parseColor, toHex } from './engine.js';
import { oklchToSrgb } from './oklab.js';

/** The most chroma the area shows: sRGB tops out near 0.32. */
const maxChroma = 0.33;
const width = 220;
const height = 140;

interface Slider extends HTMLElement {
  value: number | number[];
}

/**
 * A color picker in OKLCH: an area of lightness against chroma at the current hue, and sliders for
 * lightness, chroma, hue and, if asked, opacity, each drawn with the colors it passes through.
 * `color-drag` fires while one is moved and `color-commit` when it is let go.
 */
export class ColorPicker extends LitElement {
  static properties = {
    value: {},
    alpha: { type: Boolean },
    l: { state: true },
    c: { state: true },
    h: { state: true },
    a: { state: true },
  };

  /** Any color the engine reads. Its form decides the form of what comes out: hex stays hex. */
  value = '#0057ff';
  /** Whether to show an opacity slider. */
  alpha = false;
  protected l = 0.5;
  protected c = 0.2;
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
      aspect-ratio: ${width} / ${height};
      border-radius: var(--radius-md);
      background: repeating-conic-gradient(var(--muted) 0 25%, var(--background) 0 50%) 0 0 / 10px 10px;
      overflow: hidden;
      touch-action: none;
      cursor: crosshair;
      outline: none;
    }
    .area:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: 2px;
    }
    canvas {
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
        this.c = parsed.c;
        // Gray has no hue; keep the one the person had.
        if (parsed.c > 0.002) this.h = parsed.h;
        this.a = parsed.alpha;
      }
    }
  }

  protected override updated(): void {
    this.draw();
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
      for (let x = 0; x < width; x++) {
        const { rgb, inGamut } = oklchToSrgb(1 - y / (height - 1), (x / (width - 1)) * maxChroma, this.h);
        const at = (y * width + x) * 4;
        image.data[at] = rgb[0];
        image.data[at + 1] = rgb[1];
        image.data[at + 2] = rgb[2];
        image.data[at + 3] = inGamut ? 255 : 0;
      }
    }
    context.putImageData(image, 0, 0);
  }

  private fromPointer(event: PointerEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
    this.c = x * maxChroma;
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
    const big = event.shiftKey ? 5 : 1;
    const step: Record<string, [number, number]> = {
      ArrowRight: [0.005 * big, 0],
      ArrowLeft: [-0.005 * big, 0],
      ArrowUp: [0, 0.01 * big],
      ArrowDown: [0, -0.01 * big],
      PageUp: [0, 0.1],
      PageDown: [0, -0.1],
    };
    const move = step[event.key];
    if (!move) return;
    event.preventDefault();
    this.c = Math.min(maxChroma, Math.max(0, this.c + move[0]));
    this.l = Math.min(1, Math.max(0, this.l + move[1]));
    this.send('color-drag');
    this.send('color-commit');
  }

  private slide(which: 'l' | 'c' | 'h' | 'a', event: Event, commit: boolean): void {
    const value = Number((event.target as Slider).value);
    if (which === 'l') this.l = value;
    else if (which === 'c') this.c = value;
    else if (which === 'h') this.h = value;
    else this.a = value;
    this.send(commit ? 'color-commit' : 'color-drag');
  }

  private stops(which: 'l' | 'c' | 'h' | 'a'): string {
    const list: string[] = [];
    const steps = which === 'h' ? 12 : 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (which === 'l') list.push(oklch(t, this.c, this.h));
      else if (which === 'c') list.push(oklch(this.l, t * maxChroma, this.h));
      else if (which === 'h') list.push(oklch(this.l, this.c, t * 360));
      else list.push(oklch(this.l, this.c, this.h, t));
    }
    return `linear-gradient(to right, ${list.join(', ')})`;
  }

  private slider(which: 'l' | 'c' | 'h' | 'a', label: string, min: number, max: number, step: number, readout: string) {
    const value = which === 'l' ? this.l : which === 'c' ? this.c : which === 'h' ? this.h : this.a;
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
    const reading = `Lightness ${Math.round(this.l * 100)} percent, chroma ${this.c.toFixed(2)}`;
    return html`<div
        class="area"
        role="slider"
        tabindex="0"
        aria-label="Lightness and chroma"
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
        <span class="marker" style=${styleMap({ left: `${(Math.min(this.c, maxChroma) / maxChroma) * 100}%`, top: `${(1 - this.l) * 100}%` })}></span>
      </div>
      <div class="sliders">
        ${this.slider('l', 'Lightness', 0, 1, 0.005, `${Math.round(this.l * 100)}%`)}
        ${this.slider('c', 'Chroma', 0, maxChroma, 0.002, this.c.toFixed(3))}
        ${this.slider('h', 'Hue', 0, 360, 1, `${Math.round(this.h)}°`)}
        ${this.alpha ? this.slider('a', 'Opacity', 0, 1, 0.01, `${Math.round(this.a * 100)}%`) : nothing}
      </div>`;
  }
}
customElements.define('theme-designer-color-picker', ColorPicker);
