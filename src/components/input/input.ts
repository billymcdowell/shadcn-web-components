import { css, html, nothing, type PropertyValues } from 'lit';
import { property, query } from 'lit/decorators.js';
import { isComposing } from '../_internal/composing.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormControl, type FormValue } from '../_internal/form-control.js';
import { blocksImplicitSubmission, submitImplicitly } from '../_internal/implicit-submission.js';
import { observeRoot } from '../_internal/naming.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type InputType =
  | 'text'
  | 'email'
  | 'password'
  | 'search'
  | 'tel'
  | 'url'
  | 'number'
  | 'date'
  | 'time'
  | 'datetime-local'
  | 'month'
  | 'week'
  | 'file';

/**
 * A single-line form control around a native `input`. It takes part in forms:
 * its value is submitted under `name`, it validates as the native input does,
 * resets to its `value` attribute, and Enter submits the form.
 *
 * `inputmode`, `enterkeyhint`, `spellcheck`, `autocapitalize` and `autocorrect`
 * are passed to the native input. Name it with a `<label>`, a `shadcn-label`,
 * `aria-label` or `aria-labelledby`.
 *
 * @element shadcn-input
 *
 * @fires input - The native event, as the user edits.
 * @fires change - The native event, when the user commits a value.
 * @fires input-change - Deprecated: use `input`. Detail `{ value }`.
 * @fires input-focus - Deprecated: use `focus`.
 * @fires input-blur - Deprecated: use `blur`.
 *
 * @csspart input - The native input.
 *
 * @cssprop --input-bg - Background color override
 * @cssprop --input-color - Text color override
 * @cssprop --input-border - Border color override
 * @cssprop --input-border-radius - Corner radius override
 */
@customElement('shadcn-input')
export class Input extends FormControl {
  static styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    input {
      box-sizing: border-box;
      width: 100%;
      min-width: 0;
      height: var(--spacing-8);
      margin: 0;
      padding: var(--spacing-1) var(--spacing-2-5);
      font-family: var(--font-sans);
      font-size: var(--font-size-base);
      line-height: 1.5rem;
      color: var(--input-color, var(--_field-text, var(--foreground)));
      background-color: var(--input-bg, light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent)));
      border: 1px solid var(--input-border, var(--input));
      border-radius: var(--input-border-radius, var(--radius-lg));
      outline: none;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    /* Below this width, smaller text makes iOS zoom in on focus. */
    @media (min-width: 768px) {
      input {
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }
    }

    input::placeholder {
      color: var(--muted-foreground);
    }

    input::file-selector-button {
      height: var(--spacing-6);
      padding: 0;
      margin-block: 0;
      margin-inline: 0 var(--spacing-1);
      font-family: inherit;
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      color: var(--foreground);
      background: transparent;
      border: 0;
    }

    input:focus-visible {
      ${focusStyle}
    }

    input:disabled {
      pointer-events: none;
      cursor: not-allowed;
      opacity: 0.5;
      background-color: var(
        --input-bg,
        light-dark(
          color-mix(in oklab, var(--input) 50%, transparent),
          color-mix(in oklab, var(--input) 80%, transparent)
        )
      );
    }

    input[aria-invalid]:not([aria-invalid='false']) {
      ${invalidStyle}
    }
  `;

  static override forwardedAttributes: readonly string[] = [
    ...FormControl.forwardedAttributes,
    'autocapitalize',
    'autocorrect',
    'enterkeyhint',
    'inputmode',
    'spellcheck',
  ];

  /** The native input. */
  @query('input') readonly inputElement!: HTMLInputElement;

  private _value = '';
  private _stopWatchingList?: () => void;

  /** Input type */
  @property({ type: String }) type: InputType = 'text';

  /** Placeholder text */
  @property({ type: String }) placeholder = '';

  /** Whether the value cannot be edited. A read-only input is not validated. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /**
   * Shows the input as invalid.
   *
   * @deprecated Set `aria-invalid="true"`, or use `setCustomValidity()` to also block the form.
   */
  @property({ type: Boolean }) error = false;

  /** Autofill hint */
  @property({ type: String }) autocomplete = '';

  /** Shortest value the form accepts */
  @property({ type: Number }) minlength?: number;

  /** Longest value the user can type */
  @property({ type: Number }) maxlength?: number;

  /** Regular expression the value has to match */
  @property({ type: String }) pattern?: string;

  /** Lowest number, date or time */
  @property({ type: String }) min?: string;

  /** Highest number, date or time */
  @property({ type: String }) max?: string;

  /** Step between allowed numbers, dates or times */
  @property({ type: String }) step?: string;

  /** The `id` of a `datalist` of suggestions, in the same document or shadow root as the input. */
  @property({ type: String }) list?: string;

  /** File types a file input offers */
  @property({ type: String }) accept?: string;

  /** Whether a file or email input takes several values */
  @property({ type: Boolean }) multiple = false;

  /** The current value. The `value` attribute is the value a form reset goes back to. */
  @property({ type: String })
  get value(): string {
    return this._value;
  }

  set value(value: string) {
    this._value = value ?? '';
    this.syncForm();
  }

  /** The value a form reset goes back to: the `value` attribute, as a property. */
  get defaultValue(): string {
    return this.getAttribute('value') ?? '';
  }

  set defaultValue(value: string) {
    this.setAttribute('value', value ?? '');
  }

  /** The chosen files of a file input. */
  get files(): FileList | null {
    return this.inputElement?.files ?? null;
  }

  get selectionStart(): number | null {
    return this.inputElement?.selectionStart ?? null;
  }

  set selectionStart(start: number | null) {
    if (this.inputElement) this.inputElement.selectionStart = start;
  }

  get selectionEnd(): number | null {
    return this.inputElement?.selectionEnd ?? null;
  }

  set selectionEnd(end: number | null) {
    if (this.inputElement) this.inputElement.selectionEnd = end;
  }

  /** Selects the whole value. */
  select(): void {
    this.inputElement?.select();
  }

  setSelectionRange(start: number | null, end: number | null, direction?: 'forward' | 'backward' | 'none'): void {
    this.inputElement?.setSelectionRange(start, end, direction);
  }

  /** Whether Enter in another field leaves the form alone because of this one. */
  get blocksImplicitSubmission(): boolean {
    return blocksImplicitSubmission(this.type);
  }

  protected get control(): HTMLInputElement | null {
    return this.inputElement;
  }

  protected formValue(): FormValue {
    if (this.type !== 'file') return this.value;
    if (!this.name) return null;
    // As a native file input does, one entry per file and an empty one for none.
    const files = this.files?.length
      ? [...this.files]
      : [new File([], '', { type: 'application/octet-stream' })];
    const data = new FormData();
    for (const file of files) data.append(this.name, file);
    return data;
  }

  protected override formState(): FormValue {
    // Passwords are not kept, and a script cannot fill a file input.
    const forget = this.type === 'password' || this.type === 'file' || this.autocomplete === 'off';
    return forget ? null : this.value;
  }

  protected override get forcedInvalid(): boolean {
    return this.error;
  }

  protected writeControl(): void {
    const input = this.inputElement;
    const type = this.type || 'text';
    // The value is checked against the type, which may not have rendered yet.
    if (input.type !== type) input.type = type;
    // A script may only empty a file input.
    if (type === 'file' && this._value) this._value = input.value;
    if (input.value !== this._value) input.value = this._value;
    this._value = input.value;
  }

  protected readControl(): void {
    const old = this._value;
    this._value = this.inputElement.value;
    this.requestUpdate('value', old);
  }

  protected resetValue(): void {
    // Also drops text the value cannot show, such as half a number.
    if (this.inputElement) this.inputElement.value = '';
    this.value = this.getAttribute('value') ?? '';
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state === 'string') this.value = state;
  }

  protected override userInput(): void {
    const detail = { value: this.value };
    this.dispatchEvent(new CustomEvent('input-change', { bubbles: true, composed: true, detail }));
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._stopWatchingList = observeRoot(this, ({ ids, touched }) => {
      const source = this.list ? this._listSource() : null;
      if (this.list && (ids || (source && touched.has(source)))) this._copyList();
    });
  }

  override disconnectedCallback(): void {
    this._stopWatchingList?.();
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('list')) this._copyList();
  }

  render() {
    return html`
      <input
        part="input"
        type=${this.type || 'text'}
        name=${this.name || nothing}
        placeholder=${this.placeholder || nothing}
        ?disabled=${this.isDisabled}
        ?readonly=${this.readonly}
        ?required=${this.required}
        ?multiple=${this.multiple}
        autocomplete=${this.autocomplete || nothing}
        minlength=${this.minlength ?? nothing}
        maxlength=${this.maxlength ?? nothing}
        pattern=${this.pattern ?? nothing}
        min=${this.min ?? nothing}
        max=${this.max ?? nothing}
        step=${this.step ?? nothing}
        accept=${this.accept ?? nothing}
        list=${this.list ? 'list' : nothing}
        @keydown=${this._handleKeydown}
        @focus=${this._handleFocus}
        @blur=${this._handleBlur}
      />
      ${this.list ? html`<datalist id="list"></datalist>` : nothing}
    `;
  }

  // An `id` does not reach into a shadow root, so the suggestions are copied in.
  private _copyList(): void {
    const copy = this.renderRoot.querySelector('datalist');
    if (!copy || !this.list) return;
    const source = this._listSource();
    const options = source instanceof HTMLDataListElement ? [...source.options] : [];
    copy.replaceChildren(...options.map((option) => option.cloneNode(true)));
  }

  private _listSource(): HTMLElement | null {
    const root = this.getRootNode() as Document | ShadowRoot;
    return root.getElementById?.(this.list!) ?? null;
  }

  private _handleKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || isComposing(event) || this.type === 'file') return;
    // Once the event is over: any listener on the way out may still cancel it.
    setTimeout(() => {
      if (!event.defaultPrevented && this.form) submitImplicitly(this.form);
    });
  }

  private _handleFocus(originalEvent: FocusEvent): void {
    const detail = { originalEvent };
    this.dispatchEvent(new CustomEvent('input-focus', { bubbles: true, composed: true, detail }));
  }

  private _handleBlur(originalEvent: FocusEvent): void {
    const detail = { originalEvent };
    this.dispatchEvent(new CustomEvent('input-blur', { bubbles: true, composed: true, detail }));
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-input': Input;
  }
}
