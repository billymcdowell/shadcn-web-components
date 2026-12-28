import { css, html, nothing, type TemplateResult } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import './choices.js';
import type { Choice } from './choices.js';
import { baseColors, brandColors, contrast, resolveTheme, type ThemeDesign } from './engine.js';
import { brandTitle, chartTitle, grayTitle } from './labels.js';
import './own-color.js';
import { PickerRow, rowStyles } from './row.js';
import type { RowId } from './shuffle.js';
import { textOnWords } from './words.js';

const pickerStyles = css`
  .body {
    display: flex;
    flex-direction: column;
    inline-size: 100%;
  }
  shadcn-popover-content::part(content) {
    inline-size: 21rem;
  }
  .own {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2-5);
    padding: var(--spacing-3);
  }
  .title {
    margin: 0;
    font-size: var(--font-size-sm);
    font-weight: var(--font-semibold);
  }
  .note {
    margin: 0;
    font-size: var(--font-size-xs);
    color: var(--muted-foreground);
  }
  .warn {
    color: var(--foreground);
    padding: var(--spacing-2) var(--spacing-2-5);
    border-radius: var(--radius-md);
    background: var(--muted);
  }
  .own + theme-designer-choices {
    border-block-start: 1px solid var(--border);
  }
  .modes {
    align-self: flex-start;
  }
`;

/** A row that offers ready-made colors and, above them, a color of your own. */
abstract class ColorRow extends PickerRow {
  static styles = [rowStyles, pickerStyles];

  protected abstract options(): Choice[];
  protected abstract chosen(): string;
  protected abstract patch(id: string): Partial<ThemeDesign>;
  protected abstract own(): TemplateResult;
  protected abstract swatch(): string;

  protected end() {
    return html`<span class="swatch" style=${styleMap({ background: this.swatch() })}></span>`;
  }

  protected modeColors() {
    return resolveTheme(this.state.shown)[this.state.mode];
  }

  protected list(label: string) {
    return html`<theme-designer-choices
      .options=${this.options()}
      columns="2"
      .value=${this.chosen()}
      label=${label}
      @choice-try=${(event: CustomEvent<string>) => this.state.tryOut(this.patch(event.detail))}
      @choice-clear=${() => this.state.clearTry()}
      @choice-pick=${(event: CustomEvent<string>) => {
        this.state.commit(this.patch(event.detail));
        this.close();
      }}
    ></theme-designer-choices>`;
  }

  protected content() {
    return html`<div class="body">${this.own()}${this.list(this.label)}</div>`;
  }
}

export class GrayRow extends ColorRow {
  protected readonly row: RowId = 'gray';
  protected readonly label = 'Gray';

  protected value = () => grayTitle(this.state.shown.base);
  protected chosen = () => (typeof this.state.committed.base === 'string' ? this.state.committed.base : '');
  /** Mid gray tones show on both the light and the dark panel; the near-black of a neutral primary would not. */
  protected swatch = () => resolveTheme(this.state.shown).light['muted-foreground'] ?? 'transparent';
  protected patch = (id: string): Partial<ThemeDesign> => ({ base: id as ThemeDesign['base'] });

  protected options(): Choice[] {
    return baseColors.map((base) => ({ id: base.id, title: base.title, swatch: base.light['muted-foreground'] }));
  }

  protected own() {
    const { base } = this.state.committed;
    const color = typeof base === 'object' ? base.tint : null;
    const set = (tint: string) => ({ base: { tint } });
    return html`<div class="own">
      <h3 class="title">Your own tint</h3>
      <p class="note">The grays of the page take the hue of this color, with a little of its chroma.</p>
      <theme-designer-own-color
        label="Tint color"
        .value=${color}
        @color-try=${(event: CustomEvent<string>) => this.state.tryOut(set(event.detail))}
        @color-drag=${(event: CustomEvent<string>) => this.state.drag(set(event.detail))}
        @color-commit=${(event: CustomEvent<string>) => this.state.commit(set(event.detail))}
      ></theme-designer-own-color>
    </div>`;
  }
}

export class BrandRow extends ColorRow {
  protected readonly row: RowId = 'brand';
  protected readonly label = 'Brand color';

  protected value = () => brandTitle(this.state.shown.brand);
  protected chosen = () => (typeof this.state.committed.brand === 'string' ? this.state.committed.brand : '');
  protected swatch = () => {
    const theme = resolveTheme(this.state.shown).light;
    return (this.state.shown.brand === 'base' ? theme['muted-foreground'] : theme.primary) ?? 'transparent';
  };
  protected patch = (id: string): Partial<ThemeDesign> => ({ brand: id as ThemeDesign['brand'] });

  protected options(): Choice[] {
    return [
      { id: 'base', title: 'Same as gray', swatch: 'oklch(0.556 0 0)' },
      ...brandColors.map((brand) => ({ id: brand.id, title: brand.title, swatch: brand.light.primary })),
    ];
  }

  /** Brand colors that cannot be seen on their own page, said in words. */
  private notes(): string[] {
    const { brand } = this.state.committed;
    if (typeof brand !== 'object') return [];
    const theme = resolveTheme(this.state.committed);
    const notes: string[] = [];
    for (const mode of ['light', 'dark'] as const) {
      const ratio = contrast(theme[mode].primary ?? '#000', theme[mode].background ?? '#fff');
      if (ratio < 3) notes.push(`On the ${mode} page this color is ${ratio.toFixed(1)}:1. Buttons will merge into the page, so give ${mode} mode its own color.`);
      else if (ratio < 4.5) notes.push(`As text on the ${mode} page this color is ${ratio.toFixed(1)}:1: fine for buttons, weak for links.`);
    }
    return notes;
  }

  protected own() {
    const { brand } = this.state.committed;
    const own = typeof brand === 'object' ? brand : null;
    const mode = this.state.mode;
    const dark = mode === 'dark' && own;
    const theme = resolveTheme(this.state.committed);
    const color = own ? (dark ? (own.dark ?? theme.dark.primary ?? null) : own.light) : null;
    const set = (picked: string): Partial<ThemeDesign> => ({
      brand: dark ? { light: own.light, dark: picked } : { ...own, light: picked },
    });
    const words = color
      ? `${textOnWords(color)}${dark && !own.dark ? ' Chosen for dark mode from your color.' : ''}`
      : 'Type a color, or drag in the picker. Text on it is picked for you.';
    return html`<div class="own">
      <h3 class="title">Your own color</h3>
      ${own
        ? html`<shadcn-toggle-group class="modes" type="single" size="sm" variant="outline" value=${mode} aria-label="Color to edit" @toggle-group-value-change=${(event: CustomEvent<{ value?: string }>) => {
            const value = event.detail?.value;
            if (value === 'light' || value === 'dark') this.state.setMode(value);
          }}>
            <shadcn-toggle-group-item value="light">Light mode</shadcn-toggle-group-item>
            <shadcn-toggle-group-item value="dark">Dark mode</shadcn-toggle-group-item>
          </shadcn-toggle-group>`
        : nothing}
      <theme-designer-own-color
        label=${dark ? 'Color in dark mode' : 'Color'}
        .value=${color}
        .words=${words}
        @color-try=${(event: CustomEvent<string>) => this.state.tryOut(own ? set(event.detail) : { brand: { light: event.detail } })}
        @color-drag=${(event: CustomEvent<string>) => this.state.drag(own ? set(event.detail) : { brand: { light: event.detail } })}
        @color-commit=${(event: CustomEvent<string>) => this.state.commit(own ? set(event.detail) : { brand: { light: event.detail } })}
      ></theme-designer-own-color>
      ${dark && own.dark
        ? html`<shadcn-button size="sm" variant="ghost" class="modes" @click=${() => this.state.commit({ brand: { light: own.light } })}>Use the automatic dark color</shadcn-button>`
        : nothing}
      ${this.notes().map((note) => html`<p class="note warn" role="status">${note}</p>`)}
    </div>`;
  }
}

export class ChartRow extends ColorRow {
  protected readonly row: RowId = 'chart';
  protected readonly label = 'Chart colors';

  protected value = () => chartTitle(this.state.shown.chart);
  protected chosen = () => (typeof this.state.committed.chart === 'string' ? this.state.committed.chart : '');
  /** The first color when it is yours, since a one-series chart shows it; otherwise the middle one, as the list does. */
  protected swatch = () => {
    const { chart, brand } = this.state.shown;
    const own = typeof chart === 'object' || (chart === 'brand' && typeof brand === 'object');
    return this.modeColors()[own ? 'chart-1' : 'chart-3'] ?? 'transparent';
  };
  protected patch = (id: string): Partial<ThemeDesign> => ({ chart: id as ThemeDesign['chart'] });

  protected options(): Choice[] {
    return [
      { id: 'default', title: 'Library default', swatch: 'oklch(0.556 0 0)' },
      { id: 'brand', title: 'Match brand', swatch: 'var(--primary)' },
      { id: 'base', title: 'Match gray', swatch: 'oklch(0.556 0 0)' },
      ...brandColors.map((brand, index) => ({ id: brand.id, title: brand.title, swatch: brand.charts[2], ...(index === 0 && { divider: true }) })),
    ];
  }

  protected own() {
    const { chart } = this.state.committed;
    const color = typeof chart === 'object' ? chart.color : null;
    const set = (picked: string) => ({ chart: { color: picked } });
    return html`<div class="own">
      <h3 class="title">Your own color</h3>
      <p class="note">Five chart colors are made in its hue.</p>
      <theme-designer-own-color
        label="Chart color"
        .value=${color}
        @color-try=${(event: CustomEvent<string>) => this.state.tryOut(set(event.detail))}
        @color-drag=${(event: CustomEvent<string>) => this.state.drag(set(event.detail))}
        @color-commit=${(event: CustomEvent<string>) => this.state.commit(set(event.detail))}
      ></theme-designer-own-color>
    </div>`;
  }
}

customElements.define('theme-designer-gray-row', GrayRow);
customElements.define('theme-designer-brand-row', BrandRow);
customElements.define('theme-designer-chart-row', ChartRow);
