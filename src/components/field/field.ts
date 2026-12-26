import { LitElement, html, css, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements, whenRegistered } from '../_internal/define.js';
import { mirrorAttribute, NamingController, observeRoot } from '../_internal/naming.js';
import { focusStyle } from '../_internal/state-styles.js';
import { associate, hasValue, isLabelable, isMuted, watchDisabled } from '../label/association.js';
import { Label } from '../label/label.js';

export type FieldOrientation = 'vertical' | 'horizontal' | 'responsive';
export type FieldLegendVariant = 'legend' | 'label';
export type FieldErrorValue = string | { message?: string } | undefined;

/* Upstream's light red is under 4.5:1 on some tints, so it is darkened. */
const errorColor = css`light-dark(color-mix(in oklab, var(--destructive) 85%, var(--foreground)), var(--destructive))`;

/** Content that is read, not operated: a control in it is not the field's. */
const aside = [
  '[data-slot="field-description"]',
  '[data-slot="field-error"]',
  '[data-slot="input-group-addon"]',
  '[slot="label"]',
  '[slot="helper"]',
  '[slot="error"]',
].join(', ');

const isWritten = (element: Element): boolean =>
  element.childElementCount > 0 || (element.textContent ?? '').trim() !== '';

/** Whether there is something to read: content in the element, or errors it was given. */
const hasContent = (element: Element): boolean =>
  !element.hasAttribute('hidden') &&
  (isWritten(element) || (element instanceof FieldError && element.messages.length > 0));

/**
 * A control with its label, description and error. The label names the control,
 * and the description and error describe it. The control may be native, a shadcn
 * form control, or inside a `shadcn-input-group`, and may be added later.
 *
 * Put the parts and the control inside. The `label`, `helper` and `error`
 * attributes do the same for simple text.
 *
 * `required` draws the asterisk after the `label` attribute. It does not make the
 * control required: set `required` on the control.
 *
 * @element shadcn-field
 *
 * @slot - The control and the field parts.
 * @slot label - Label content, instead of a `shadcn-field-label`.
 * @slot helper - Help text, hidden while there is an error.
 * @slot error - Error message, instead of a `shadcn-field-error`.
 *
 * @csspart field - The box around the content.
 * @csspart label - The label made from the `label` attribute or slot.
 * @csspart helper - The help text made from the `helper` attribute or slot.
 * @csspart error - The error made from the `error` attribute or slot.
 */
@customElement('shadcn-field')
export class Field extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-width: 0;
      font-family: var(--font-sans);
    }

    :host([hidden]) {
      display: none;
    }

    :host([data-invalid]:not([data-invalid='false'])) {
      color: ${errorColor};
      /* Its control's text is in the colour of the text around it, as upstream. */
      --_field-text: ${errorColor};
    }

    :host([data-disabled]:not([data-disabled='false'])) {
      --field-muted-opacity: 0.5;
    }

    .field {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
    }

    :host([data-card]) .field {
      padding: var(--spacing-2-5);
    }

    .label {
      display: block;
      width: fit-content;
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.375;
      -webkit-user-select: none;
      user-select: none;
      opacity: var(--field-muted-opacity, 1);
    }

    .helper {
      font-size: var(--font-size-sm);
      line-height: 1.5;
      color: var(--muted-foreground);
    }

    .error {
      font-size: var(--font-size-sm);
      line-height: 1.5;
      color: ${errorColor};
    }

    .hidden {
      display: none;
    }

    :host([orientation='horizontal']) {
      --field-description-wrap: balance;
    }

    :host([orientation='horizontal']) .field {
      flex-direction: row;
      align-items: center;
    }

    :host([orientation='horizontal'][data-has-content]) .field {
      align-items: flex-start;
    }

    :host([orientation='horizontal']) ::slotted([data-slot='field-label']) {
      flex: 1 1 auto;
    }

    @container field-group (min-width: 28rem) {
      :host([orientation='responsive']) {
        --field-description-wrap: balance;
      }

      :host([orientation='responsive']) .field {
        flex-direction: row;
        align-items: center;
      }

      :host([orientation='responsive'][data-has-content]) .field {
        align-items: flex-start;
      }

      :host([orientation='responsive']) ::slotted([data-slot='field-label']) {
        flex: 1 1 auto;
      }
    }
  `;

  /** How the label and the control are laid out. `responsive` turns horizontal in a wide `shadcn-field-group`. */
  @property({ type: String, reflect: true }) orientation: FieldOrientation = 'vertical';

  /** Colours the field's text as invalid, as `data-invalid="true"` does. Set `aria-invalid` on the control too. */
  @property({ type: Boolean, reflect: true }) invalid = false;

  /** Label text */
  @property({ type: String }) label?: string;

  /** Help text */
  @property({ type: String }) helper?: string;

  /** Error message. While set, the help text is hidden. */
  @property({ type: String }) error?: string;

  /** Draws an asterisk after the `label` attribute */
  @property({ type: Boolean }) required = false;

  private _control: HTMLElement | null = null;
  private _stops: (() => void)[] = [];

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.field') });
    this.addEventListener('click', this._pressLabel);
  }

  /** The control the field labels: the one a label points at, else the first inside. */
  get control(): HTMLElement | null {
    const root = this.getRootNode() as Document | ShadowRoot;
    const pointed = this._own('[data-slot="field-label"][for], shadcn-label[for], label[for]')
      .map((label) => root.getElementById?.(label.getAttribute('for')!))
      .find((element) => element && this.contains(element));
    if (pointed) return pointed;
    const inside = this._own<HTMLElement>('*').filter((element) => {
      const around = element.closest(aside);
      return !around || !this.contains(around);
    });
    return inside.find(hasValue) ?? inside.find(isLabelable) ?? null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'field');
    this._stops = [
      observeRoot(this, ({ touched }) => {
        if (touched.has(this)) this.requestUpdate();
      }),
      watchDisabled(this, () => this.requestUpdate()),
    ];
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._stops.forEach((stop) => stop());
    this._stops = [];
    if (this._control) associate(this._control, this, null);
    this._control = null;
    super.disconnectedCallback();
  }

  protected override updated(): void {
    this._sync();
  }

  render() {
    const slotted = (name: string) => this.querySelector(`:scope > [slot="${name}"]`);
    const error = Boolean(this.error) || Boolean(slotted('error'));
    const label = this.label || slotted('label');
    const helper = this.helper || slotted('helper');
    return html`
      <div part="field" class="field" role="group">
        ${label
          ? html`<label
              part="label"
              class="label"
              aria-disabled=${this.hasAttribute('data-disabled') ? 'true' : nothing}
            >
              <slot name="label"
                >${this.label}${this.required ? html`<span aria-hidden="true"> *</span>` : nothing}</slot
              >
            </label>`
          : nothing}
        <slot></slot>
        ${helper
          ? html`<div part="helper" class="helper ${error ? 'hidden' : ''}">
              <slot name="helper">${this.helper}</slot>
            </div>`
          : nothing}
        ${error
          ? html`<div part="error" class="error" role="alert"><slot name="error">${this.error}</slot></div>`
          : nothing}
      </div>
    `;
  }

  private _own<T extends Element = Element>(selector: string): T[] {
    return [...this.querySelectorAll<T>(selector)].filter(
      (element) => element.closest('[data-slot="field"]') === this,
    );
  }

  // The label made from the `label` attribute or slot presses the control.
  private _pressLabel(event: Event): void {
    const path = event.composedPath().filter((node) => node instanceof Element);
    const onLabel = path.some((node) => node.getAttribute('part') === 'label' && node.getRootNode() === this.renderRoot);
    if (!onLabel || path.some((node) => node.matches('a[href]'))) return;
    this._control?.focus();
    this._control?.click();
  }

  private _sync(): void {
    if (!this.isConnected) return;
    whenRegistered(this.querySelectorAll(':not(:defined)'), () => this.requestUpdate());
    const control = this.control;
    if (this._control && this._control !== control) associate(this._control, this, null);
    this._control = control;

    const errors = this._own('[data-slot="field-error"], [slot="error"]').filter(hasContent);
    const invalid = Boolean(this.error) || errors.length > 0;
    const wrapped = this.parentElement?.closest('[data-slot="field-label"], shadcn-label, label');
    if (control) {
      associate(control, this, {
        labels: [
          ...this._own('[slot="label"]'),
          ...this._own('label:not([for])').filter((label) => !label.contains(control)),
        ],
        fallbackLabels: wrapped ? [] : this._own('shadcn-field-title'),
        labelText: this.label,
        descriptions: [
          ...(invalid ? [] : this._own('[slot="helper"]')),
          ...this._own('[data-slot="field-description"]'),
          ...errors,
        ],
        descriptionText: [invalid ? '' : this.helper, this.error].filter(Boolean).join(' '),
      });
    }

    mirrorAttribute(this, 'data-invalid', this.invalid || invalid ? 'true' : null);
    // Asked of the field and not the control, whose ancestors include what is set here.
    mirrorAttribute(this, 'data-disabled', control && isMuted(this, control) ? 'true' : null);
    // A title looks muted with the field, so it says why, as a label does.
    const muted = this.matches('[data-disabled]:not([data-disabled="false"])');
    for (const title of this._own('shadcn-field-title')) mirrorAttribute(title, 'aria-disabled', muted ? 'true' : null);
    mirrorAttribute(this, 'data-card', this.parentElement?.matches('shadcn-field-label') ? '' : null);
    const content = this.querySelector(':scope > shadcn-field-content');
    mirrorAttribute(this, 'data-has-content', content ? '' : null);
    for (const label of this._own('shadcn-label, shadcn-field-label')) (label as Partial<Label>).syncControl?.();
  }
}

/**
 * The label of a field, or of any control it points at with `for`. It does what
 * `shadcn-label` does. Put a whole `shadcn-field` inside it to make a card that
 * can be pressed to choose the control; the control then takes its name from the
 * card's `shadcn-field-title`.
 *
 * @element shadcn-field-label
 *
 * @slot - Label text, or a `shadcn-field`.
 *
 * @csspart label - The box around the content.
 */
@customElement('shadcn-field-label')
export class FieldLabel extends Label {
  static override styles = css`
    ${Label.styles}
      .label {
        width: fit-content;
        line-height: 1.375;
      }

      :host([data-card]) {
        display: block;
        width: 100%;
      }

      :host([data-card]) .label {
        box-sizing: border-box;
        flex-direction: column;
        align-items: stretch;
        width: 100%;
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        transition:
          background-color var(--transition-fast),
          border-color var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      @media (hover: hover) {
        :host([data-card]:not([data-disabled])) .label:hover {
          background-color: color-mix(in oklab, var(--muted) 50%, transparent);
        }
      }

      :host([data-card][data-checked]) .label {
        border-color: light-dark(
          color-mix(in oklab, var(--primary) 30%, transparent),
          color-mix(in oklab, var(--primary) 20%, transparent)
        );
        background-color: light-dark(
          color-mix(in oklab, var(--primary) 5%, transparent),
          color-mix(in oklab, var(--primary) 10%, transparent)
        );
      }

      :host([data-card][data-focus]) .label {
        ${focusStyle}
      }
  `;

  private _root?: Node;
  private readonly _checks = new MutationObserver(() => this._showChecked());

  constructor() {
    super();
    this.addEventListener('focusin', (event) => {
      const visible = (event.composedPath()[0] as Element).matches(':focus-visible');
      this.toggleAttribute('data-focus', visible);
    });
    this.addEventListener('focusout', () => this.removeAttribute('data-focus'));
  }

  protected override get labelSource(): Element {
    return this.querySelector('shadcn-field-title') ?? this;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'field-label');
    // Choosing one radio unchecks another, which says nothing itself.
    this._root = this.getRootNode();
    this._root.addEventListener('change', this._showChecked);
    this._root.addEventListener('reset', this._afterReset);
    this._checks.observe(this, { subtree: true, attributeFilter: ['checked', 'aria-checked', 'data-state', 'data-checked'] });
  }

  override disconnectedCallback(): void {
    this._root?.removeEventListener('change', this._showChecked);
    this._root?.removeEventListener('reset', this._afterReset);
    this._checks.disconnect();
    super.disconnectedCallback();
  }

  override syncControl(): void {
    super.syncControl();
    mirrorAttribute(this, 'data-card', this.querySelector(':scope > shadcn-field') ? '' : null);
    this._showChecked();
  }

  private _showChecked = (): void => {
    const control = this.control as (HTMLElement & { checked?: boolean }) | null;
    const checked = this.hasAttribute('data-card') && control?.checked === true;
    mirrorAttribute(this, 'data-checked', checked ? '' : null);
  };

  // The controls change after the event.
  private _afterReset = (): void => {
    setTimeout(this._showChecked);
  };
}

/**
 * Help text for a field. It describes the field's control.
 *
 * @element shadcn-field-description
 *
 * @slot - The text. Links are underlined.
 *
 * @csspart description - The box around the text.
 */
@customElement('shadcn-field-description')
export class FieldDescription extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .description {
      margin: 0;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-normal, 400);
      line-height: 1.5;
      text-align: start;
      text-wrap: var(--field-description-wrap, wrap);
      color: var(--muted-foreground);
    }

    :host(:nth-last-child(2)) .description {
      margin-block-start: -0.25rem;
    }

    :host([data-after-legend]) .description {
      margin-block-start: -0.375rem;
    }

    ::slotted(a) {
      color: inherit;
      /* Important: a page reset's a { text-decoration: none } would unmark the link. */
      text-decoration-line: underline !important;
      text-underline-offset: 4px;
    }

    ::slotted(a:hover) {
      color: var(--primary);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'field-description');
  }

  render() {
    return html`<div part="description" class="description"><slot></slot></div>`;
  }
}

/**
 * The error of a field. It is an alert, so it is announced when it appears, and
 * it describes the field's control only while it has content. Write the message
 * inside it, or set `errors`; several are shown as a list.
 *
 * @element shadcn-field-error
 *
 * @slot - The message. When there is one, `errors` is not shown.
 *
 * @csspart error - The box around the message.
 */
@customElement('shadcn-field-error')
export class FieldError extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    /* Out of the flow, so that an empty error takes no gap but can still be announced. */
    :host([data-empty]) {
      position: absolute;
    }

    .error {
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-normal, 400);
      line-height: 1.5;
      color: ${errorColor};
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-1);
      margin: 0;
      padding: 0;
      padding-inline-start: var(--spacing-4);
      list-style: disc;
    }
  `;

  /** Errors to show, such as a validator's. Messages that repeat are shown once. */
  @property({ attribute: false }) errors?: readonly FieldErrorValue[];

  private _stop?: () => void;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'field-error');
    if (!this.hasAttribute('role')) this.setAttribute('role', 'alert');
    this._stop = observeRoot(this, ({ touched }) => {
      if (touched.has(this)) this.requestUpdate();
    });
  }

  override disconnectedCallback(): void {
    this._stop?.();
    super.disconnectedCallback();
  }

  render() {
    return html`<div part="error" class="error"><slot></slot>${isWritten(this) ? nothing : this._list()}</div>`;
  }

  protected override updated(): void {
    mirrorAttribute(this, 'data-empty', hasContent(this) ? null : '');
    // The field cannot see a change in here.
    this.closest<LitElement>('[data-slot="field"]')?.requestUpdate();
  }

  /** The messages of `errors`, without repeats. */
  get messages(): string[] {
    const messages = (this.errors ?? []).map((error) => (typeof error === 'string' ? error : error?.message));
    return [...new Set(messages.filter((message): message is string => Boolean(message)))];
  }

  private _list() {
    const messages = this.messages;
    if (messages.length < 2) return messages[0] ?? nothing;
    return html`<ul>
      ${messages.map((message) => html`<li>${message}</li>`)}
    </ul>`;
  }
}

/**
 * A stack of fields. It is the container that `responsive` fields measure.
 * Set `data-slot="checkbox-group"` for the closer spacing of a list of choices.
 *
 * @element shadcn-field-group
 *
 * @slot - Fields, field sets and separators.
 *
 * @csspart field-group - The box around the content.
 */
@customElement('shadcn-field-group')
export class FieldGroup extends LitElement {
  static styles = css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
      container: field-group / inline-size;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-5);
    }

    :host([data-nested]) .group {
      gap: var(--spacing-4);
    }

    :host([data-slot='checkbox-group']) .group {
      gap: var(--spacing-3);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.toggleAttribute('data-nested', Boolean(this.parentElement?.closest('shadcn-field-group')));
  }

  render() {
    return html`<div part="field-group" class="group"><slot></slot></div>`;
  }
}

/**
 * Fields that belong together, under a `shadcn-field-legend`. It is a group named
 * by the legend and described by a `shadcn-field-description` directly inside it.
 * `disabled` disables the controls inside, as on a `fieldset`.
 *
 * @element shadcn-field-set
 *
 * @slot - The legend, a description and the fields.
 *
 * @csspart field-set - The group.
 */
@customElement('shadcn-field-set')
export class FieldSet extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .content {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-4);
    }

    :host([data-choices]) .content {
      gap: var(--spacing-3);
    }
  `;

  /** Disables every control inside */
  @property({ type: Boolean, reflect: true }) disabled = false;

  private readonly _disabledHere = new Set<Element>();
  private _stop?: () => void;

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('[role="group"]'),
      labelledBy: () => [this.querySelector(':scope > shadcn-field-legend')],
      describedBy: () => this.querySelectorAll(':scope > shadcn-field-description'),
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._stop = observeRoot(this, ({ touched }) => {
      if (touched.has(this)) this.requestUpdate();
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._stop?.();
    super.disconnectedCallback();
  }

  render() {
    return html`
      <div part="field-set" role="group">
        <slot name="legend"></slot>
        <div class="content"><slot></slot></div>
      </div>
    `;
  }

  protected override updated(): void {
    this._disableControls();
    const choices = this.querySelector(':scope > [data-slot="checkbox-group"], :scope > shadcn-radio-group');
    mirrorAttribute(this, 'data-choices', choices ? '' : null);
    for (const description of this.querySelectorAll(':scope > shadcn-field-description')) {
      const before = description.previousElementSibling;
      const after = before?.localName === 'shadcn-field-legend' && before.getAttribute('variant') !== 'label';
      description.toggleAttribute('data-after-legend', after);
    }
  }

  private _disableControls(): void {
    for (const element of this._disabledHere) {
      if (this.disabled && this.contains(element)) continue;
      element.removeAttribute('disabled');
      this._disabledHere.delete(element);
    }
    if (!this.disabled) return;
    for (const element of this.querySelectorAll('*')) {
      if (element.hasAttribute('disabled') || !(isLabelable(element) || 'disabled' in element)) continue;
      element.setAttribute('disabled', '');
      this._disabledHere.add(element);
    }
  }
}

/**
 * The title of a `shadcn-field-set`.
 *
 * @element shadcn-field-legend
 *
 * @slot - The title.
 *
 * @csspart legend - The box around the title.
 */
@customElement('shadcn-field-legend')
export class FieldLegend extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .legend {
      margin-block-end: var(--spacing-1-5);
      font-family: var(--font-sans);
      font-size: var(--font-size-base);
      font-weight: var(--font-medium);
      line-height: 1.5;
    }

    :host([variant='label']) .legend {
      font-size: var(--font-size-sm);
    }
  `;

  /** `label` is the size of a field label */
  @property({ type: String, reflect: true }) variant: FieldLegendVariant = 'legend';

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.parentElement?.localName === 'shadcn-field-set') this.slot = 'legend';
  }

  render() {
    return html`<div part="legend" class="legend"><slot></slot></div>`;
  }
}

/**
 * The column beside a control that holds its label or title and description.
 *
 * @element shadcn-field-content
 *
 * @slot - The label or title and the description.
 *
 * @csspart field-content - The box around the content.
 */
@customElement('shadcn-field-content')
export class FieldContent extends LitElement {
  static styles = css`
    :host {
      display: flex;
      flex: 1 1 0%;
      flex-direction: column;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .content {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-0-5);
      line-height: 1.375;
    }
  `;

  render() {
    return html`<div part="field-content" class="content"><slot></slot></div>`;
  }
}

/**
 * A heading for a field that is not a `label` element, as in a card inside a
 * `shadcn-field-label`. It names the control only if nothing else does.
 *
 * @element shadcn-field-title
 *
 * @slot - The title.
 *
 * @csspart field-title - The box around the title.
 */
@customElement('shadcn-field-title')
export class FieldTitle extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .title {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      width: fit-content;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.375;
      opacity: var(--field-muted-opacity, 1);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'field-label');
  }

  render() {
    return html`<div part="field-title" class="title"><slot></slot></div>`;
  }
}

/**
 * A line between fields, with optional text in the middle of it.
 *
 * @element shadcn-field-separator
 *
 * @slot - Text on the line.
 *
 * @csspart separator - The box around the line and the text.
 * @csspart content - The text.
 *
 * @cssprop --field-separator-background - What the text covers the line with, the page background by default
 */
@customElement('shadcn-field-separator')
export class FieldSeparator extends LitElement {
  static styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .separator {
      position: relative;
      height: var(--spacing-5);
      margin-block: -0.5rem;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
    }

    .line {
      position: absolute;
      inset-inline: 0;
      inset-block-start: 50%;
      border-block-start: 1px solid var(--border);
    }

    .content {
      position: relative;
      display: block;
      width: fit-content;
      margin-inline: auto;
      padding-inline: var(--spacing-2);
      line-height: var(--spacing-5);
      color: var(--muted-foreground);
      background-color: var(--field-separator-background, var(--background));
    }

    .content.empty {
      display: none;
    }
  `;

  private _stop?: () => void;

  override connectedCallback(): void {
    super.connectedCallback();
    this._stop = observeRoot(this, ({ touched }) => {
      if (touched.has(this)) this.requestUpdate();
    });
  }

  override disconnectedCallback(): void {
    this._stop?.();
    super.disconnectedCallback();
  }

  render() {
    return html`
      <div part="separator" class="separator">
        <div class="line" role="separator"></div>
        <span part="content" class="content ${isWritten(this) ? '' : 'empty'}"><slot></slot></span>
      </div>
    `;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-field': Field;
    'shadcn-field-label': FieldLabel;
    'shadcn-field-description': FieldDescription;
    'shadcn-field-error': FieldError;
    'shadcn-field-group': FieldGroup;
    'shadcn-field-set': FieldSet;
    'shadcn-field-legend': FieldLegend;
    'shadcn-field-content': FieldContent;
    'shadcn-field-title': FieldTitle;
    'shadcn-field-separator': FieldSeparator;
  }
}
