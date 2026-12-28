import { css, html, nothing } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import type { Choice, Choices } from './choices.js';
import './choices.js';
import { fontPackage, fonts, fontStack, normalizeDesign, type FontChoice, type ThemeDesign } from './engine.js';
import { addFontFile, loadFont, lookupFont } from './fonts.js';
import { fontLabel } from './labels.js';
import { PickerRow, rowStyles } from './row.js';
import type { RowId } from './shuffle.js';

type Slot = 'font' | 'heading' | 'mono';

const slots: Record<Slot, { label: string; kind: 'sans' | 'mono'; groups: readonly string[] }> = {
  font: { label: 'Body font', kind: 'sans', groups: ['sans', 'serif', 'system'] },
  heading: { label: 'Heading font', kind: 'sans', groups: ['sans', 'serif', 'system'] },
  mono: { label: 'Mono font', kind: 'mono', groups: ['mono'] },
};

const groupTitles: Record<string, string> = { sans: 'Sans', serif: 'Serif', mono: 'Mono', system: 'On this computer' };

const fileName = (file: File) => file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();

/** Heading, body and mono fonts: a list drawn in each font's own face, and a font of your own. */
export class FontRow extends PickerRow {
  static properties = { ...PickerRow.properties, field: {}, query: { state: true }, status: { state: true }, busy: { state: true } };
  static styles = [
    rowStyles,
    css`
      .body {
        display: flex;
        flex-direction: column;
        inline-size: 100%;
      }
      .search {
        padding: var(--spacing-2);
        border-block-end: 1px solid var(--border);
      }
      shadcn-scroll-area {
        max-block-size: min(16rem, 34dvh);
      }
      .own {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
        padding: var(--spacing-3);
        border-block-start: 1px solid var(--border);
      }
      .drop {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--spacing-2);
        padding: var(--spacing-2) var(--spacing-2-5);
        border: 1px dashed var(--border);
        border-radius: var(--radius-md);
        font-size: var(--font-size-xs);
        color: var(--muted-foreground);
      }
      .drop[data-over] {
        border-color: var(--ring);
        background: var(--accent);
      }
      .status {
        margin: 0;
        font-size: var(--font-size-xs);
        color: var(--muted-foreground);
      }
      input[type='file'] {
        display: none;
      }
    `,
  ];

  field = 'font';
  protected query = '';
  protected status = '';
  protected busy = false;
  protected get row(): RowId {
    return this.which;
  }

  protected get label(): string {
    return slots[this.which].label;
  }

  private get which(): Slot {
    return this.field as Slot;
  }

  protected override willUpdate(): void {
    void loadFont(this.state.shown[this.which]);
  }

  protected value = () => fontLabel(this.state.shown[this.which]);

  protected end() {
    const font = this.state.shown[this.which];
    const resolved = font === 'body' ? this.state.shown.font : font;
    return html`<span class="sample" style=${styleMap({ 'font-family': fontStack(resolved, slots[this.which].kind) })} aria-hidden="true">Aa</span>`;
  }

  private options(): Choice[] {
    const { groups, kind } = slots[this.which];
    const query = this.query.trim().toLowerCase();
    const list: Choice[] = [];
    if (this.which === 'heading') list.push({ id: 'body', title: 'Same as body' });
    for (const group of groups) {
      for (const font of fonts) {
        const own = font.id === 'default' || font.id === 'default-mono';
        const system = font.id.startsWith('system');
        const section = system ? 'system' : font.kind;
        if (section !== group) continue;
        if (kind === 'mono' ? font.kind !== 'mono' : font.kind === 'mono') continue;
        const title = own ? 'Library default' : font.title;
        if (query && !title.toLowerCase().includes(query)) continue;
        list.push({ id: font.id, title, family: fontStack(font.id, font.kind), group: groupTitles[group], ...(own && { hint: `${kind === 'mono' ? 'Geist Mono' : 'Geist'} if your page loads it, else the system font` }) });
      }
    }
    return list;
  }

  private font(id: string): FontChoice {
    return id;
  }

  private patch(font: FontChoice): Partial<ThemeDesign> {
    return { [this.which]: font };
  }

  private async lookup(name: string): Promise<void> {
    const typed = name.trim();
    if (!typed) return;
    this.busy = true;
    this.status = `Looking for ${typed} on Fontsource…`;
    const found = await lookupFont(typed);
    this.busy = false;
    if (found.found) {
      await loadFont(found.font);
      this.state.commit(this.patch(found.font));
      const pack = fontPackage(found.font);
      this.status = `Found on Fontsource. It loads from jsDelivr here, and the command installs ${pack}.`;
      return;
    }
    const own = normalizeDesign({ [this.which]: { name: typed, source: 'own' } })[this.which];
    this.state.commit(this.patch(own));
    this.status = found.offline
      ? `Could not reach Fontsource to check. The preview uses a font called ${typed} if one is installed on this computer. The command will not install it: you add the font files.`
      : `Not on Fontsource. The preview uses a font called ${typed} if one is installed on this computer. The command will not install it: you add the font files.`;
  }

  private async dropped(file: File | undefined, typed: string): Promise<void> {
    if (!file) return;
    const name = typed.trim() || fileName(file);
    try {
      await addFontFile(name, file);
    } catch {
      this.status = 'That file could not be read as a font. Try a .woff2, .woff, .ttf or .otf file.';
      return;
    }
    const own = normalizeDesign({ [this.which]: { name, source: 'own' } })[this.which];
    this.state.commit(this.patch(own));
    this.status = `Using your file for ${name} in this preview. It stays in this browser and is not uploaded. The command will not install it: you add the font files.`;
  }

  protected content() {
    const typed = (this.renderRoot.querySelector('#own') as HTMLInputElement | null)?.value ?? '';
    const current = this.state.committed[this.which];
    return html`<div class="body">
      <div class="search">
        <shadcn-input
          type="search"
          aria-label="Search fonts"
          placeholder="Search fonts"
          autocomplete="off"
          .value=${this.query}
          @input=${(event: Event) => (this.query = (event.target as HTMLInputElement).value)}
          @keydown=${(event: KeyboardEvent) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              (this.renderRoot.querySelector('theme-designer-choices') as Choices | null)?.focus();
            }
          }}
        ></shadcn-input>
      </div>
      <shadcn-scroll-area aria-label=${slots[this.which].label}>
        <theme-designer-choices
          .options=${this.options()}
          .value=${typeof current === 'string' ? current : ''}
          label=${slots[this.which].label}
          .seen=${(id: string) => void loadFont(this.font(id))}
          @choice-try=${(event: CustomEvent<string>) => this.state.tryOut(this.patch(this.font(event.detail)))}
          @choice-clear=${() => this.state.clearTry()}
          @choice-pick=${(event: CustomEvent<string>) => {
            this.state.commit(this.patch(this.font(event.detail)));
            this.close();
          }}
        ></theme-designer-choices>
      </shadcn-scroll-area>
      <div class="own">
        <shadcn-field>
          <shadcn-field-label for="own">Your own font</shadcn-field-label>
          <shadcn-input id="own" placeholder="Bricolage Grotesque" autocomplete="off" spellcheck="false" .value=${typeof current === 'object' ? current.name : typed} ?disabled=${this.busy} @change=${(event: Event) => void this.lookup((event.target as HTMLInputElement).value)}></shadcn-input>
        </shadcn-field>
        <div
          class="drop"
          @dragover=${(event: DragEvent) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).toggleAttribute('data-over', true);
          }}
          @dragleave=${(event: DragEvent) => (event.currentTarget as HTMLElement).toggleAttribute('data-over', false)}
          @drop=${(event: DragEvent) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).toggleAttribute('data-over', false);
            void this.dropped(event.dataTransfer?.files[0], (this.renderRoot.querySelector('#own') as HTMLInputElement | null)?.value ?? '');
          }}
        >
          <span>Or drop a font file here. It stays in this browser.</span>
          <shadcn-button size="sm" variant="outline" @click=${() => (this.renderRoot.querySelector('#file') as HTMLInputElement | null)?.click()}>Choose file</shadcn-button>
          <input id="file" type="file" accept=".woff2,.woff,.ttf,.otf" tabindex="-1" aria-label="Font file" @change=${(event: Event) => void this.dropped((event.target as HTMLInputElement).files?.[0], (this.renderRoot.querySelector('#own') as HTMLInputElement | null)?.value ?? '')} />
        </div>
        <p class="status" role="status">${this.status || nothing}</p>
      </div>
    </div>`;
  }
}
customElements.define('theme-designer-font-row', FontRow);
