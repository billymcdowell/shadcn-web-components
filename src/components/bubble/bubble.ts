import { ContextConsumer, ContextProvider } from '@lit/context';
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { rendered, tabbableElements } from '../_internal/focus.js';
import { awaitProvider } from '../_internal/late-provider.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { messageContext } from '../message/context.js';
import { bubbleContext, type BubbleState } from './context.js';

// A page may load the message after its bubbles.
awaitProvider('shadcn-message');

export type BubbleVariant = 'default' | 'secondary' | 'muted' | 'tinted' | 'outline' | 'ghost' | 'destructive';
export type BubbleAlign = 'start' | 'end';
export type BubbleReactionsSide = 'top' | 'bottom';

/** What a trigger around a bubble sets on the element, and the button or link must carry. */
const forwarded = ['aria-expanded', 'aria-haspopup', 'aria-pressed'];

const hidden = css`
  :host([hidden]) {
    display: none;
  }
`;

/**
 * Bubbles of one sender, stacked. Set `align` on each bubble, not here.
 *
 * @element shadcn-bubble-group
 *
 * @slot - `shadcn-bubble` elements.
 *
 * @csspart group - The column.
 */
@customElement('shadcn-bubble-group')
export class BubbleGroup extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        width: 100%;
        min-width: 0;
      }

      .group {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
      }
    `,
  ];

  override render() {
    return html`<div part="group" class="group"><slot></slot></div>`;
  }
}

/**
 * The surface of what somebody said: as wide as it, up to 80% of the column.
 * Put a `shadcn-bubble-content` in it, and `shadcn-bubble-reactions` if it has
 * any. Lay bubbles out in a flex column, so that `align` can place them.
 *
 * In a `shadcn-message` with `align="end"` it sits at the end. A `ghost` bubble
 * in a message takes away the indent of its header and footer.
 *
 * @element shadcn-bubble
 *
 * @slot - The content and the reactions.
 *
 * @csspart bubble - The column.
 */
@customElement('shadcn-bubble')
export class Bubble extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        flex-direction: column;
        position: relative;
        width: fit-content;
        max-width: 80%;
        min-width: 0;
      }

      :host([variant='ghost']) {
        max-width: 100%;
      }

      :host([align='end']),
      :host([data-end]) {
        align-self: flex-end;
      }

      .bubble {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-1);
        min-width: 0;
      }
    `,
  ];

  /** How it looks. */
  @property({ type: String, reflect: true }) variant: BubbleVariant = 'default';

  /** The side it sits on: `end` for the reader's own. */
  @property({ type: String, reflect: true }) align: BubbleAlign = 'start';

  private readonly provider = new ContextProvider(this, { context: bubbleContext, initialValue: this.state() });
  private readonly message = new ContextConsumer(this, {
    context: messageContext,
    subscribe: true,
    callback: (message) => {
      this.toggleAttribute('data-end', message.align === 'end');
      this.report();
    },
  });

  override connectedCallback(): void {
    super.connectedCallback();
    this.report();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.message.value?.report(this, 'ghost', false);
  }

  private report(): void {
    if (this.isConnected) this.message?.value?.report(this, 'ghost', this.variant === 'ghost');
  }

  private state(): BubbleState {
    return { variant: this.variant ?? 'default', align: this.align ?? 'start' };
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('variant') || changed.has('align')) this.provider.setValue(this.state());
    if (changed.has('variant')) this.report();
  }

  override render() {
    return html`<div part="bubble" class="bubble"><slot></slot></div>`;
  }
}

/**
 * The words of a bubble, or whatever else it holds.
 *
 * With `href` it is a link, and with `type="button"` a button: `click` is the
 * event, and `aria-label` and the other naming attributes reach it.
 *
 * @element shadcn-bubble-content
 *
 * @slot - Text or your own content.
 *
 * @csspart content - The surface: the box, link or button.
 */
@customElement('shadcn-bubble-content')
export class BubbleContent extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: block;
        width: fit-content;
        max-width: 100%;
        min-width: 0;
        --_tint: color-mix(in oklab, var(--primary) 10%, var(--background));
        --_tint-hover: color-mix(in oklab, var(--primary) 18%, var(--background));
      }

      @supports (color: oklch(from red l c h)) {
        :host {
          --_tint: light-dark(oklch(from var(--primary) 0.93 calc(c * 0.4) h), oklch(from var(--primary) 0.3 calc(c * 0.4) h));
          --_tint-hover: light-dark(
            oklch(from var(--primary) 0.88 calc(c * 0.5) h),
            oklch(from var(--primary) 0.35 calc(c * 0.5) h)
          );
        }
      }

      :host([data-end]) {
        align-self: flex-end;
      }

      .content {
        display: block;
        box-sizing: border-box;
        width: fit-content;
        max-width: 100%;
        min-width: 0;
        margin: 0;
        padding: var(--spacing-2) var(--spacing-3);
        overflow: hidden;
        border: 1px solid transparent;
        border-radius: var(--radius-xl);
        background: transparent;
        color: inherit;
        font-family: inherit;
        font-size: var(--font-size-sm);
        font-weight: inherit;
        line-height: 1.625;
        text-align: start;
        text-decoration: none;
        overflow-wrap: break-word;
      }

      button.content,
      a.content {
        cursor: pointer;
        outline: none;
        transition:
          color var(--transition-fast),
          background-color var(--transition-fast),
          border-color var(--transition-fast),
          box-shadow var(--transition-fast);
      }

      button.content:disabled,
      a.content[aria-disabled='true'] {
        cursor: default;
        opacity: 0.5;
      }

      .default {
        background: var(--primary);
        color: var(--primary-foreground);
      }

      .secondary {
        background: var(--secondary);
        color: var(--secondary-foreground);
      }

      .muted {
        background: var(--muted);
      }

      .tinted {
        background: var(--_tint);
        color: var(--foreground);
      }

      .outline {
        border-color: var(--border);
        background: var(--background);
      }

      .ghost {
        padding: 0;
        border: 0;
        border-radius: 0;
      }

      /* Upstream's red is under 4.5:1 on its own tint, so it is moved towards the text colour. */
      .destructive {
        background: light-dark(
          color-mix(in oklab, var(--destructive) 10%, transparent),
          color-mix(in oklab, var(--destructive) 20%, transparent)
        );
        color: color-mix(in oklab, var(--destructive) 80%, var(--foreground));
      }

      @media (hover: hover) {
        .default:any-link:hover,
        button.default:enabled:hover {
          background: color-mix(in oklab, var(--primary) 80%, transparent);
        }

        .secondary:any-link:hover,
        button.secondary:enabled:hover {
          background: color-mix(in oklch, var(--secondary), var(--foreground) 5%);
        }

        .muted:any-link:hover,
        button.muted:enabled:hover {
          background: color-mix(in oklch, var(--muted), var(--foreground) 5%);
        }

        .tinted:any-link:hover,
        button.tinted:enabled:hover {
          background: var(--_tint-hover);
        }

        .outline:any-link:hover,
        button.outline:enabled:hover {
          background: light-dark(var(--muted), color-mix(in oklab, var(--input) 30%, transparent));
          color: var(--foreground);
        }

        .ghost:any-link:hover,
        button.ghost:enabled:hover {
          background: light-dark(var(--muted), color-mix(in oklab, var(--muted) 50%, transparent));
          color: var(--foreground);
        }

        .destructive:any-link:hover,
        button.destructive:enabled:hover {
          background: light-dark(
            color-mix(in oklab, var(--destructive) 20%, transparent),
            color-mix(in oklab, var(--destructive) 30%, transparent)
          );
          /* The stronger tint needs darker text than the resting one. */
          color: color-mix(in oklab, var(--destructive) 70%, var(--foreground));
        }
      }

      button.content:focus-visible,
      a.content:focus-visible {
        border-color: var(--ring);
        box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
        outline: 2px solid transparent;
      }

      @media (prefers-reduced-motion: reduce) {
        .content {
          transition: none !important;
        }
      }
    `,
  ];

  /** Makes the surface a link to this URL. */
  @property({ type: String }) href?: string | null;

  /** Where the link opens. */
  @property({ type: String }) target?: string | null;

  /** Relationship of the link to its target. */
  @property({ type: String }) rel?: string | null;

  /** `button` makes the surface a button. */
  @property({ type: String }) type?: 'button' | null;

  /** Stops the button or link from being used. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  @state() private bubble?: BubbleState;

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, ...forwarded, 'aria-controls'];
  }

  constructor() {
    super();
    new ContextConsumer(this, {
      context: bubbleContext,
      subscribe: true,
      callback: (bubble) => (this.bubble = bubble),
    });
    new NamingController(this, { target: () => this.renderRoot.querySelector('a, button') });
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name.startsWith('aria-')) this.requestUpdate();
  }

  private get interactive(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('a, button') ?? null;
  }

  override focus(options?: FocusOptions): void {
    const control = this.interactive;
    if (control) control.focus(options);
    else super.focus(options);
  }

  override click(): void {
    const control = this.interactive;
    if (control) control.click();
    else super.click();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-end', this.bubble?.align === 'end');
    const control = this.interactive;
    if (control) forwarded.forEach((name) => mirrorAttribute(control, name, this.getAttribute(name)));
  }

  override render() {
    const classes = `content ${this.bubble?.variant ?? 'default'}`;
    const slot = html`<slot></slot>`;
    if (this.href != null) {
      return html`<a
        part="content"
        class=${classes}
        href=${this.disabled ? nothing : this.href}
        target=${this.target ?? nothing}
        rel=${this.rel ?? nothing}
        role=${this.disabled ? 'link' : nothing}
        aria-disabled=${this.disabled ? 'true' : nothing}
        >${slot}</a
      >`;
    }
    if (this.type === 'button') {
      return html`<button part="content" class=${classes} type="button" ?disabled=${this.disabled}>${slot}</button>`;
    }
    return html`<div part="content" class=${classes}>${slot}</div>`;
  }
}

/**
 * Reactions, or quick answers, over an edge of the bubble. Leave room between
 * bubbles for them.
 *
 * A screen reader reads emoji one by one. Give the row an `aria-label`, such as
 * "Reactions: thumbs up and 2 more", and it is read as one image. With buttons
 * in it the label names a group instead, and each button needs its own name.
 *
 * @element shadcn-bubble-reactions
 *
 * @attr {string} role - Your own role, in place of the image or group that its label makes it.
 *
 * @slot - Emoji and counts, or buttons.
 *
 * @csspart reactions - The pill.
 */
@customElement('shadcn-bubble-reactions')
export class BubbleReactions extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        position: absolute;
        z-index: 10;
      }

      :host(:not([side='top'])) {
        inset-block-end: 0;
        translate: 0 75%;
      }

      :host([side='top']) {
        inset-block-start: 0;
        translate: 0 -75%;
      }

      :host(:not([align='start'])) {
        inset-inline-end: var(--spacing-3);
      }

      :host([align='start']) {
        inset-inline-start: var(--spacing-3);
      }

      .reactions {
        display: flex;
        flex-shrink: 0;
        align-items: center;
        justify-content: center;
        gap: var(--spacing-1);
        width: max-content;
        padding: var(--spacing-0-5, 0.125rem) var(--spacing-1-5);
        border-radius: var(--radius-full);
        background: var(--muted);
        box-shadow: 0 0 0 3px var(--card);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      .reactions.controls {
        padding: 0;
      }
    `,
  ];

  /** The edge it lies on. */
  @property({ type: String, reflect: true }) side: BubbleReactionsSide = 'bottom';

  /** The end of that edge it is near. */
  @property({ type: String, reflect: true }) align: BubbleAlign = 'end';

  /** Something in it can be pressed. */
  @state() private controls = false;

  static override get observedAttributes(): string[] {
    return [...super.observedAttributes, 'aria-label', 'aria-labelledby', 'role'];
  }

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="img"], [role="group"]') });
  }

  override attributeChangedCallback(name: string, old: string | null, value: string | null): void {
    super.attributeChangedCallback(name, old, value);
    if (name.startsWith('aria-') || name === 'role') this.requestUpdate();
  }

  private findControls(): void {
    void rendered(this).then(() => (this.controls = tabbableElements(this).length > 0));
  }

  override render() {
    // A name on an element with no role is not read. A role on the element takes the name itself.
    const named = (this.hasAttribute('aria-label') || this.hasAttribute('aria-labelledby')) && !this.hasAttribute('role');
    const role = named ? (this.controls ? 'group' : 'img') : nothing;
    return html`<div part="reactions" class="reactions ${this.controls ? 'controls' : ''}" role=${role}>
      <slot @slotchange=${this.findControls}></slot>
    </div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-bubble-group': BubbleGroup;
    'shadcn-bubble': Bubble;
    'shadcn-bubble-content': BubbleContent;
    'shadcn-bubble-reactions': BubbleReactions;
  }
}
