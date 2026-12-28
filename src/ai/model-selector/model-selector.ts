import { css, html, nothing, type LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import '../../components/command/command.js';
import type { Command } from '../../components/command/command.js';
import '../../components/input-group/input-group.js';
import '../../components/popover/popover.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { FormControl, type FormValue, type Validity } from '../../components/_internal/form-control.js';
import { chevronDownIcon } from '../../components/_internal/icons.js';
import { Typeahead } from '../../components/_internal/menu-typeahead.js';
import type { OpenChangeDetail } from '../../components/_internal/overlay-root.js';
import { onByDefault } from '../../components/_internal/boolean-converter.js';

export interface AiModelSelectorModel {
  /** The value of the selector when this model is chosen. */
  id: string;
  name: string;
  /** A second line under the name. */
  description?: string;
  /** Extra words a search finds it by. */
  keywords?: string;
  disabled?: boolean;
}

export interface AiModelSelectorGroup {
  /** The heading, such as the provider. */
  name: string;
  models: AiModelSelectorModel[];
}

export interface AiModelSelectorValueChangeDetail {
  value: string;
}

export type AiModelSelectorOpenChangeDetail = OpenChangeDetail;

const isGroup = (entry: AiModelSelectorModel | AiModelSelectorGroup): entry is AiModelSelectorGroup =>
  Array.isArray((entry as AiModelSelectorGroup).models);

/**
 * Picks the model that answers: a small button with its name, and a menu of
 * models, by provider, with a search field. It is a form control.
 *
 * The same element picks anything else from a short list, such as how hard the
 * model thinks: give it that list, a `label` and `show-label`.
 *
 * @element shadcn-ai-model-selector
 *
 * @fires {CustomEvent<AiModelSelectorValueChangeDetail>} ai-model-selector-value-change -
 * Before a user's choice becomes the value. Cancelable. Detail `{ value }`.
 * @fires {CustomEvent<AiModelSelectorOpenChangeDetail>} ai-model-selector-open-change -
 * Before a user action opens or closes the menu. Cancelable. Detail `{ open, reason }`.
 * @fires input - The user chose a model.
 * @fires change - The user chose a model.
 *
 * @csspart button - The button.
 * @csspart content - The menu.
 *
 * @cssprop --ai-model-selector-width - Width of the menu, 12rem by default.
 */
@customElement('shadcn-ai-model-selector')
export class AiModelSelector extends FormControl {
  static override styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .prefix {
      color: var(--muted-foreground);
    }

    shadcn-popover-content::part(content) {
      width: var(--ai-model-selector-width, 12rem);
      padding: 0;
      overflow: hidden;
    }

    shadcn-command {
      flex-shrink: 1;
      min-height: 0;
    }

    /* Without a search the field stays, for the keys, but is not seen. */
    shadcn-command-input.hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .item {
      display: flex;
      flex-direction: column;
      min-width: 0;
      text-align: start;
    }

    .description {
      color: var(--muted-foreground);
      font-size: var(--font-size-xs);
      line-height: 1rem;
    }
  `;

  // The popover's trigger says these about the button.
  static override forwardedAttributes: readonly string[] = FormControl.forwardedAttributes.filter(
    (name) => name !== 'aria-haspopup' && name !== 'aria-expanded',
  );

  /** The models, loose or in named groups. */
  @property({ attribute: false }) models: (AiModelSelectorModel | AiModelSelectorGroup)[] = [];

  /** Whether the menu is shown. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** Whether the menu has a search field. Turn it off with `search="false"`. */
  @property({ converter: onByDefault }) search = true;

  /** The name of the control. */
  @property({ type: String }) label = 'Model';

  /** Writes the label on the button, before the value. */
  @property({ type: Boolean, attribute: 'show-label' }) showLabel = false;

  /** Shown while nothing is chosen. With it, the first model is not chosen for you. */
  @property({ type: String }) placeholder = '';

  @property({ type: String, attribute: 'search-placeholder' }) searchPlaceholder = 'Search models...';

  @property({ type: String, attribute: 'empty-text' }) emptyText = 'No models found.';

  /** Announced when a search finds one model. */
  @property({ type: String, attribute: 'result-text' }) resultText = '1 result';

  /** Announced for several. `{count}` is their number. */
  @property({ type: String, attribute: 'results-text' }) resultsText = '{count} results';

  /** The message of a required selector without a value. */
  @property({ type: String, attribute: 'required-message' }) requiredMessage = 'Please select a model.';

  private chosen = '';
  private readonly typeahead = new Typeahead();

  /** The `id` of the chosen model. Without a `placeholder` it starts as the first one. */
  @property({ type: String })
  get value(): string {
    return this.chosen || (this.placeholder ? '' : (this.list.find((model) => !model.disabled)?.id ?? ''));
  }

  set value(value: string) {
    const old = this.value;
    this.chosen = value ?? '';
    this.requestUpdate('value', old);
  }

  private get list(): AiModelSelectorModel[] {
    return (this.models ?? []).flatMap((entry) => (isGroup(entry) ? entry.models : [entry]));
  }

  protected get control(): HTMLElement | null {
    return this.renderRoot?.querySelector('shadcn-input-group-button') ?? null;
  }

  // The native button, not the element around it: WebKit puts its message
  // inside the anchor, which hides what a custom element has rendered.
  protected override get validityAnchor(): HTMLElement | null {
    return this.control?.shadowRoot?.querySelector('button') ?? this.control;
  }

  protected formValue(): FormValue {
    return this.value || null;
  }

  protected writeControl(): void {
    // The button shows the value when it renders.
  }

  protected readControl(): void {
    // The user chooses in the menu, not on the button.
  }

  protected resetValue(): void {
    this.value = this.getAttribute('value') ?? '';
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state === 'string') this.value = state;
  }

  protected override validate(): Validity {
    if (this.required && !this.value) return { flags: { valueMissing: true }, message: this.requiredMessage };
    return { flags: {}, message: '' };
  }

  private get menu(): Command | null {
    return this.renderRoot.querySelector('shadcn-command');
  }

  private items() {
    return [...this.renderRoot.querySelectorAll('shadcn-command-item')];
  }

  protected override firstUpdated(): void {
    // The button renders after this element: then it can be the anchor.
    void (this.control as LitElement).updateComplete.then(() => this.syncForm());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const popover = this.renderRoot.querySelector('shadcn-popover');
    // Writing what it already has would forget why it changed, and where focus goes.
    if (popover && popover.open !== this.open) popover.open = this.open;
    if (changed.has('open') && this.open) void this.startAtValue();
  }

  /** Each time it opens: no search, and the keys start on the chosen model. */
  private async startAtValue(): Promise<void> {
    const menu = this.menu;
    if (!menu) return;
    menu.value = '';
    this.typeahead.reset();
    await menu.updateComplete;
    const input = menu.querySelector('shadcn-command-input');
    await input?.updateComplete;
    if (input?.input) input.input.readOnly = !this.search;
    const current = this.items().find((item) => item.value === this.value && !item.disabled);
    if (current && this.open) menu.highlight.set(current);
  }

  private handleOpenChange(event: CustomEvent<OpenChangeDetail>): void {
    event.stopPropagation();
    const change = new CustomEvent<AiModelSelectorOpenChangeDetail>('ai-model-selector-open-change', {
      bubbles: true,
      composed: true,
      cancelable: event.cancelable,
      detail: event.detail,
    });
    if (this.dispatchEvent(change)) this.open = event.detail.open;
    else event.preventDefault();
  }

  private handleSelect(event: CustomEvent<{ value: string }>): void {
    event.stopPropagation();
    if (this.isDisabled) return;
    const { value } = event.detail;
    if (value !== this.value) {
      const change = new CustomEvent<AiModelSelectorValueChangeDetail>('ai-model-selector-value-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { value },
      });
      if (!this.dispatchEvent(change)) return;
      this.value = value;
      this.commitUserChange();
    }
    this.renderRoot.querySelector('shadcn-popover')?.requestOpenChange(false, 'item-press');
  }

  // The arrows open a closed menu, as on a select.
  private handleButtonKey(event: KeyboardEvent): void {
    if (this.isDisabled || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    event.preventDefault();
    this.renderRoot.querySelector('shadcn-popover')?.requestOpenChange(true, 'trigger-press');
  }

  // Without a search field, typing a name goes to it, as in a menu.
  private handleMenuKey(event: KeyboardEvent): void {
    if (this.search || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    if (event.key === ' ' && !this.typeahead.typing) return;
    const menu = this.menu!;
    const byId = new Map(this.list.map((model) => [model.id, model.name]));
    const items = this.items()
      .filter((item) => !item.disabled)
      .map((item) => ({ textValue: byId.get(item.value) ?? '', item }));
    const current = items.find(({ item }) => item === menu.highlight.item);
    const found = this.typeahead.find(event.key, items, current);
    if (found) menu.highlight.set(found.item);
  }

  private stop(event: Event): void {
    event.stopPropagation();
  }

  private renderModel(model: AiModelSelectorModel, group: string) {
    return html`<shadcn-command-item
      value=${model.id}
      keywords=${[model.name, group, model.keywords].filter(Boolean).join(' ')}
      ?disabled=${model.disabled}
      ?checked=${model.id === this.value}
      ><span class="item"
        ><bdi>${model.name}</bdi>${model.description
          ? html`<span class="description" dir="auto">${model.description}</span>`
          : nothing}</span
      ></shadcn-command-item
    >`;
  }

  private renderEntries() {
    const entries = this.models ?? [];
    return repeat(
      entries,
      (entry) => (isGroup(entry) ? `group ${entry.name}` : `model ${entry.id}`),
      (entry, index) =>
        isGroup(entry)
          ? html`${index > 0 ? html`<shadcn-command-separator></shadcn-command-separator>` : nothing}
              <shadcn-command-group heading=${entry.name}>
                ${repeat(
                  entry.models,
                  (model) => model.id,
                  (model) => this.renderModel(model, entry.name),
                )}
              </shadcn-command-group>`
          : this.renderModel(entry, ''),
    );
  }

  override render() {
    const { value } = this;
    const name = this.list.find((model) => model.id === value)?.name ?? value;
    const shown = name || this.placeholder;
    // A name the page gives replaces the built-in one, so the value goes in the description.
    const named = this.labels.length > 0 || this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby');
    return html`<shadcn-popover
      @popover-open-change=${this.handleOpenChange}
      @command-select=${this.handleSelect}
      @command-value-change=${this.stop}
      @command-input=${this.stop}
      @command-item-select=${this.stop}
      @button-click=${this.stop}
    >
      <shadcn-popover-trigger>
        <shadcn-input-group-button
          variant="outline"
          size="sm"
          exportparts="button"
          aria-label=${shown ? `${this.label}: ${shown}` : this.label}
          aria-description=${named && shown ? shown : nothing}
          ?disabled=${this.isDisabled}
          @keydown=${this.handleButtonKey}
        >
          ${this.showLabel ? html`<span class="prefix">${this.label}</span>` : nothing}
          <bdi>${shown || this.label}</bdi>
          ${chevronDownIcon()}
        </shadcn-input-group-button>
      </shadcn-popover-trigger>
      <shadcn-popover-content align="start" exportparts="content">
        <shadcn-command result-text=${this.resultText} results-text=${this.resultsText} @keydown=${this.handleMenuKey}>
          <shadcn-command-input
            class=${this.search ? '' : 'hidden'}
            placeholder=${this.searchPlaceholder}
            aria-label=${this.search ? this.searchPlaceholder : this.label}
          ></shadcn-command-input>
          <shadcn-command-list label=${this.label}>
            <shadcn-command-empty>${this.emptyText}</shadcn-command-empty>
            ${this.renderEntries()}
          </shadcn-command-list>
        </shadcn-command>
      </shadcn-popover-content>
    </shadcn-popover>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-model-selector': AiModelSelector;
  }
}
