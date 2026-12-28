import { css, html, nothing, type PropertyValues } from 'lit';
import { property, query } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormControl, type FormValue } from '../_internal/form-control.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

/**
 * A multi-line form control around a native `textarea`. It takes part in forms:
 * its value is submitted under `name`, it validates as the native textarea does
 * and resets to its `value` attribute.
 *
 * It grows with its content where the browser supports `field-sizing: content`.
 * Elsewhere it keeps its starting height, scrolls, and can be resized by hand.
 *
 * `inputmode`, `enterkeyhint`, `spellcheck`, `autocapitalize`, `autocorrect` and
 * `wrap` are passed to the native textarea. Name it with a `<label>`, a
 * `shadcn-label`, a `shadcn-field`, `aria-label` or `aria-labelledby`.
 *
 * @element shadcn-textarea
 *
 * @fires input - The native event, as the user edits.
 * @fires change - The native event, when the user commits a value.
 * @fires textarea-change - Deprecated: use `input`. Detail `{ value }`.
 * @fires textarea-focus - Deprecated: use `focus`.
 * @fires textarea-blur - Deprecated: use `blur`.
 *
 * @csspart textarea - The native textarea.
 *
 * @cssprop --textarea-bg - Background color override
 * @cssprop --textarea-color - Text color override
 * @cssprop --textarea-border - Border color override
 * @cssprop --textarea-border-radius - Corner radius override
 * @cssprop --textarea-min-height - Minimum height override, 4rem by default
 */
@customElement('shadcn-textarea')
export class Textarea extends FormControl {
  static styles = css`
    :host {
      display: block;
      box-sizing: border-box;
      /* As wide as its text otherwise, where the layout does not stretch it. */
      width: 100%;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    textarea {
      display: block;
      box-sizing: border-box;
      field-sizing: content;
      width: 100%;
      min-width: 0;
      min-height: var(--textarea-min-height, 4rem);
      margin: 0;
      padding: var(--spacing-2) var(--spacing-2-5);
      font-family: var(--font-sans);
      font-size: var(--font-size-base);
      line-height: 1.5rem;
      color: var(--textarea-color, var(--_field-text, var(--foreground)));
      background-color: var(
        --textarea-bg,
        light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent))
      );
      border: 1px solid var(--textarea-border, var(--input));
      border-radius: var(--textarea-border-radius, var(--radius-lg));
      outline: none;
      resize: vertical;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    /* Below this width, smaller text makes iOS zoom in on focus. */
    @media (min-width: 768px) {
      textarea {
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }
    }

    textarea::placeholder {
      color: var(--muted-foreground);
    }

    textarea:focus-visible {
      ${focusStyle}
    }

    textarea:disabled {
      cursor: not-allowed;
      opacity: 0.5;
      background-color: var(
        --textarea-bg,
        light-dark(
          color-mix(in oklab, var(--input) 50%, transparent),
          color-mix(in oklab, var(--input) 80%, transparent)
        )
      );
    }

    textarea[aria-invalid]:not([aria-invalid='false']) {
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
    'wrap',
  ];

  /** The native textarea. */
  @query('textarea') readonly textareaElement!: HTMLTextAreaElement;

  private _value = '';

  /** Placeholder text */
  @property({ type: String }) placeholder = '';

  /** Whether the value cannot be edited. A read-only textarea is not validated. */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /**
   * Shows the textarea as invalid.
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

  /** Lines shown at the start. The textarea still grows where the browser can. */
  @property({ type: Number }) rows?: number;

  /** Width in characters, for a textarea whose width the page sets to `auto` */
  @property({ type: Number }) cols?: number;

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

  get selectionStart(): number | null {
    return this.textareaElement?.selectionStart ?? null;
  }

  set selectionStart(start: number | null) {
    if (this.textareaElement) this.textareaElement.selectionStart = start ?? 0;
  }

  get selectionEnd(): number | null {
    return this.textareaElement?.selectionEnd ?? null;
  }

  set selectionEnd(end: number | null) {
    if (this.textareaElement) this.textareaElement.selectionEnd = end ?? 0;
  }

  /** Selects the whole value. */
  select(): void {
    this.textareaElement?.select();
  }

  setSelectionRange(start: number | null, end: number | null, direction?: 'forward' | 'backward' | 'none'): void {
    this.textareaElement?.setSelectionRange(start, end, direction);
  }

  protected get control(): HTMLTextAreaElement | null {
    return this.textareaElement;
  }

  protected formValue(): FormValue {
    return this.value;
  }

  protected override formState(): FormValue {
    return this.autocomplete === 'off' ? null : this.value;
  }

  protected override get forcedInvalid(): boolean {
    return this.error;
  }

  protected writeControl(): void {
    const textarea = this.textareaElement;
    if (textarea.value !== this._value) textarea.value = this._value;
    // The native textarea normalises line breaks.
    this._value = textarea.value;
  }

  protected readControl(): void {
    const old = this._value;
    this._value = this.textareaElement.value;
    this.requestUpdate('value', old);
  }

  protected resetValue(): void {
    this.value = this.getAttribute('value') ?? '';
  }

  protected restoreValue(state: FormValue): void {
    if (typeof state === 'string') this.value = state;
  }

  protected override userInput(): void {
    this._announce('textarea-change', { value: this.value });
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    // Growing with the content ignores `rows`, so it becomes the smallest height.
    // Set through the style object, which a content security policy allows.
    if (changed.has('rows')) {
      const lines = `calc(${Number(this.rows)}lh + 1rem + 2px)`;
      this.textareaElement.style.minHeight = this.rows ? `max(var(--textarea-min-height, 0px), ${lines})` : '';
    }
  }

  render() {
    return html`
      <textarea
        part="textarea"
        name=${this.name || nothing}
        placeholder=${this.placeholder || nothing}
        ?disabled=${this.isDisabled}
        ?readonly=${this.readonly}
        ?required=${this.required}
        autocomplete=${this.autocomplete || nothing}
        minlength=${this.minlength ?? nothing}
        maxlength=${this.maxlength ?? nothing}
        rows=${this.rows ?? nothing}
        cols=${this.cols ?? nothing}
        @focus=${this._handleFocus}
        @blur=${this._handleBlur}
      ></textarea>
    `;
  }

  private _announce(name: string, detail: object): void {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
  }

  private _handleFocus(originalEvent: FocusEvent): void {
    this._announce('textarea-focus', { originalEvent });
  }

  private _handleBlur(originalEvent: FocusEvent): void {
    this._announce('textarea-blur', { originalEvent });
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-textarea': Textarea;
  }
}
