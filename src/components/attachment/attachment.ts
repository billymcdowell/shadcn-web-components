import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { Button } from '../button/button.js';
import { customElement, defineElements } from '../_internal/define.js';
import { rendered, tabbableElements } from '../_internal/focus.js';
import { FormElement } from '../_internal/form-element.js';
import { NamingController } from '../_internal/naming.js';
import { noScrollbar } from '../../styles/no-scrollbar.js';
import { registerScrollFadeProperties, scrollFade } from '../../styles/scroll-fade.js';
import { shimmer } from '../../styles/shimmer.js';

export type AttachmentState = 'idle' | 'uploading' | 'processing' | 'error' | 'done';
export type AttachmentSize = 'default' | 'sm' | 'xs';
export type AttachmentOrientation = 'horizontal' | 'vertical';
export type AttachmentMediaVariant = 'icon' | 'image';

/** What the parts of an attachment take from it. A new object for each change. */
interface Card {
  state: AttachmentState;
  size: AttachmentSize;
  orientation: AttachmentOrientation;
}

const attachmentContext = createContext<Card>(Symbol('shadcn-attachment'));

const hidden = css`
  :host([hidden]) {
    display: none;
  }
`;

/**
 * A file or picture, with its name, what is known about it and what can be done
 * with it.
 *
 * The element has `data-state`, `data-size` and `data-orientation`. Say why an
 * upload failed in the description: the colour alone does not.
 *
 * @element shadcn-attachment
 *
 * @slot - `shadcn-attachment-media`, `-content`, `-actions` and `-trigger`.
 * @slot trigger - Where a trigger, or the element around it, puts itself.
 *
 * @csspart attachment - The card.
 */
@customElement('shadcn-attachment')
export class Attachment extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        flex-shrink: 0;
        position: relative;
        width: fit-content;
        max-width: 100%;
        min-width: 10rem;
      }

      :host([orientation='vertical']) {
        width: 6rem;
        min-width: 0;
      }

      :host([orientation='vertical'][data-content]) {
        width: 7.5rem;
      }

      .attachment {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--spacing-2);
        box-sizing: border-box;
        position: relative;
        min-width: 0;
        border: 1px solid var(--border);
        border-radius: var(--radius-xl);
        background: var(--card);
        color: var(--card-foreground);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
        transition:
          background-color var(--transition-fast),
          border-color var(--transition-fast);
      }

      :host([orientation='vertical']) .attachment {
        flex-direction: column;
        flex-wrap: nowrap;
        align-items: stretch;
      }

      :host([data-content]) .attachment {
        padding: var(--spacing-2) var(--spacing-2-5);
      }

      :host([data-media]) .attachment {
        padding: var(--spacing-2);
      }

      :host([size='sm']) .attachment {
        gap: var(--spacing-2-5);
        font-size: var(--font-size-xs);
        line-height: 1rem;
      }

      :host([size='sm'][data-content]) .attachment {
        padding: var(--spacing-1-5) var(--spacing-2);
      }

      :host([size='sm'][data-media]) .attachment {
        padding: var(--spacing-1-5);
      }

      :host([size='xs']) .attachment {
        gap: var(--spacing-1-5);
        border-radius: var(--radius-lg);
        font-size: var(--font-size-xs);
        line-height: 1rem;
      }

      :host([size='xs'][data-content]) .attachment {
        padding: var(--spacing-1) var(--spacing-1-5);
      }

      :host([size='xs'][data-media]) .attachment {
        padding: var(--spacing-1);
      }

      :host([data-trigger]) .attachment:hover {
        background: color-mix(in oklab, var(--muted) 50%, var(--card));
      }

      .attachment:focus-within {
        box-shadow: 0 0 0 1px color-mix(in oklab, var(--ring) 50%, transparent);
      }

      :host([state='error']) .attachment {
        border-color: color-mix(in oklab, var(--destructive) 30%, transparent);
      }

      :host([state='idle']) .attachment {
        border-style: dashed;
      }

      /* Over the card, and no part of its row. */
      .overlay {
        display: flex;
        position: absolute;
        inset: 0;
        z-index: 10;
        pointer-events: none;
        border-radius: inherit;
      }

      ::slotted([slot='trigger']) {
        flex: 1;
        border-radius: inherit;
        pointer-events: auto;
      }

      @media (prefers-reduced-motion: reduce) {
        .attachment {
          transition: none;
        }
      }
    `,
  ];

  /** Where its upload has got to. */
  @property({ type: String, reflect: true }) state: AttachmentState = 'done';

  /** How big it is. */
  @property({ type: String, reflect: true }) size: AttachmentSize = 'default';

  /** `vertical` puts the media above the words. */
  @property({ type: String, reflect: true }) orientation: AttachmentOrientation = 'horizontal';

  private readonly provider = new ContextProvider(this, { context: attachmentContext, initialValue: this.card() });

  private card(): Card {
    return {
      state: this.state ?? 'done',
      size: this.size ?? 'default',
      orientation: this.orientation ?? 'horizontal',
    };
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('state') || changed.has('size') || changed.has('orientation')) {
      this.provider.setValue(this.card());
    }
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.state ?? 'done';
    this.dataset.size = this.size ?? 'default';
    this.dataset.orientation = this.orientation ?? 'horizontal';
  }

  // The padding and width follow which parts there are.
  private findParts(event: Event): void {
    const parts = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true });
    this.toggleAttribute('data-media', parts.some((each) => each instanceof AttachmentMedia));
    this.toggleAttribute('data-content', parts.some((each) => each instanceof AttachmentContent));
  }

  private findTrigger(event: Event): void {
    this.toggleAttribute('data-trigger', (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).length > 0);
  }

  override render() {
    return html`<div part="attachment" class="attachment">
      <slot @slotchange=${this.findParts}></slot>
      <div class="overlay"><slot name="trigger" @slotchange=${this.findTrigger}></slot></div>
    </div>`;
  }
}

/** A part of an attachment, marked with what its styles follow. */
class AttachmentPart extends LitElement {
  protected card?: Card;

  constructor() {
    super();
    new ContextConsumer(this, {
      context: attachmentContext,
      subscribe: true,
      callback: (card) => {
        this.card = card;
        this.dataset.state = card.state;
        this.dataset.size = card.size;
        this.dataset.orientation = card.orientation;
        this.requestUpdate();
      },
    });
  }
}

/**
 * An icon, a spinner or a picture at the start of an attachment.
 *
 * @element shadcn-attachment-media
 *
 * @slot - An icon, a `shadcn-spinner` or, with `variant="image"`, an `img`.
 *
 * @csspart media - The square.
 */
@customElement('shadcn-attachment-media')
export class AttachmentMedia extends AttachmentPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        flex-shrink: 0;
        width: 2.5rem;
      }

      :host([data-size='sm']) {
        width: 2rem;
      }

      :host([data-size='xs']) {
        width: 1.75rem;
      }

      :host([data-orientation='vertical']) {
        width: 100%;
      }

      .media {
        display: flex;
        position: relative;
        align-items: center;
        justify-content: center;
        aspect-ratio: 1;
        overflow: hidden;
        border-radius: var(--radius-lg);
        background: var(--muted);
        color: var(--foreground);
        --_icon-size: 1rem;
        --spinner-size: 1rem;
      }

      :host([data-size='xs']) .media {
        --_icon-size: 0.875rem;
        --spinner-size: 0.875rem;
        border-radius: var(--radius-md);
      }

      :host([data-orientation='vertical']) .media {
        --_icon-size: 1.5rem;
        --spinner-size: 1.5rem;
      }

      :host([data-state='error']) .media {
        background: color-mix(in oklab, var(--destructive) 10%, transparent);
        color: var(--destructive);
      }

      :host([variant='image']) .media {
        opacity: 0.6;
      }

      :host([variant='image'][data-state='done']) .media,
      :host([variant='image'][data-state='idle']) .media {
        opacity: 1;
      }

      ::slotted(svg) {
        width: var(--_icon-size);
        height: var(--_icon-size);
        pointer-events: none;
      }

      ::slotted(img) {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    `,
  ];

  /** `image` for a picture that fills the square. */
  @property({ type: String, reflect: true }) variant: AttachmentMediaVariant = 'icon';

  override render() {
    return html`<div part="media" class="media"><slot></slot></div>`;
  }
}

/**
 * The words of an attachment.
 *
 * @element shadcn-attachment-content
 *
 * @slot - `shadcn-attachment-title` and `shadcn-attachment-description`.
 *
 * @csspart content - The box around them.
 */
@customElement('shadcn-attachment-content')
export class AttachmentContent extends AttachmentPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        flex: 1;
        max-width: 100%;
        min-width: 0;
        line-height: 1.25;
      }

      :host([data-orientation='vertical']) .content {
        padding-inline: var(--spacing-1);
      }
    `,
  ];

  override render() {
    return html`<div part="content" class="content"><slot></slot></div>`;
  }
}

const lineStyles = css`
  :host {
    display: block;
    max-width: 100%;
    min-width: 0;
  }

  .line {
    display: block;
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
`;

/**
 * The name of the file, on one line. It shimmers while the attachment is
 * uploading or processing.
 *
 * @element shadcn-attachment-title
 *
 * @slot - Text.
 *
 * @csspart title - The line.
 */
@customElement('shadcn-attachment-title')
export class AttachmentTitle extends AttachmentPart {
  static override styles = [
    hidden,
    lineStyles,
    shimmer,
    css`
      .line {
        font-weight: var(--font-medium);
      }
    `,
  ];

  override render() {
    const busy = this.card?.state === 'uploading' || this.card?.state === 'processing';
    return html`<span part="title" class="line ${busy ? 'shimmer' : ''}"><slot></slot></span>`;
  }
}

/**
 * What is known about the file: its type and size, or how the upload is going.
 *
 * @element shadcn-attachment-description
 *
 * @slot - Text.
 *
 * @csspart description - The line.
 */
@customElement('shadcn-attachment-description')
export class AttachmentDescription extends AttachmentPart {
  static override styles = [
    hidden,
    lineStyles,
    css`
      .line {
        margin-block-start: 0.125rem;
        font-size: var(--font-size-xs);
        line-height: 1rem;
        color: var(--muted-foreground);
      }

      /* Upstream's red at 80% is under 4.5:1 on the card. */
      :host([data-state='error']) .line {
        color: light-dark(color-mix(in oklab, var(--destructive) 85%, var(--foreground)), var(--destructive));
      }
    `,
  ];

  override render() {
    return html`<span part="description" class="line"><slot></slot></span>`;
  }
}

/**
 * The buttons of an attachment. On a vertical one they lie over the media.
 *
 * @element shadcn-attachment-actions
 *
 * @slot - `shadcn-attachment-action` elements.
 *
 * @csspart actions - The row.
 */
@customElement('shadcn-attachment-actions')
export class AttachmentActions extends AttachmentPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        flex-shrink: 0;
        position: relative;
        z-index: 20;
      }

      :host([data-orientation='vertical']) {
        position: absolute;
        inset-block-start: var(--spacing-3);
        inset-inline-end: var(--spacing-3);
      }

      .actions {
        display: flex;
        align-items: center;
      }

      :host([data-orientation='vertical']) .actions {
        gap: var(--spacing-1);
      }
    `,
  ];

  override render() {
    return html`<div part="actions" class="actions"><slot></slot></div>`;
  }
}

/**
 * A button of an attachment: a `shadcn-button` that is small and `ghost` unless
 * you say otherwise, with all it can do. Give one that is only an icon an
 * `aria-label` that says what it acts on.
 *
 * @element shadcn-attachment-action
 *
 * @slot - An icon or text.
 *
 * @csspart button - The native button, or the link when `href` is set.
 * @csspart action - The same element.
 */
@customElement('shadcn-attachment-action')
export class AttachmentAction extends Button {
  constructor() {
    super();
    this.variant = 'ghost';
    this.size = 'icon-xs';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.control?.setAttribute('part', 'button action');
  }
}

/**
 * Makes the whole card one button, or with `href` one link. It lies under the
 * actions, so they stay separate controls. It has no text: give it an
 * `aria-label`. To open a dialog, wrap it in a `shadcn-dialog-trigger`.
 *
 * It puts itself in the `trigger` slot of the attachment, along with whatever is
 * around it.
 *
 * @element shadcn-attachment-trigger
 *
 * @csspart trigger - The button or link.
 */
@customElement('shadcn-attachment-trigger')
export class AttachmentTrigger extends FormElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        position: absolute;
        inset: 0;
        z-index: 10;
        border-radius: inherit;
        pointer-events: auto;
      }

      .trigger {
        flex: 1;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: inherit;
        background: transparent;
        cursor: pointer;
        outline: none;
      }

      /* Inside the edge, where a row that scrolls cannot cut it off. */
      .trigger:focus-visible {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
        outline-offset: -3px;
      }

      .trigger:disabled {
        cursor: default;
      }
    `,
  ];

  /** Makes it a link to this URL. */
  @property({ type: String }) href?: string | null;

  /** Where the link opens. */
  @property({ type: String }) target?: string | null;

  /** Relationship of the link to its target. */
  @property({ type: String }) rel?: string | null;

  /** Makes a link download its target, under this file name if not empty. */
  @property({ type: String }) download?: string | null;

  protected get control(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.trigger') ?? null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.takeSlot();
  }

  // The child of the attachment that this is, or is in, goes over the card.
  private takeSlot(): void {
    let outer: Element = this;
    while (outer.parentElement && !(outer.parentElement instanceof Attachment)) outer = outer.parentElement;
    if (outer.parentElement) outer.slot = 'trigger';
  }

  // Named by `aria-label` on the element, which `FormElement` hands on.
  /* eslint-disable lit-a11y/accessible-name */
  override render() {
    if (this.href != null) {
      return html`<a
        part="trigger"
        class="trigger"
        href=${this.isDisabled ? nothing : this.href}
        target=${this.target ?? nothing}
        rel=${this.rel ?? nothing}
        download=${this.download ?? nothing}
        role=${this.isDisabled ? 'link' : nothing}
        aria-disabled=${this.isDisabled ? 'true' : nothing}
      ></a>`;
    }
    return html`<button part="trigger" class="trigger" type="button" ?disabled=${this.isDisabled}></button>`;
  }
  /* eslint-enable lit-a11y/accessible-name */
}

/**
 * A row of attachments that scrolls, snapping to each, with its edges faded.
 *
 * A row in which nothing can take focus is itself a Tab stop when it scrolls, so
 * that the arrow keys can scroll it. Name it with `aria-label`.
 *
 * @element shadcn-attachment-group
 *
 * @slot - `shadcn-attachment` elements.
 *
 * @csspart group - What scrolls.
 */
@customElement('shadcn-attachment-group')
export class AttachmentGroup extends LitElement {
  static override styles = [
    hidden,
    noScrollbar,
    scrollFade,
    css`
      :host {
        display: block;
        max-width: 100%;
        min-width: 0;
      }

      .group {
        display: flex;
        gap: var(--spacing-3);
        min-width: 0;
        padding-block: var(--spacing-1);
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scroll-snap-type: x mandatory;
        scroll-padding-inline: var(--spacing-1);
        border-radius: var(--radius-xl);
        outline: none;
      }

      .group:focus-visible {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
        outline-offset: -3px;
        --scroll-fade-mask: none;
      }

      ::slotted(*) {
        flex: none;
        scroll-snap-align: start;
      }
    `,
  ];

  @state() private tabStop = false;

  private resize?: ResizeObserver;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.group') });
  }

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label', 'aria-labelledby'];
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name.startsWith('aria-')) this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    registerScrollFadeProperties();
    this.resize ??= new ResizeObserver(() => this.measure());
    if (this.hasUpdated) this.observeSize();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.resize?.disconnect();
  }

  private observeSize(): void {
    this.resize?.observe(this.renderRoot.querySelector('.group')!);
  }

  protected override firstUpdated(): void {
    this.observeSize();
    // Without waiting for a frame, which a page out of sight gets only now and then.
    this.handleSlotChange();
  }

  private handleSlotChange(): void {
    void rendered(this).then(() => this.measure());
  }

  private measure(): void {
    const group = this.renderRoot.querySelector('.group');
    if (!group) return;
    this.tabStop = group.scrollWidth - group.clientWidth > 1 && tabbableElements(this).length === 0;
  }

  override render() {
    const named = this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby');
    return html`<div
      part="group"
      class="group scroll-fade-x no-scrollbar"
      role=${named ? 'group' : nothing}
      tabindex=${this.tabStop ? '0' : nothing}
    >
      <slot @slotchange=${this.handleSlotChange}></slot>
    </div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-attachment': Attachment;
    'shadcn-attachment-media': AttachmentMedia;
    'shadcn-attachment-content': AttachmentContent;
    'shadcn-attachment-title': AttachmentTitle;
    'shadcn-attachment-description': AttachmentDescription;
    'shadcn-attachment-actions': AttachmentActions;
    'shadcn-attachment-action': AttachmentAction;
    'shadcn-attachment-trigger': AttachmentTrigger;
    'shadcn-attachment-group': AttachmentGroup;
  }
}
