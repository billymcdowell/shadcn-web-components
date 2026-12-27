import { css, html } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { radii } from './engine.js';
import { radiusTitle } from './labels.js';
import { PickerRow, rowStyles } from './row.js';
import type { RowId } from './shuffle.js';

interface Slider extends HTMLElement {
  value: number | number[];
}

/** The radius: a slider from square to round, and four named stops. */
export class RadiusRow extends PickerRow {
  static styles = [
    rowStyles,
    css`
      .body {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-3);
        inline-size: 17rem;
        max-inline-size: 100%;
        padding: var(--spacing-3);
      }
      .head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        font-size: var(--font-size-sm);
        font-weight: var(--font-medium);
      }
      .head span:last-child {
        font-variant-numeric: tabular-nums;
        color: var(--muted-foreground);
        font-weight: var(--font-normal);
      }
      .corner {
        inline-size: 1.25rem;
        block-size: 1.25rem;
        border: 2px solid var(--foreground);
        border-block-end: 0;
        border-inline-end: 0;
        opacity: 0.7;
      }
      shadcn-toggle-group {
        inline-size: 100%;
      }
      shadcn-toggle-group-item {
        flex: 1;
      }
    `,
  ];

  protected readonly row: RowId = 'radius';
  protected readonly label = 'Radius';

  protected value = () => radiusTitle(this.state.shown.radius);

  protected end() {
    const radius = Math.min(this.state.shown.radius, 0.7);
    return html`<span class="corner" style=${styleMap({ 'border-start-start-radius': `${radius}rem` })}></span>`;
  }

  private stop(): string {
    return radii.find((entry) => entry.value === this.state.shown.radius)?.id ?? '';
  }

  protected content() {
    const radius = this.state.shown.radius;
    return html`<div class="body">
      <div class="head"><span id="radius-title">Radius</span><span>${radiusTitle(radius)} (${Math.round(radius * 16)}px)</span></div>
      <shadcn-slider
        aria-labelledby="radius-title"
        min="0"
        max="1.5"
        step="0.025"
        .value=${radius}
        .getValueText=${(value: number) => `${radiusTitle(value)}, ${Math.round(value * 16)} pixels`}
        @input=${(event: Event) => this.state.drag({ radius: Number((event.target as Slider).value) })}
        @change=${() => this.state.settle()}
      ></shadcn-slider>
      <shadcn-toggle-group type="single" variant="outline" size="sm" aria-label="Radius stops" value=${this.stop()} @toggle-group-value-change=${(event: CustomEvent<{ value?: string }>) => {
        const stop = radii.find((entry) => entry.id === event.detail?.value);
        if (stop) this.state.commit({ radius: stop.value });
        else event.preventDefault();
      }}>
        ${radii.map(
          (entry) => html`<shadcn-toggle-group-item
            value=${entry.id}
            @pointerenter=${(event: PointerEvent) => event.pointerType !== 'touch' && this.state.tryOut({ radius: entry.value })}
            @pointerleave=${() => this.state.clearTry()}
            @focus=${() => this.state.tryOut({ radius: entry.value })}
            @blur=${() => this.state.clearTry()}
          >${entry.title}</shadcn-toggle-group-item>`,
        )}
      </shadcn-toggle-group>
    </div>`;
  }
}
customElements.define('theme-designer-radius-row', RadiusRow);
