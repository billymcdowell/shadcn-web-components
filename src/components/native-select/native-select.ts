import { css, html, nothing } from 'lit';
import { property, query } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormControl, type FormValue } from '../_internal/form-control.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type NativeSelectSize = 'default' | 'sm';

/**
 * A native `select` with the library's look. It takes part in forms: the chosen
 * option is submitted under `name`, `required` blocks the form, and a reset goes
 * back to the `value` attribute, else to the `selected` option, else the first.
 *
 * Give the options as plain `<option>`, `<optgroup>` and `<hr>` children. The
 * native select holds copies of them, which follow later changes to their
 * elements, attributes and text. Choose an option from a script with `value`:
 * setting `selected` or `value` on a child option is not seen.
 *
 * Name it with a `<label>`, a `shadcn-label`, a `shadcn-field`, `aria-label` or
 * `aria-labelledby`.
 *
 * @element shadcn-native-select
 *
 * @fires input - The native event, when the user chooses.
 * @fires change - The native event, when the user chooses.
 * @fires select-change - Deprecated: use `change`. Detail `{ value }`.
 *
 * @slot - `option`, `optgroup` and `hr` elements.
 *
 * @csspart wrapper - The box around the select and its icon.
 * @csspart select - The native select.
 * @csspart icon - The arrow.
 *
 * @cssprop --select-bg - Background color override
 * @cssprop --select-color - Text color override
 * @cssprop --select-border - Border color override
 */
@customElement('shadcn-native-select')
export class NativeSelect extends FormControl {
  static styles = css`
    /* As wide as its longest option, and stretched by a column that stretches. */
    :host {
      display: inline-block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .wrapper {
      position: relative;
      width: 100%;
    }

    .wrapper:has(select:disabled) {
      opacity: 0.5;
    }

    select {
      appearance: none;
      box-sizing: border-box;
      display: block;
      width: 100%;
      min-width: 0;
      height: var(--spacing-8);
      margin: 0;
      padding-block: var(--spacing-1);
      padding-inline: var(--spacing-2-5) var(--spacing-8);
      font-family: var(--font-sans);
      font-size: var(--font-size-base);
      line-height: 1.25rem;
      color: var(--select-color, var(--_field-text, var(--foreground)));
      background-color: var(--select-bg, light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent)));
      border: 1px solid var(--select-border, var(--input));
      border-radius: var(--radius-lg);
      outline: none;
      -webkit-user-select: none;
      user-select: none;
      cursor: pointer;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    /* Below this width, smaller text makes iOS zoom in on focus. */
    @media (min-width: 768px) {
      select {
        font-size: var(--font-size-sm);
      }
    }

    :host([size='sm']) select {
      height: var(--spacing-7);
      padding-block: var(--spacing-0-5);
      border-radius: min(var(--radius-md), 10px);
    }

    @media (hover: hover) {
      select:hover {
        background-color: var(
          --select-bg,
          light-dark(transparent, color-mix(in oklab, var(--input) 50%, transparent))
        );
      }
    }

    select:focus-visible {
      ${focusStyle}
    }

    select:disabled {
      /* The box around it is faded already. Chromium would fade it once more. */
      opacity: 1;
      pointer-events: none;
      cursor: not-allowed;
    }

    select[aria-invalid]:not([aria-invalid='false']) {
      ${invalidStyle}
    }

    option,
    optgroup {
      background-color: Canvas;
      color: CanvasText;
    }

    svg {
      position: absolute;
      inset-block-start: 50%;
      inset-inline-end: var(--spacing-2-5);
      width: 1rem;
      height: 1rem;
      translate: 0 -50%;
      color: var(--muted-foreground);
      pointer-events: none;
    }
  `;

  static override forwardedAttributes: readonly string[] = [...FormControl.forwardedAttributes, 'autocomplete'];

  /** The native select. */
  @query('select') readonly selectElement!: HTMLSelectElement;

  /** The value asked for, by the attribute, a script or the user. `null` leaves it to the options. */
  private _wanted: string | null = null;
  /** Whether `_wanted` has had an option. Until then it waits for one. */
  private _found = false;
  private readonly _options = new MutationObserver((records) => this._optionsChanged(records));

  /** Size of the select */
  @property({ type: String, reflect: true }) size: NativeSelectSize = 'default';

  /** The value of the chosen option. The `value` attribute is the value a form reset goes back to. */
  @property({ type: String })
  get value(): string {
    if (!this.selectElement) return this._wanted ?? '';
    this._optionsChanged(this._options.takeRecords());
    return this.selectElement.value;
  }

  set value(value: string) {
    this._wanted = value ?? null;
    this._found = false;
    this._options.takeRecords();
    if (this.selectElement) this._copyOptions();
    this.syncForm();
  }

  protected get control(): HTMLSelectElement | null {
    return this.selectElement;
  }

  protected formValue(): FormValue {
    const option = this.selectElement?.selectedOptions[0];
    if (!option || option.matches(':disabled') || option.closest('optgroup:disabled')) return null;
    return option.value;
  }

  protected override formState(): FormValue {
    return this.getAttribute('autocomplete') === 'off' ? null : this.formValue();
  }

  protected writeControl(): void {
    const select = this.selectElement;
    if (this._wanted === null) return;
    const options = [...select.options];
    // Options may share a value: the one already chosen stays.
    const found =
      options[select.selectedIndex]?.value === this._wanted
        ? select.selectedIndex
        : options.findIndex((option) => option.value === this._wanted);
    if (found >= 0) this._found = true;
    select.selectedIndex = found;
  }

  protected readControl(): void {
    const old = this._wanted;
    this._wanted = this.selectElement.value;
    this._found = true;
    this.requestUpdate('value', old);
  }

  protected resetValue(): void {
    this._wanted = this.getAttribute('value');
    this._found = false;
    // Copies of the options again, so that the `selected` ones are chosen.
    if (this.selectElement) this._copyOptions();
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state === 'string') this.value = state;
  }

  protected override userChange(): void {
    this.dispatchEvent(
      new CustomEvent('select-change', { bubbles: true, composed: true, detail: { value: this.value } }),
    );
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._options.observe(this, { childList: true, subtree: true, attributes: true, characterData: true });
    // Children may have changed while it was out of the page.
    if (this.hasUpdated) this._refresh();
  }

  override disconnectedCallback(): void {
    this._options.disconnect();
    super.disconnectedCallback();
  }

  protected override firstUpdated(): void {
    this._copyOptions();
    this.syncForm();
  }

  render() {
    return html`
      <div part="wrapper" class="wrapper">
        <select
          part="select"
          name=${this.name || nothing}
          ?disabled=${this.isDisabled}
          ?required=${this.required}
        ></select>
        <svg part="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    `;
  }

  private _optionsChanged(records: MutationRecord[]): void {
    // The host's own attributes are not options.
    if (records.some((record) => record.target !== this || record.type !== 'attributes')) this._refresh();
  }

  private _refresh(): void {
    if (!this.selectElement) return;
    this._copyOptions();
    this.syncForm();
  }

  private _copyOptions(): void {
    const select = this.selectElement;
    const options = [...this.children].filter((child) => child.matches('option, optgroup, hr'));
    // A choice whose option has gone is forgotten, as a native select forgets it.
    if (this._found && !options.some((option) => this._offers(option, this._wanted))) {
      this._wanted = null;
      this._found = false;
    }
    select.replaceChildren(...options.map((option) => option.cloneNode(true)));
  }

  private _offers(element: Element, value: string | null): boolean {
    if (element instanceof HTMLOptionElement) return element.value === value;
    return [...element.querySelectorAll('option')].some((option) => option.value === value);
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-native-select': NativeSelect;
  }
}
