import { css, html, nothing } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormElement } from '../_internal/form-element.js';
import { requestSubmit, reset } from '../_internal/form-methods.js';
import { isDefaultButtonForNativeFields } from '../_internal/implicit-submission.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
export type ButtonSize = 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';

/** Attributes of the button that change how its form is submitted. */
const submitterAttributes = ['formaction', 'formenctype', 'formmethod', 'formnovalidate', 'formtarget'];

/**
 * A button, or with `href` a link that looks like one. It takes part in forms as
 * a native button does.
 *
 * `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-expanded`,
 * `aria-haspopup`, `aria-pressed` and `aria-controls` set on the element reach
 * the button inside it.
 *
 * With `type="submit"`, `event.submitter` in the form's `submit` listener is a
 * hidden native button with the same `name`, `value` and `form*` attributes.
 *
 * @element shadcn-button
 *
 * @fires {MouseEvent} click - The native event.
 * @fires button-click - Deprecated: use `click`. Detail `{ originalEvent }`.
 *
 * @slot - Button content. Mark an icon beside text with `data-icon="inline-start"` or `"inline-end"`.
 *
 * @csspart button - The native button, or the link when `href` is set.
 *
 * @cssprop --button-bg - Background color override
 * @cssprop --button-color - Text color override
 * @cssprop --button-border - Border color override
 * @cssprop --button-border-radius - Corner radius override
 */
@customElement('shadcn-button')
export class Button extends FormElement {
  static styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    form {
      display: contents;
    }

    .button {
      --_icon-size: 1rem;
      --_padding: var(--spacing-2-5);
      --_icon-padding: var(--spacing-2);
      box-sizing: border-box;
      display: inline-flex;
      flex: 1 0 auto;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1-5);
      height: var(--spacing-8);
      margin: 0;
      padding: 0;
      padding-inline: var(--_padding);
      white-space: nowrap;
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
      font-weight: var(--font-medium);
      line-height: 1.25rem;
      text-decoration: none;
      -webkit-user-select: none;
      user-select: none;
      cursor: pointer;
      color: var(--button-color, var(--foreground));
      background-color: transparent;
      background-clip: padding-box;
      border: 1px solid var(--button-border, transparent);
      border-radius: var(--button-border-radius, var(--radius-lg));
      outline: none;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast),
        transform var(--transition-fast);
    }

    .button:active:not([aria-haspopup]) {
      transform: translateY(1px);
    }

    /* Variants */
    .default {
      color: var(--button-color, var(--primary-foreground));
      background-color: var(--button-bg, var(--primary));
    }

    .outline {
      border-color: var(--button-border, light-dark(var(--border), var(--input)));
      background-color: var(
        --button-bg,
        light-dark(var(--background), color-mix(in oklab, var(--input) 30%, transparent))
      );
    }

    .outline[aria-expanded='true'] {
      background-color: var(--button-bg, light-dark(var(--muted), color-mix(in oklab, var(--input) 30%, transparent)));
    }

    .secondary {
      color: var(--button-color, var(--secondary-foreground));
      background-color: var(--button-bg, var(--secondary));
    }

    .ghost {
      background-color: var(--button-bg, transparent);
    }

    .ghost[aria-expanded='true'] {
      background-color: var(--button-bg, var(--muted));
    }

    .destructive {
      /*
       * Upstream's red is under 4.5:1 on its own tint, on the light page and on
       * the dark popover, so it is moved towards the text colour.
       */
      color: var(--button-color, color-mix(in oklab, var(--destructive) 85%, var(--foreground)));
      background-color: var(
        --button-bg,
        light-dark(
          color-mix(in oklab, var(--destructive) 10%, transparent),
          color-mix(in oklab, var(--destructive) 20%, transparent)
        )
      );
    }

    .link {
      color: var(--button-color, var(--primary));
      background-color: var(--button-bg, transparent);
      text-underline-offset: 4px;
    }

    @media (hover: hover) {
      .default:hover {
        background-color: var(--button-bg, color-mix(in oklab, var(--primary) 80%, transparent));
      }

      .outline:hover {
        background-color: var(--button-bg, light-dark(var(--muted), color-mix(in oklab, var(--input) 50%, transparent)));
      }

      .secondary:hover {
        background-color: var(--button-bg, color-mix(in oklch, var(--secondary), var(--foreground) 5%));
      }

      .ghost:hover {
        background-color: var(
          --button-bg,
          light-dark(var(--muted), color-mix(in oklab, var(--muted) 50%, transparent))
        );
      }

      .destructive:hover {
        /* The stronger tint needs darker text than the resting one. */
        color: var(--button-color, color-mix(in oklab, var(--destructive) 75%, var(--foreground)));
        background-color: var(
          --button-bg,
          light-dark(
            color-mix(in oklab, var(--destructive) 20%, transparent),
            color-mix(in oklab, var(--destructive) 30%, transparent)
          )
        );
      }

      .link:hover {
        text-decoration: underline;
      }
    }

    /* Sizes */
    .size-xs,
    .size-icon-xs {
      --_icon-size: 0.75rem;
      height: var(--spacing-6);
      border-radius: var(--button-border-radius, min(var(--radius-md), 10px));
    }

    .size-xs {
      --_padding: var(--spacing-2);
      --_icon-padding: var(--spacing-1-5);
      gap: var(--spacing-1);
      font-size: var(--font-size-xs);
      line-height: 1rem;
    }

    .size-sm,
    .size-icon-sm {
      height: var(--spacing-7);
      border-radius: var(--button-border-radius, min(var(--radius-md), 12px));
    }

    .size-sm {
      --_icon-size: 0.875rem;
      --_icon-padding: var(--spacing-1-5);
      gap: var(--spacing-1);
      font-size: 0.8rem;
      line-height: 1.5;
    }

    .size-lg,
    .size-icon-lg {
      height: var(--spacing-9);
    }

    .size-icon,
    .size-icon-xs,
    .size-icon-sm,
    .size-icon-lg {
      --_padding: 0;
      --_icon-padding: 0;
      aspect-ratio: 1;
    }

    .icon-start {
      padding-inline-start: var(--_icon-padding);
    }

    .icon-end {
      padding-inline-end: var(--_icon-padding);
    }

    .button:focus-visible {
      ${focusStyle}
    }

    .destructive:focus-visible {
      border-color: color-mix(in oklab, var(--destructive) 40%, transparent);
      box-shadow: 0 0 0 3px
        light-dark(
          color-mix(in oklab, var(--destructive) 20%, transparent),
          color-mix(in oklab, var(--destructive) 40%, transparent)
        );
    }

    .button[aria-invalid]:not([aria-invalid='false']) {
      ${invalidStyle}
    }

    .button:disabled,
    .button[aria-disabled='true'] {
      pointer-events: none;
      opacity: 0.5;
      cursor: default;
    }

    ::slotted(svg) {
      width: var(--_icon-size);
      height: var(--_icon-size);
      flex-shrink: 0;
      pointer-events: none;
    }
  `;

  @query('.button') private _control!: HTMLElement | null;

  private _listeningTo: HTMLFormElement | null = null;

  // The page's styles beat `::slotted()`, so the space beside a marked icon is
  // taken off the button's own padding.
  @state() private _iconStart = false;
  @state() private _iconEnd = false;

  /** Visual style variant of the button */
  @property({ type: String }) variant: ButtonVariant = 'default';

  /** Size variant of the button */
  @property({ type: String }) size: ButtonSize = 'default';

  /** What the button does in a form */
  @property({ type: String }) type: 'button' | 'submit' | 'reset' = 'button';

  /** Submitted under `name` when this button submits its form */
  @property({ type: String }) value = '';

  /** Makes the element a link to this URL */
  @property({ type: String }) href?: string;

  /** Where a link opens */
  @property({ type: String }) target?: string;

  /** Relationship of a link to its target */
  @property({ type: String }) rel?: string;

  /** Makes a link download its target, under this file name if not empty */
  @property({ type: String }) download?: string;

  /** Whether Enter in a field of the form can press this button. */
  get isSubmitButton(): boolean {
    return !this._isLink && this.type === 'submit';
  }

  protected get control(): HTMLElement | null {
    return this._control;
  }

  // `== null` because removing the attribute sets the property to null.
  private get _isLink(): boolean {
    return this.href != null;
  }

  formAssociatedCallback(form: HTMLFormElement | null): void {
    this._listeningTo?.removeEventListener('keydown', this._handleFieldKeydown);
    this._listeningTo = form;
    form?.addEventListener('keydown', this._handleFieldKeydown);
  }

  render() {
    const icons = `${this._iconStart ? ' icon-start' : ''}${this._iconEnd ? ' icon-end' : ''}`;
    const classes = `button ${this.variant} size-${this.size}${icons}`;
    const content = html`<slot @slotchange=${this._findIcons}></slot>`;

    if (this._isLink) {
      return html`<a
        part="button"
        class=${classes}
        href=${this.isDisabled ? nothing : this.href!}
        target=${this.target ?? nothing}
        rel=${this.rel ?? nothing}
        download=${this.download ?? nothing}
        role=${this.isDisabled ? 'link' : nothing}
        aria-disabled=${this.isDisabled ? 'true' : nothing}
        @click=${this._handleClick}
        >${content}</a
      >`;
    }

    // The shadow form gives the button its native behaviour: it submits or
    // resets once every click listener has had the chance to cancel. It has no
    // role, or a heading or table header around the button would lose its name.
    const type = this.type === 'submit' || this.type === 'reset' ? this.type : 'button';
    return html`<form role="none" novalidate @submit=${this._handleSubmit} @reset=${this._handleReset}>
      <button part="button" class=${classes} type=${type} ?disabled=${this.isDisabled} @click=${this._handleClick}>
        ${content}
      </button>
    </form>`;
  }

  private _findIcons(event: Event): void {
    const marked = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).map((each) => each.getAttribute('data-icon'));
    this._iconStart = marked.includes('inline-start');
    this._iconEnd = marked.includes('inline-end');
  }

  private _handleClick(originalEvent: MouseEvent): void {
    this.dispatchEvent(
      new CustomEvent('button-click', { bubbles: true, composed: true, detail: { originalEvent } }),
    );
  }

  private _handleSubmit(event: Event): void {
    event.preventDefault();
    const form = this.form;
    if (!form) return;

    // Only a native button can be the submitter, so one stands in for this one.
    const submitter = document.createElement('button');
    submitter.type = 'submit';
    submitter.hidden = true;
    submitter.name = this.name;
    submitter.value = this.value;
    for (const attribute of submitterAttributes) {
      const value = this.getAttribute(attribute);
      if (value !== null) submitter.setAttribute(attribute, value);
    }
    // In the button's place where possible, which keeps the order of the form data.
    if (form.contains(this)) this.after(submitter);
    else form.append(submitter);
    try {
      requestSubmit(form, submitter);
    } finally {
      submitter.remove();
    }
  }

  private _handleReset(event: Event): void {
    event.preventDefault();
    if (this.form) reset(this.form);
  }

  private _handleFieldKeydown = (event: KeyboardEvent): void => {
    const field = event.composedPath()[0];
    if (event.key !== 'Enter' || event.isComposing) return;
    if (!(field instanceof HTMLInputElement) || field.form !== this.form) return;
    setTimeout(() => {
      if (event.defaultPrevented || !this.form) return;
      if (isDefaultButtonForNativeFields(this.form, this)) this.click();
    });
  };
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-button': Button;
  }
}
