import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../button/button.js';
import type { ButtonSize, ButtonVariant } from '../button/button.js';
import { dimmedOverlayStyles, LabelledModalContent, modalStyles } from '../_internal/modal.js';
import { NamingController, ownPart } from '../_internal/naming.js';
import { TriggerController, triggerStyles } from '../_internal/trigger.js';
import { Dialog, dialogContext } from '../dialog/dialog-core.js';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog-parts.js';

export type AlertDialogSize = 'default' | 'sm';

const alertDialogContext = createContext<{ size: AlertDialogSize }>('shadcn-alert-dialog');

/**
 * A modal question that needs an answer. A press outside does not close it;
 * Escape does.
 *
 * @element shadcn-alert-dialog
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} alert-dialog-open-change - Before a
 * user action opens or closes it. Cancelable. Detail `{ open, reason }`.
 * @fires open - Deprecated: use `alert-dialog-open-change`. Does not bubble.
 * @fires close - Deprecated: use `alert-dialog-open-change`. Does not bubble.
 */
@customElement('shadcn-alert-dialog')
export class AlertDialog extends Dialog {
  protected override readonly openChangeEvent = 'alert-dialog-open-change';
}

/**
 * Opens its alert dialog.
 *
 * @element shadcn-alert-dialog-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-alert-dialog-trigger')
export class AlertDialogTrigger extends DialogTrigger {}

/**
 * The panel, an `alertdialog` named by `shadcn-alert-dialog-title` and described
 * by `shadcn-alert-dialog-description`. When it opens, focus goes to the element
 * with `autofocus`, else to `shadcn-alert-dialog-cancel`.
 *
 * @element shadcn-alert-dialog-content
 *
 * @slot - Header and footer.
 *
 * @csspart overlay - The dimmed layer behind the panel.
 * @csspart content - The panel.
 */
@customElement('shadcn-alert-dialog-content')
export class AlertDialogContent extends LabelledModalContent {
  static override styles = [
    modalStyles,
    dimmedOverlayStyles,
    css`
      dialog {
        padding-block: var(--spacing-4);
      }

      .panel {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        flex-shrink: 0;
        gap: var(--spacing-4);
        width: 100%;
        max-width: min(20rem, 100% - 2rem);
        margin: auto;
        padding: var(--spacing-4);
        border-radius: var(--radius-xl);
        background: var(--popover);
        color: var(--popover-foreground);
        box-shadow: 0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent);
      }

      @media (min-width: 640px) {
        :host([size='default']) .panel {
          max-width: 24rem;
        }
      }

      @keyframes shadcn-modal-zoom-in {
        from {
          opacity: 0;
          transform: scale(0.95);
        }
      }

      @keyframes shadcn-modal-zoom-out {
        to {
          opacity: 0;
          transform: scale(0.95);
        }
      }

      dialog[data-state='open'] .panel {
        animation: shadcn-modal-zoom-in 100ms ease;
      }

      dialog[data-state='closed'] .panel {
        animation: shadcn-modal-zoom-out 100ms ease forwards;
      }
    `,
  ];

  protected readonly titleElement = 'shadcn-alert-dialog-title';
  protected readonly descriptionElement = 'shadcn-alert-dialog-description';
  protected override readonly dialogRole = 'alertdialog';

  /** `sm` is narrower, centres the header and puts the two actions side by side. */
  @property({ type: String, reflect: true }) size: AlertDialogSize = 'default';

  private readonly sizes = new ContextProvider(this, {
    context: alertDialogContext,
    initialValue: { size: 'default' as AlertDialogSize },
  });

  protected override get dismissOnOutsidePress() {
    return false;
  }

  /** The harmless answer, so that Enter pressed too soon does no harm. */
  protected override initialFocus(panel: HTMLElement): void {
    const cancel = ownPart(this, 'shadcn-alert-dialog-cancel') as AlertDialogCancel | undefined;
    if (cancel && !this.querySelector('[autofocus]')) {
      cancel.control.focus();
      if (cancel.matches(':focus-within')) return;
    }
    super.initialFocus(panel);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('size')) this.sizes.setValue({ size: this.size });
  }
}

/**
 * An icon above the title, or beside it on a wide screen.
 *
 * @element shadcn-alert-dialog-media
 *
 * @slot - An icon or image.
 *
 * @csspart media - The tinted square. Style this, not the element.
 */
@customElement('shadcn-alert-dialog-media')
export class AlertDialogMedia extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
    }

    :host([hidden]) {
      display: none;
    }

    .media {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: var(--spacing-10);
      height: var(--spacing-10);
      margin-block-end: var(--spacing-2);
      border-radius: var(--radius-md);
      background: var(--muted);
    }

    ::slotted(svg) {
      width: 1.5rem;
      height: 1.5rem;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    // The header lays itself out around it.
    this.dataset.slot = 'media';
  }

  override render() {
    return html`<div class="media" part="media"><slot></slot></div>`;
  }
}

/**
 * Groups the media, the title and the description.
 *
 * @element shadcn-alert-dialog-header
 *
 * @slot - Media, title and description.
 */
@customElement('shadcn-alert-dialog-header')
export class AlertDialogHeader extends DialogHeader {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-items: center;
      column-gap: var(--spacing-4);
      row-gap: var(--spacing-1-5);
      text-align: center;
    }

    @media (min-width: 640px) {
      :host([data-size='default']) .header {
        justify-items: start;
        text-align: start;
      }

      :host([data-size='default']) .has-media {
        grid-template-columns: auto minmax(0, 1fr);
        grid-template-rows: auto 1fr;
      }

      :host([data-size='default']) .has-media ::slotted(*) {
        grid-column: 2;
      }

      :host([data-size='default']) .has-media ::slotted([data-slot='media']) {
        grid-column: 1;
        grid-row: 1 / span 2;
      }
    }
  `;

  private readonly sizes = new ContextConsumer(this, { context: alertDialogContext, subscribe: true });

  protected override updated(): void {
    this.dataset.size = this.sizes.value?.size ?? 'default';
  }

  private onSlotChange(event: Event): void {
    const slot = event.currentTarget as HTMLSlotElement;
    const media = slot.assignedElements({ flatten: true }).some((each) => each.matches('[data-slot="media"]'));
    slot.parentElement?.classList.toggle('has-media', media);
  }

  override render() {
    // Read here, so that a change of size renders again.
    void this.sizes.value;
    return html`<div class="header"><slot @slotchange=${this.onSlotChange}></slot></div>`;
  }
}

/**
 * The question. It names the dialog.
 *
 * @element shadcn-alert-dialog-title
 *
 * @slot - Heading text.
 */
@customElement('shadcn-alert-dialog-title')
export class AlertDialogTitle extends DialogTitle {
  static override styles = css`
    ${DialogTitle.styles}

    :host {
      line-height: 1.5rem;
    }
  `;
}

/**
 * What will happen. It describes the dialog.
 *
 * @element shadcn-alert-dialog-description
 *
 * @slot - Description text.
 */
@customElement('shadcn-alert-dialog-description')
export class AlertDialogDescription extends DialogDescription {
  static override styles = css`
    ${DialogDescription.styles}

    :host {
      text-wrap: balance;
    }

    @media (min-width: 768px) {
      :host {
        text-wrap: pretty;
      }
    }
  `;
}

/**
 * The band of actions at the bottom: put the cancel first.
 *
 * @element shadcn-alert-dialog-footer
 *
 * @slot - Cancel and action.
 */
@customElement('shadcn-alert-dialog-footer')
export class AlertDialogFooter extends DialogFooter {
  static override styles = css`
    ${DialogFooter.styles}

    :host([data-size='sm']) .band {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  `;

  constructor() {
    super();
    new ContextConsumer(this, {
      context: alertDialogContext,
      subscribe: true,
      callback: ({ size }) => (this.dataset.size = size),
    });
  }
}

/**
 * An answer: it closes the dialog. With text alone it draws a button; around a
 * control of your own it only adds the behaviour.
 */
abstract class AlertDialogAnswer extends LitElement {
  static override styles = css`
    ${triggerStyles}

    shadcn-button {
      flex: auto;
    }
  `;

  /** Disables the button. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The look of the button it draws. */
  @property({ type: String, reflect: true }) variant: ButtonVariant = 'default';

  /** The size of the button it draws. */
  @property({ type: String, reflect: true }) size: ButtonSize = 'default';

  private readonly dialog = new ContextConsumer(this, { context: dialogContext, subscribe: true });

  private readonly trigger = new TriggerController(this, {
    press: () => this.dialog.value?.setOpen(false),
    own: () => this.renderRoot.querySelector<HTMLElement>('shadcn-button'),
  });

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
  }

  /** The button that is pressed: yours, or the one it draws. */
  get control(): HTMLElement {
    return this.trigger.control;
  }

  override render() {
    if (this.trigger.slottedControl) return html`<slot></slot>`;
    return html`<shadcn-button part="button" variant=${this.variant} size=${this.size} ?disabled=${this.disabled}
      ><slot></slot
    ></shadcn-button>`;
  }
}

/**
 * Answers no, and closes the dialog. Focus starts here.
 *
 * @element shadcn-alert-dialog-cancel
 *
 * @slot - The label, or your own control.
 *
 * @csspart button - The `shadcn-button` it draws around a label.
 */
@customElement('shadcn-alert-dialog-cancel')
export class AlertDialogCancel extends AlertDialogAnswer {
  constructor() {
    super();
    this.variant = 'outline';
  }
}

/**
 * Answers yes, and closes the dialog. To keep it open, for work that may fail,
 * call `preventDefault()` on its `click` event, and set `open` to `false` on the
 * `shadcn-alert-dialog` when the work is done.
 *
 * @element shadcn-alert-dialog-action
 *
 * @slot - The label, or your own control.
 *
 * @csspart button - The `shadcn-button` it draws around a label.
 */
@customElement('shadcn-alert-dialog-action')
export class AlertDialogAction extends AlertDialogAnswer {}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-alert-dialog': AlertDialog;
    'shadcn-alert-dialog-trigger': AlertDialogTrigger;
    'shadcn-alert-dialog-content': AlertDialogContent;
    'shadcn-alert-dialog-media': AlertDialogMedia;
    'shadcn-alert-dialog-header': AlertDialogHeader;
    'shadcn-alert-dialog-title': AlertDialogTitle;
    'shadcn-alert-dialog-description': AlertDialogDescription;
    'shadcn-alert-dialog-footer': AlertDialogFooter;
    'shadcn-alert-dialog-cancel': AlertDialogCancel;
    'shadcn-alert-dialog-action': AlertDialogAction;
  }
}
