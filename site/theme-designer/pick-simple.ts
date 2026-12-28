import { html, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { resolveTheme, shadows, spacings, type ThemeDesign } from './engine.js';
import { highlightTitle, shadowTitle, spacingTitle } from './labels.js';
import { PickerRow, rowStyles } from './row.js';
import type { RowId } from './shuffle.js';

type Kind = 'shadow' | 'spacing' | 'highlight';

const kinds: Record<Kind, { label: string; options: { id: string; title: string }[]; title: (id: string) => string }> = {
  shadow: { label: 'Shadow', options: shadows.map(({ id, title }) => ({ id, title })), title: shadowTitle },
  spacing: { label: 'Spacing', options: spacings.map(({ id, title }) => ({ id, title })), title: spacingTitle },
  highlight: {
    label: 'Menu highlight',
    options: [
      { id: 'subtle', title: 'Subtle' },
      { id: 'bold', title: 'Bold' },
    ],
    title: highlightTitle,
  },
};

/** Shadow, spacing and the menu highlight: short lists, so a menu. */
export class SimpleRow extends PickerRow {
  static properties = { ...PickerRow.properties, kind: {} };
  static styles = [rowStyles];

  kind = 'shadow';

  private get which(): Kind {
    return this.kind as Kind;
  }

  protected get row(): RowId {
    return this.which;
  }

  protected get label(): string {
    return kinds[this.which].label;
  }

  protected value = () => kinds[this.which].title(String(this.state.shown[this.which]));

  protected end() {
    if (this.which !== 'shadow') return nothing;
    const shadow = resolveTheme(this.state.shown).shared['shadow-md'] ?? '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)';
    return html`<span class="swatch" style=${styleMap({ 'border-radius': '0.25rem', background: 'var(--background)', 'box-shadow': shadow })}></span>`;
  }

  protected content() {
    return html``;
  }

  private patch(id: string): Partial<ThemeDesign> {
    return { [this.which]: id };
  }

  private near(event: Event): string | null {
    const item = event.composedPath().find((node) => node instanceof HTMLElement && node.localName === 'shadcn-dropdown-menu-radio-item') as HTMLElement | undefined;
    return item?.getAttribute('value') ?? null;
  }

  protected override shell() {
    const current = String(this.state.committed[this.which]);
    const tryIt = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === 'touch') return;
      const id = this.near(event);
      if (id) this.state.tryOut(this.patch(id));
    };
    return html`<shadcn-dropdown-menu .open=${this.opened} @dropdown-menu-open-change=${this.openChange}>
      <shadcn-dropdown-menu-trigger>${this.trigger()}</shadcn-dropdown-menu-trigger>
      <shadcn-dropdown-menu-content
        side=${this.phone ? 'top' : 'right'}
        align="start"
        side-offset="10"
        @pointerover=${tryIt}
        @focusin=${tryIt}
        @pointerleave=${() => this.state.clearTry()}
      >
        <shadcn-dropdown-menu-radio-group
          value=${current}
          @dropdown-menu-value-change=${(event: CustomEvent<{ value: string }>) => {
            this.state.commit(this.patch(event.detail.value));
            this.state.clearTry();
          }}
        >
          <shadcn-dropdown-menu-label>${this.label}</shadcn-dropdown-menu-label>
          ${kinds[this.which].options.map((option) => html`<shadcn-dropdown-menu-radio-item value=${option.id}>${option.title}</shadcn-dropdown-menu-radio-item>`)}
        </shadcn-dropdown-menu-radio-group>
      </shadcn-dropdown-menu-content>
    </shadcn-dropdown-menu>`;
  }
}
customElements.define('theme-designer-simple-row', SimpleRow);
