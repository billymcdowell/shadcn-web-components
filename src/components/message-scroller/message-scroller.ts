import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import '../button/button.js';
import type { ButtonSize, ButtonVariant } from '../button/button.js';
import { customElement, defineElements } from '../_internal/define.js';
import { closestOfType } from '../_internal/focus.js';
import { arrowDownIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { registerScrollFadeProperties, scrollFade } from '../../styles/scroll-fade.js';
import { ScrollerEngine, type ButtonPart, type Scrollable, type ScrollOptions, type Visibility } from './engine.js';
import type { ScrollPosition } from './layout.js';

export type MessageScrollerButtonDirection = 'start' | 'end';

const rowTag = 'shadcn-message-scroller-item';

const hidden = css`
  :host([hidden]) {
    display: none;
  }
`;

/**
 * Holds how a transcript scrolls. Put a `shadcn-message-scroller` inside it, and
 * any controls that move the transcript or show where the reader is. It has no
 * box of its own.
 *
 * A new row with `scroll-anchor` is a new turn: it is put near the top, with a
 * peek of what came before. With `auto-scroll`, the end is followed while the
 * reader is there, and any scroll away, by wheel, touch, keys, scroll bar or
 * text selection, stops it until they come back.
 *
 * @element shadcn-message-scroller-provider
 *
 * @slot - The scroller and its controls.
 *
 * @fires {CustomEvent<Scrollable>} message-scroller-scrollable-change - Which
 * way the transcript can be scrolled has changed. Detail `{ start, end }`.
 * @fires {CustomEvent<Visibility>} message-scroller-visibility-change - The
 * messages in view or the current turn have changed. Detail
 * `{ currentAnchorId, visibleMessageIds }`.
 */
@customElement('shadcn-message-scroller-provider')
export class MessageScrollerProvider extends LitElement {
  static override styles = [
    hidden,
    css`
      :host {
        display: contents;
      }
    `,
  ];

  /** Keeps new output in view while the reader is at the end. */
  @property({ type: Boolean, attribute: 'auto-scroll' }) autoScroll = false;

  /**
   * Where a saved thread opens: at the `end`, at the `start`, or at the
   * `last-anchor`, the last turn, when that does not fit in view.
   */
  @property({ type: String, attribute: 'default-scroll-position' }) defaultScrollPosition: ScrollPosition = 'end';

  /** How near the end, in pixels, still counts as the end. */
  @property({ type: Number, attribute: 'scroll-edge-threshold' }) scrollEdgeThreshold = 8;

  /** How much of what came before shows above a new turn, in pixels. */
  @property({ type: Number, attribute: 'scroll-previous-item-peek' }) scrollPreviousItemPeek = 64;

  /** Room left between a message that is scrolled to and the edge, in pixels. */
  @property({ type: Number, attribute: 'scroll-margin' }) scrollMargin = 0;

  /** @internal Its parts hand themselves to this. */
  readonly engine = new ScrollerEngine(this, rowTag);

  /** Scrolls to the end, and follows it again when `autoScroll` is on. */
  scrollToEnd(options?: ScrollOptions): boolean {
    return this.engine.scrollToEnd(options);
  }

  /** Scrolls to the start. */
  scrollToStart(options?: ScrollOptions): boolean {
    return this.engine.scrollToStart(options);
  }

  /**
   * Scrolls to the row with this `message-id`. Before there are rows the request
   * is kept. Returns `false` if there is no such row.
   */
  scrollToMessage(messageId: string, options?: ScrollOptions): boolean {
    return this.engine.scrollToMessage(messageId, options);
  }

  /** Which way there is something to scroll to. */
  get scrollable(): Scrollable {
    return this.engine.scrollable;
  }

  /** The messages in view and the current turn, measured now. */
  get visibility(): Visibility {
    return this.engine.visibility;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.engine.connect();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine.disconnect();
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    for (const name of [
      'autoScroll',
      'defaultScrollPosition',
      'scrollEdgeThreshold',
      'scrollPreviousItemPeek',
      'scrollMargin',
    ] as const) {
      // The first values are read when they are needed.
      if (changed.has(name) && changed.get(name) !== undefined) this.engine.settingsChanged(name);
    }
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/** A part that hands itself to the provider around it. */
class ScrollerPart extends LitElement {
  protected engine?: ScrollerEngine;

  override connectedCallback(): void {
    super.connectedCallback();
    this.engine = closestOfType(this, MessageScrollerProvider)?.engine;
  }
}

/**
 * The frame of a transcript: the viewport and the buttons over it. It fills its
 * parent, so give that a height. It needs a
 * `shadcn-message-scroller-provider` around it.
 *
 * It has `data-scrollable`, `start`, `end` or both, while there is something to
 * scroll to, and `data-autoscrolling` while it is moving to the end by itself.
 *
 * @element shadcn-message-scroller
 *
 * @slot - `shadcn-message-scroller-viewport` and `shadcn-message-scroller-button`.
 */
@customElement('shadcn-message-scroller')
export class MessageScroller extends ScrollerPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        flex-direction: column;
        position: relative;
        width: 100%;
        height: 100%;
        min-height: 0;
        overflow: hidden;
      }
    `,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this.engine?.attachFrame(this);
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * What scrolls. It is a region named "Messages", which Tab reaches so that the
 * keys can scroll it; `aria-label` or `aria-labelledby` on the element renames
 * it.
 *
 * It has `data-scrollable` and `data-autoscrolling` as the scroller does, and
 * `data-pending-scroll`, with its content hidden, until the opening position has
 * been applied.
 *
 * A page rendered on a server shows its first rows until this element is
 * defined. To hide them until then:
 * `shadcn-message-scroller-viewport:not(:defined) { visibility: hidden }`.
 *
 * With a virtualizer, give it `scrollElement`, leave rows that start turns
 * unmarked, set `preserve-scroll-on-prepend="false"` and make the content a
 * block with `::part(content) { display: block }`.
 *
 * @element shadcn-message-scroller-viewport
 *
 * @slot - A `shadcn-message-scroller-content`.
 *
 * @csspart viewport - The box that scrolls.
 */
@customElement('shadcn-message-scroller-viewport')
export class MessageScrollerViewport extends ScrollerPart {
  static override styles = [
    hidden,
    scrollFade,
    css`
      :host {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
      }

      .viewport {
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden auto;
        overscroll-behavior: contain;
        overflow-anchor: none;
        scrollbar-width: thin;
        scrollbar-gutter: stable;
        contain: content;
        border-radius: inherit;
        outline: none;
      }

      .viewport:focus-visible {
        outline: 3px solid color-mix(in oklab, var(--ring) 50%, transparent);
        outline-offset: -3px;
        --scroll-fade-mask: none;
      }

      :host([data-autoscrolling]) .viewport {
        scrollbar-color: transparent transparent;
      }

      :host([data-pending-scroll]) .viewport {
        visibility: hidden;
      }
    `,
  ];

  /** Keeps what is being read in place when earlier messages are added above. */
  @property({ attribute: 'preserve-scroll-on-prepend', converter: onByDefault }) preserveScrollOnPrepend = true;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.viewport') });
  }

  /** The element that scrolls, for a virtualizer. `null` until the first render. */
  get scrollElement(): HTMLElement | null {
    return this.renderRoot?.querySelector<HTMLElement>('.viewport') ?? null;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    registerScrollFadeProperties();
    if (this.hasUpdated) this.attach();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.handed) this.engine?.detachViewport(this.handed);
  }

  private handed?: { host: MessageScrollerViewport; scroller: HTMLElement };

  private attach(): void {
    const scroller = this.scrollElement!;
    this.handed ??= { host: this, scroller };
    this.engine?.attachViewport(this.handed);
  }

  protected override firstUpdated(): void {
    this.attach();
  }

  override render() {
    return html`<div part="viewport" class="viewport scroll-fade-b" role="region" aria-label="Messages" tabindex="0">
      <slot></slot>
    </div>`;
  }
}

/**
 * The rows of a transcript. The element is a `log` with
 * `aria-relevant="additions"`, so a screen reader is asked to announce rows that
 * are added rather than each change of text. While a reply streams, set
 * `aria-busy="true"` so that it can wait for the reply to be complete.
 *
 * Put `shadcn-message-scroller-item` elements in it. Space them and pad them on
 * `::part(content)`.
 *
 * @element shadcn-message-scroller-content
 *
 * @slot - The rows.
 *
 * @csspart content - The column.
 */
@customElement('shadcn-message-scroller-content')
export class MessageScrollerContent extends ScrollerPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        flex-direction: column;
        min-height: 100%;
      }

      .content {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: var(--spacing-6);
      }

      .spacer {
        flex: none;
      }

      .spacer[hidden] {
        display: none;
      }
    `,
  ];

  private handed?: { host: MessageScrollerContent; body: HTMLElement; spacer: HTMLElement };

  override connectedCallback(): void {
    super.connectedCallback();
    if (!this.hasAttribute('role')) this.setAttribute('role', 'log');
    if (!this.hasAttribute('aria-relevant')) this.setAttribute('aria-relevant', 'additions');
    if (this.handed) this.engine?.attachContent(this.handed);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.handed) this.engine?.detachContent(this.handed);
  }

  protected override firstUpdated(): void {
    const find = (selector: string) => this.renderRoot.querySelector<HTMLElement>(selector)!;
    this.handed = { host: this, body: find('.content'), spacer: find('.spacer') };
    this.engine?.attachContent(this.handed);
  }

  override render() {
    return html`<div part="content" class="content">
      <slot></slot>
      <div class="spacer" aria-hidden="true" hidden></div>
    </div>`;
  }
}

/**
 * One row of a transcript: a message, a marker, a typing indicator or a button
 * that loads more. Wrap every child of the content in one.
 *
 * Far from view, the browser skips drawing it. Its height is then the one it had,
 * or `--message-scroller-item-size` if it has not been drawn.
 *
 * To animate a row that arrives, use `transform`, `translate` and `opacity`: an
 * animated height or margin fights the scroller.
 *
 * @element shadcn-message-scroller-item
 *
 * @slot - The message.
 *
 * @cssprop --message-scroller-item-size - Height assumed for a row that has not
 * been drawn. Default `10rem`.
 */
@customElement('shadcn-message-scroller-item')
export class MessageScrollerItem extends ScrollerPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: flow-root;
        flex-shrink: 0;
        min-width: 0;
        content-visibility: auto;
        contain-intrinsic-size: auto var(--message-scroller-item-size, 10rem);
      }

      :host([data-near]) {
        content-visibility: visible;
      }
    `,
  ];

  /** Names the row, to scroll to it and to report it as in view. */
  @property({ type: String, attribute: 'message-id' }) messageId?: string | null;

  /** The row starts a turn. */
  @property({ type: Boolean, attribute: 'scroll-anchor' }) scrollAnchor = false;

  override connectedCallback(): void {
    super.connectedCallback();
    this.engine?.addRow(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine?.removeRow(this);
  }

  protected override updated(changed: PropertyValues<this>): void {
    super.updated(changed);
    if (changed.has('messageId') || changed.has('scrollAnchor')) this.engine?.rowChanged();
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * Scrolls to the end of the transcript, or with `direction="start"` to its
 * start. It lies over the scroller and shows while there is something in that
 * direction; otherwise it cannot be seen, pressed or focused.
 *
 * It is a `shadcn-button`, named "Scroll to end" or "Scroll to start".
 * `aria-label` on the element renames it. Your own content replaces the arrow.
 * `preventDefault()` in a `click` listener stops the scroll.
 *
 * The element has `data-active`, `true` or `false`, and `data-direction`.
 *
 * @element shadcn-message-scroller-button
 *
 * @slot - An icon or text.
 *
 * @csspart button - The native button.
 */
@customElement('shadcn-message-scroller-button')
export class MessageScrollerButton extends ScrollerPart implements ButtonPart {
  static override styles = [
    hidden,
    css`
      :host {
        display: flex;
        position: absolute;
        left: 50%;
        translate: -50% 0;
        z-index: 1;
        transition:
          translate 0.2s cubic-bezier(0.23, 1, 0.32, 1),
          scale 0.2s cubic-bezier(0.23, 1, 0.32, 1),
          opacity 0.2s cubic-bezier(0.23, 1, 0.32, 1),
          visibility 0s;
      }

      :host([direction='start']) {
        top: var(--spacing-4);
      }

      :host(:not([direction='start'])) {
        bottom: var(--spacing-4);
      }

      :host([data-active='false']) {
        visibility: hidden;
        opacity: 0;
        scale: 0.95;
        pointer-events: none;
        translate: -50% 100%;
        transition:
          translate 0.4s cubic-bezier(0.7, 0, 0.84, 0),
          scale 0.4s cubic-bezier(0.7, 0, 0.84, 0),
          opacity 0.4s cubic-bezier(0.7, 0, 0.84, 0),
          visibility 0s 0.4s;
      }

      :host([direction='start'][data-active='false']) {
        translate: -50% -100%;
      }

      shadcn-button {
        --button-border: var(--border);
        --button-bg: var(--background);
        --button-color: var(--foreground);
      }

      shadcn-button:hover {
        --button-bg: var(--muted);
      }

      .arrow {
        display: flex;
      }

      :host([direction='start']) .arrow {
        rotate: 180deg;
      }

      @media (prefers-reduced-motion: reduce) {
        :host,
        :host([data-active='false']) {
          transition: none;
        }
      }
    `,
  ];

  /** Which end it scrolls to. */
  @property({ type: String, reflect: true }) direction: MessageScrollerButtonDirection = 'end';

  /** How it scrolls. Reduced motion makes it instant whatever this says. */
  @property({ type: String }) behavior: ScrollBehavior = 'smooth';

  /** The variant of the button. */
  @property({ type: String }) variant: ButtonVariant = 'secondary';

  /** The size of the button. */
  @property({ type: String }) size: ButtonSize = 'icon-sm';

  @state() private active = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
    this.addEventListener('click', (event) => {
      // After every listener of the page has had the chance to cancel.
      setTimeout(() => !event.defaultPrevented && this.press());
    });
  }

  /** @internal The engine says which way there is something to scroll to. */
  sync(scrollable: Scrollable): void {
    this.active = this.direction === 'start' ? scrollable.start : scrollable.end;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.engine?.addButton(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine?.removeButton(this);
  }

  override focus(options?: FocusOptions): void {
    this.renderRoot?.querySelector('shadcn-button')?.focus(options);
  }

  private press(): void {
    if (!this.active) return;
    const behavior = this.behavior;
    if (this.direction === 'start') this.engine?.scrollToStart({ behavior });
    else this.engine?.scrollToEnd({ behavior });
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('direction') && this.engine) this.engine.addButton(this);
    // Out of the Tab order and the accessibility tree while there is nowhere to go.
    this.inert = !this.active;
    this.dataset.active = String(this.active);
    this.dataset.direction = this.direction;
  }

  override render() {
    return html`<shadcn-button
      exportparts="button"
      variant=${this.variant}
      size=${this.size}
      aria-label=${this.direction === 'start' ? 'Scroll to start' : 'Scroll to end'}
      ><slot><span class="arrow">${arrowDownIcon()}</span></slot></shadcn-button
    >`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-message-scroller-provider': MessageScrollerProvider;
    'shadcn-message-scroller': MessageScroller;
    'shadcn-message-scroller-viewport': MessageScrollerViewport;
    'shadcn-message-scroller-content': MessageScrollerContent;
    'shadcn-message-scroller-item': MessageScrollerItem;
    'shadcn-message-scroller-button': MessageScrollerButton;
  }
}
