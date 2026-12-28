import { LitElement, html, css } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements, whenRegistered } from '../_internal/define.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { joinStyles } from '../_internal/join.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';
import { Button } from '../button/button.js';
import { Input } from '../input/input.js';
import { hasValue, isLabelable, isMuted, watchDisabled } from '../label/association.js';
import { Textarea } from '../textarea/textarea.js';

export type InputGroupAddonAlign = 'inline-start' | 'inline-end' | 'block-start' | 'block-end';

/** Parts of a group that decorate the control. */
const addons = '[data-slot="input-group-addon"], [slot="prefix"], [slot="suffix"]';

/**
 * A control with text, icons or buttons inside its border. The group shows the
 * focus, invalid and disabled state of its control, and pressing an add-on
 * focuses it.
 *
 * Put a `shadcn-input-group-input` or `shadcn-input-group-textarea` in it, and
 * the add-ons as `shadcn-input-group-addon`. A `shadcn-input`, `shadcn-textarea`
 * or native control works too.
 *
 * @element shadcn-input-group
 *
 * @slot - The control and the add-ons.
 * @slot prefix - Content before the control.
 * @slot suffix - Content after the control.
 *
 * @csspart input-group - The bordered box.
 * @csspart addon - The boxes around the `prefix` and `suffix` slots.
 * @csspart prefix - The box around the `prefix` slot.
 * @csspart suffix - The box around the `suffix` slot.
 */
@customElement('shadcn-input-group')
export class InputGroup extends LitElement {
  // A button group joins the box to its neighbours; see `_internal/join.ts`.
  static joinable = true;
  static joinGrows = true;

  static styles = [css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      width: 100%;
      min-width: 0;
      height: var(--spacing-8);
      font-family: var(--font-sans);
      background-color: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
      border: 1px solid var(--input);
      border-radius: var(--radius-lg);
      outline: none;
      transition:
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .group[data-multiline] {
      height: auto;
    }

    .group[data-block] {
      flex-direction: column;
      align-items: stretch;
      height: auto;
    }

    .group[data-focus] {
      ${focusStyle}
    }

    .group[data-invalid] {
      ${invalidStyle}
    }

    .group[data-disabled] {
      opacity: 0.5;
      background-color: light-dark(
        color-mix(in oklab, var(--input) 50%, transparent),
        color-mix(in oklab, var(--input) 80%, transparent)
      );
    }

    /* The group draws the border and the ring, so the control draws neither. */
    ::slotted([data-slot='input-group-control']) {
      flex: 1 1 0%;
      min-width: 0;
      --ring: transparent;
      --destructive: transparent;
      --input-bg: transparent;
      --input-border: transparent;
      --input-border-radius: 0;
      --textarea-bg: transparent;
      --textarea-border: transparent;
      --textarea-border-radius: 0;
    }

    .group[data-block] ::slotted([data-slot='input-group-control']) {
      flex: none;
      width: 100%;
    }

    ::slotted(input[data-slot='input-group-control']),
    ::slotted(select[data-slot='input-group-control']),
    ::slotted(textarea[data-slot='input-group-control']) {
      box-sizing: border-box;
      align-self: stretch;
      font: inherit;
      font-size: var(--font-size-base);
      color: var(--_field-text, var(--foreground));
      background: transparent;
      border: 0;
      border-radius: 0;
      outline: none;
      box-shadow: none;
    }

    /* Below this width, smaller text makes iOS zoom in on focus. */
    @media (min-width: 768px) {
      ::slotted(input[data-slot='input-group-control']),
      ::slotted(select[data-slot='input-group-control']),
      ::slotted(textarea[data-slot='input-group-control']) {
        font-size: var(--font-size-sm);
      }
    }

    ::slotted(textarea[data-slot='input-group-control']) {
      min-height: 4rem;
      resize: none;
    }

    /* A page reset takes the padding off a native control, so the room is made around it. */
    .group[data-native]:not([data-block], [data-start]) {
      padding-inline-start: var(--spacing-2-5);
    }

    .group[data-native]:not([data-block], [data-end]) {
      padding-inline-end: var(--spacing-2-5);
    }

    .group[data-start]:not([data-block]) ::slotted([data-slot='input-group-control']) {
      margin-inline-start: var(--spacing-1);
    }

    .group[data-end]:not([data-block]) ::slotted([data-slot='input-group-control']) {
      margin-inline-end: var(--spacing-1);
    }

    .group[data-block] ::slotted(input[data-slot='input-group-control']),
    .group[data-block] ::slotted(select[data-slot='input-group-control']),
    .group[data-block] ::slotted(textarea[data-slot='input-group-control']) {
      align-self: center;
      width: calc(100% - 2 * var(--spacing-2-5));
      min-height: var(--spacing-8);
    }

    .group[data-block] ::slotted(textarea[data-slot='input-group-control']) {
      min-height: 4rem;
    }

    ::slotted([data-align='inline-start']),
    ::slotted([data-align='block-start']),
    .addon.start {
      order: -1;
    }

    ::slotted([data-align='inline-end']),
    ::slotted([data-align='block-end']),
    .addon.end {
      order: 1;
    }

    .addon {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      padding-block: var(--spacing-1-5);
      white-space: nowrap;
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      color: var(--muted-foreground);
      cursor: text;
      -webkit-user-select: none;
      user-select: none;
    }

    .addon.start {
      padding-inline-start: var(--spacing-2);
    }

    .addon.end {
      padding-inline-end: var(--spacing-2);
    }

    .addon.empty {
      display: none;
    }

    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;
    }
  `, joinStyles];

  @state() private _focused = false;

  private _marked: HTMLElement | null = null;
  private _stops: (() => void)[] = [];

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.group') });
    this.addEventListener('click', this._focusFromAddon);
    this.addEventListener('focusin', this._showFocus);
    this.addEventListener('focusout', () => (this._focused = false));
  }

  /** The control the group is about. */
  get control(): HTMLElement | null {
    const found = [...this.querySelectorAll<HTMLElement>('*')].filter((element) => {
      const addon = element.closest(addons);
      return !addon || !this.contains(addon);
    });
    return found.find(hasValue) ?? null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    const observer = new MutationObserver(() => this.requestUpdate());
    observer.observe(this, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['align', 'data-align', 'aria-invalid', 'data-invalid', 'disabled', 'data-disabled'],
    });
    this._stops = [() => observer.disconnect(), watchDisabled(this, () => this.requestUpdate())];
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this._stops.forEach((stop) => stop());
    this._stops = [];
    super.disconnectedCallback();
  }

  render() {
    whenRegistered(this.querySelectorAll(':not(:defined)'), () => this.requestUpdate());
    const control = this.control;
    const has = (selector: string) => this.querySelector(`:scope > ${selector}`) !== null;
    const prefix = has('[slot="prefix"]');
    const suffix = has('[slot="suffix"]');
    const start = prefix || has('[data-align="inline-start"]');
    const end = suffix || has('[data-align="inline-end"]');
    const blockStart = has('[data-align="block-start"]');
    const blockEnd = has('[data-align="block-end"]');
    this._mark(control, { start, end, 'block-start': blockStart, 'block-end': blockEnd });

    const invalid =
      control !== null &&
      (control.hasAttribute('data-invalid') || (control.getAttribute('aria-invalid') ?? 'false') !== 'false');
    const disabled = isMuted(this, control) || this.matches('[data-disabled]:not([data-disabled="false"])');
    const multiline = control instanceof Textarea || control?.localName === 'textarea';

    return html`
      <div
        part="input-group"
        class="group"
        role="group"
        data-join-target
        ?data-focus=${this._focused}
        ?data-invalid=${invalid}
        ?data-disabled=${disabled}
        ?data-multiline=${multiline}
        ?data-block=${blockStart || blockEnd}
        ?data-native=${control?.matches('input, select, textarea') ?? false}
        ?data-start=${start}
        ?data-end=${end}
      >
        <div part="addon prefix" class="addon start ${prefix ? '' : 'empty'}">
          <slot name="prefix"></slot>
        </div>
        <slot></slot>
        <div part="addon suffix" class="addon end ${suffix ? '' : 'empty'}">
          <slot name="suffix"></slot>
        </div>
      </div>
    `;
  }

  /** Tells the control where it sits, for its padding. */
  private _mark(control: HTMLElement | null, sides: Record<string, boolean>): void {
    if (this._marked && this._marked !== control) {
      for (const name of ['data-slot', ...Object.keys(sides).map((side) => `data-addon-${side}`)]) {
        mirrorAttribute(this._marked, name, null);
      }
    }
    this._marked = control;
    if (!control) return;
    mirrorAttribute(control, 'data-slot', 'input-group-control');
    for (const [side, present] of Object.entries(sides)) {
      mirrorAttribute(control, `data-addon-${side}`, present ? '' : null);
    }
  }

  private _showFocus(event: FocusEvent): void {
    const path = event.composedPath();
    const control = this.control;
    this._focused = control !== null && path.includes(control) && (path[0] as Element).matches(':focus-visible');
  }

  private _focusFromAddon(event: Event): void {
    if (event.defaultPrevented) return;
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(this)).filter((node) => node instanceof Element);
    const onAddon = inside.some((node) => node.matches('[data-slot="input-group-addon"], .addon'));
    const onControl = inside.some(
      (node) => node.matches('a[href], input, textarea, select, button, [tabindex]') || isLabelable(node),
    );
    if (onAddon && !onControl) this.control?.focus();
  }
}

/**
 * Text, icons or buttons inside an input group, beside or above and below the
 * control. Its order in the markup does not matter, but put the control first so
 * that Tab reaches it before the buttons.
 *
 * @element shadcn-input-group-addon
 *
 * @slot - Text, icons, `kbd`, or `shadcn-input-group-button`.
 *
 * @csspart addon - The box around the content.
 */
@customElement('shadcn-input-group-addon')
export class InputGroupAddon extends LitElement {
  static styles = css`
    :host {
      display: flex;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .addon {
      box-sizing: border-box;
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-2);
      padding-block: var(--spacing-1-5);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      color: var(--muted-foreground);
      cursor: text;
      -webkit-user-select: none;
      user-select: none;
    }

    :host([align='inline-start']) .addon {
      padding-inline-start: var(--spacing-2);
    }

    :host([align='inline-end']) .addon {
      padding-inline-end: var(--spacing-2);
    }

    :host([align='inline-start'][data-has-button]) .addon {
      padding-inline-start: 0.2rem;
    }

    :host([align='inline-end'][data-has-button]) .addon {
      padding-inline-end: 0.2rem;
    }

    :host([align='block-start']) .addon,
    :host([align='block-end']) .addon {
      justify-content: flex-start;
      padding-inline: var(--spacing-2-5);
    }

    :host([align='block-start']) .addon {
      padding-block-start: var(--spacing-2);
    }

    :host([align='block-end']) .addon {
      padding-block-end: var(--spacing-2);
    }

    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;
    }
  `;

  /** Where the add-on sits */
  @property({ type: String, reflect: true }) align: InputGroupAddonAlign = 'inline-start';

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'input-group-addon');
  }

  protected override updated(): void {
    this.setAttribute('data-align', this.align);
  }

  render() {
    return html`<div part="addon" class="addon" role="group"><slot @slotchange=${this._findButton}></slot></div>`;
  }

  private _findButton(event: Event): void {
    const elements = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true });
    this.toggleAttribute(
      'data-has-button',
      elements.some((element) => element.matches('button') || element instanceof Button),
    );
  }
}

/**
 * A small button for an add-on. It is a `shadcn-button` that is `ghost` and `xs`
 * unless told otherwise.
 *
 * @element shadcn-input-group-button
 *
 * @slot - Button content.
 *
 * @csspart button - The native button, or the link when `href` is set.
 */
@customElement('shadcn-input-group-button')
export class InputGroupButton extends Button {
  static override styles = css`
    ${Button.styles}
      .button.ghost {
        color: var(--button-color, inherit);
      }

      @media (hover: hover) {
        .button.ghost:hover {
          color: var(--button-color, var(--foreground));
        }
      }

      .button.size-xs,
      .button.size-icon-xs {
        height: var(--spacing-6);
        border-radius: var(--button-border-radius, calc(var(--radius) - 3px));
      }

      .button.size-icon-xs {
        --_icon-size: 1rem;
      }

      .button.size-xs {
        --_padding: var(--spacing-1-5);
        --_icon-size: 0.875rem;
        gap: var(--spacing-1);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      .button.size-sm,
      .button.size-icon-sm {
        height: var(--spacing-8);
        border-radius: var(--button-border-radius, var(--radius-lg));
      }

      .button.size-sm {
        --_icon-size: 1rem;
        --_padding: var(--spacing-2-5);
        gap: var(--spacing-1-5);
        font-size: var(--font-size-sm);
      }
  `;

  constructor() {
    super();
    this.variant = 'ghost';
    this.size = 'xs';
  }
}

/**
 * Plain text or an icon with text in an add-on.
 *
 * @element shadcn-input-group-text
 *
 * @slot - The text.
 *
 * @csspart text - The box around the text.
 */
@customElement('shadcn-input-group-text')
export class InputGroupText extends LitElement {
  static styles = css`
    :host {
      display: inline-flex;
    }

    :host([hidden]) {
      display: none;
    }

    .text {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      color: var(--muted-foreground);
    }

    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
      pointer-events: none;
    }
  `;

  render() {
    return html`<span part="text" class="text"><slot></slot></span>`;
  }
}

/**
 * The input of an input group: a `shadcn-input` without its own border.
 *
 * @element shadcn-input-group-input
 *
 * @fires input - The native event, as the user edits.
 * @fires change - The native event, when the user commits a value.
 *
 * @csspart input - The native input.
 */
@customElement('shadcn-input-group-input')
export class InputGroupInput extends Input {
  static override styles = css`
    ${Input.styles}
      :host {
        flex: 1 1 0%;
      }

      input,
      input:focus-visible,
      input:disabled,
      input[aria-invalid]:not([aria-invalid='false']) {
        height: 1.875rem;
        background-color: transparent;
        border: 0;
        border-radius: 0;
        box-shadow: none;
      }

      /* The group is already faded. */
      input:disabled {
        opacity: 1;
      }

      :host([data-addon-start]) input {
        padding-inline-start: var(--spacing-1-5);
      }

      :host([data-addon-end]) input {
        padding-inline-end: var(--spacing-1-5);
      }

      :host([data-addon-block-start]) input {
        height: auto;
        padding-block-end: var(--spacing-3);
      }

      :host([data-addon-block-end]) input {
        height: auto;
        padding-block-start: var(--spacing-3);
      }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'input-group-control');
  }
}

/**
 * The textarea of an input group: a `shadcn-textarea` without its own border.
 *
 * @element shadcn-input-group-textarea
 *
 * @fires input - The native event, as the user edits.
 * @fires change - The native event, when the user commits a value.
 *
 * @csspart textarea - The native textarea.
 */
@customElement('shadcn-input-group-textarea')
export class InputGroupTextarea extends Textarea {
  static override styles = css`
    ${Textarea.styles}
      :host {
        flex: 1 1 0%;
      }

      textarea,
      textarea:focus-visible,
      textarea:disabled,
      textarea[aria-invalid]:not([aria-invalid='false']) {
        padding-block: var(--spacing-2);
        background-color: transparent;
        border: 0;
        border-radius: 0;
        box-shadow: none;
        resize: none;
      }

      textarea:disabled {
        opacity: 1;
      }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('data-slot', 'input-group-control');
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-input-group': InputGroup;
    'shadcn-input-group-addon': InputGroupAddon;
    'shadcn-input-group-button': InputGroupButton;
    'shadcn-input-group-text': InputGroupText;
    'shadcn-input-group-input': InputGroupInput;
    'shadcn-input-group-textarea': InputGroupTextarea;
  }
}
