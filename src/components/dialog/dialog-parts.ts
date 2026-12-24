import { ContextConsumer } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../button/button.js';
import { TriggerController, triggerStyles } from '../_internal/trigger.js';
import { dialogContext } from './dialog-core.js';

let contentIds = 0;

/**
 * Opens its dialog. Wrap your own control, such as a `shadcn-button`, or put
 * text in it and it becomes the button itself.
 *
 * @element shadcn-dialog-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-dialog-trigger')
export class DialogTrigger extends LitElement {
  static override styles = triggerStyles;

  /** Disables a trigger that holds only text. A control is disabled itself. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  private readonly context = new ContextConsumer(this, {
    context: dialogContext,
    subscribe: true,
    callback: (value) => value.root?.addTrigger(this),
  });

  private readonly trigger = new TriggerController(this, {
    press: () => this.context.value?.root?.pressTrigger(this, true),
    aria: () => {
      const root = this.context.value?.root;
      const content = root?.contentElement;
      if (content && !content.id) content.id = `shadcn-dialog-content-${(contentIds += 1)}`;
      return {
        'aria-haspopup': 'dialog',
        'aria-expanded': String(root?.open === true),
        'aria-controls': root?.open && content ? content.id : null,
      };
    },
  });

  /** The control the trigger wraps, or the trigger itself. */
  get control(): HTMLElement {
    return this.trigger.control;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.context.value?.root?.addTrigger(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.context.value?.root?.removeTrigger(this);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.context.value?.open ? 'open' : 'closed';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * Closes its dialog. Wrap your own control, or put text in it and it becomes the
 * button itself.
 *
 * @element shadcn-dialog-close
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-dialog-close')
export class DialogClose extends LitElement {
  static override styles = triggerStyles;

  /** Disables a close element that holds only text. A control is disabled itself. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  private readonly context = new ContextConsumer(this, { context: dialogContext, subscribe: true });

  private readonly trigger = new TriggerController(this, {
    press: () => this.context.value?.setOpen(false),
  });

  /** The control it wraps, or the element itself. */
  get control(): HTMLElement {
    return this.trigger.control;
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The heading of a dialog. It names the dialog.
 *
 * @element shadcn-dialog-title
 *
 * @slot - Heading text.
 */
@customElement('shadcn-dialog-title')
export class DialogTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-size: var(--font-size-base);
      font-weight: var(--font-medium);
      line-height: 1;
    }

    h2 {
      margin: 0;
      font: inherit;
    }
  `;

  override render() {
    return html`<h2><slot></slot></h2>`;
  }
}

/**
 * Supporting text. It describes the dialog.
 *
 * @element shadcn-dialog-description
 *
 * @slot - Description text.
 */
@customElement('shadcn-dialog-description')
export class DialogDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--muted-foreground);
    }

    ::slotted(a) {
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    ::slotted(a:hover) {
      color: var(--foreground);
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * Groups the title and the description.
 *
 * @element shadcn-dialog-header
 *
 * @slot - Title and description.
 */
@customElement('shadcn-dialog-header')
export class DialogHeader extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The band of actions at the bottom of the content.
 *
 * @element shadcn-dialog-footer
 *
 * @slot - Actions.
 *
 * @csspart close - The close button shown by `show-close-button`.
 */
@customElement('shadcn-dialog-footer')
export class DialogFooter extends LitElement {
  /* On an element inside: a page reset such as `* { margin: 0 }` beats rules on `:host`. */
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    /* The negative margins undo the content's padding. */
    .band {
      display: flex;
      flex-direction: column-reverse;
      gap: var(--spacing-2);
      margin: 0 calc(-1 * var(--spacing-4)) calc(-1 * var(--spacing-4));
      padding: var(--spacing-4);
      border-block-start: 1px solid var(--border);
      border-end-start-radius: var(--radius-xl);
      border-end-end-radius: var(--radius-xl);
      background: color-mix(in oklab, var(--muted) 50%, transparent);
    }

    @media (min-width: 640px) {
      .band {
        flex-direction: row;
        justify-content: flex-end;
      }
    }
  `;

  /** Adds a button that closes the dialog after the actions. */
  @property({ type: Boolean, attribute: 'show-close-button' }) showCloseButton = false;

  /** The text of that button. */
  @property({ type: String, attribute: 'close-label' }) closeLabel = 'Close';

  private readonly context = new ContextConsumer(this, { context: dialogContext, subscribe: true });

  override render() {
    return html`<div class="band">
      <slot></slot>${this.showCloseButton
        ? html`<shadcn-button part="close" variant="outline" @click=${() => this.context.value?.setOpen(false)}
            >${this.closeLabel}</shadcn-button
          >`
        : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-dialog-trigger': DialogTrigger;
    'shadcn-dialog-close': DialogClose;
    'shadcn-dialog-title': DialogTitle;
    'shadcn-dialog-description': DialogDescription;
    'shadcn-dialog-header': DialogHeader;
    'shadcn-dialog-footer': DialogFooter;
  }
}
