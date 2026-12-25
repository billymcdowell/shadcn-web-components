/**
 * The row the AI elements that show what an agent did are made of: a line of a
 * trace, which opens when there is something under it. It draws
 * `shadcn-trace` parts, so it looks and works as one written by hand.
 *
 * Each element is one row, to be grouped in a page's `shadcn-trace`. The row
 * can open and close with the status of the work, until the reader has opened
 * or closed it themselves.
 */
import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../../components/spinner/spinner.js';
import '../../components/trace/trace.js';
import type { TraceCollapsibleOpenChangeDetail, TraceStatus } from '../../components/trace/trace.js';
import { NamingController } from '../../components/_internal/naming.js';
import { circleAlertIcon, circleIcon } from './icons.js';
import { circleCheckIcon } from '../../components/_internal/icons.js';

export type AiStatus = TraceStatus;

/** `status` is the element opening or closing itself, because the work started or ended. */
export type AiOpenChangeReason = TraceCollapsibleOpenChangeDetail['reason'] | 'status';

export interface AiOpenChangeDetail {
  open: boolean;
  reason: AiOpenChangeReason;
}

export const rowStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    min-width: 0;
    text-align: start;
  }

  :host([hidden]) {
    display: none;
  }

  ::slotted([slot='icon']),
  ::slotted([slot='trailing-icon']) {
    width: 1rem;
    height: 1rem;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/** The icon that says how a piece of work stands. */
export const statusIcon = (status: AiStatus | null | undefined) =>
  status === 'running'
    ? html`<shadcn-spinner decorative></shadcn-spinner>`
    : status === 'error'
      ? circleAlertIcon()
      : status === 'pending'
        ? circleIcon()
        : circleCheckIcon();

export abstract class AgentRow extends LitElement {
  static override styles = [rowStyles];

  /** `running`, `error` or `pending`. Without it the work is done. */
  @property({ type: String, reflect: true }) status?: AiStatus | null;

  /** Whether what is under the line is shown. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** Stops a user from opening or closing it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** Leaves the icon before the title out. */
  @property({ type: Boolean, reflect: true, attribute: 'hide-icon' }) hideIcon = false;

  /** The locale of numbers and times, such as `de-DE`. Default: the browser's. */
  @property({ type: String }) locale = '';

  @state() private announcement = '';

  /** The event before the element opens or closes. */
  protected abstract readonly openEvent: string;

  /** Opens while the work runs and closes when it ends. */
  protected readonly followsStatus: boolean = false;

  /** What of the page's children the row depends on. */
  protected readonly watches: MutationObserverInit = { childList: true };

  /** The reader opened or closed it, so it is theirs from now on. */
  protected touched = false;

  private seen: AiStatus | null = null;
  // The host's own attributes are written here, and its properties already draw it again.
  private readonly observer = new MutationObserver((records) => {
    if (records.some(({ type, target }) => type !== 'attributes' || target !== this)) this.requestUpdate();
  });

  constructor() {
    super();
    new NamingController(this, { target: () => this.namedElement() });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer.observe(this, this.watches);
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    super.disconnectedCallback();
  }

  /**
   * What the host's `aria-label` names: the line's button. Its own trigger comes
   * before any that is nested.
   */
  protected namedElement(): Element | null {
    return this.renderRoot.querySelector('shadcn-trace-collapsible-trigger');
  }

  /** The status the line shows. */
  protected get shownStatus(): AiStatus | null | undefined {
    return this.status;
  }

  /** Whether the page put something in a slot. Without a name, the default one. */
  protected hasSlotted(name = ''): boolean {
    return [...this.childNodes].some((node) =>
      node instanceof Element
        ? node.slot === name && !node.matches('script, style, template')
        : name === '' && node instanceof Text && node.data.trim() !== '',
    );
  }

  /** The text of what the page put in a named slot. */
  protected slottedText(name: string): string {
    return [...this.children]
      .filter((child) => child.slot === name)
      .map((child) => child.textContent ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  protected renderIcon(): unknown {
    return statusIcon(this.shownStatus);
  }

  protected abstract renderTitle(): unknown;

  protected renderDescription(): unknown {
    return nothing;
  }

  /** What opens under the line. `nothing` leaves a plain line. */
  protected renderContent(): unknown {
    return nothing;
  }

  protected contentClass(): string {
    return '';
  }

  /** What is announced once the work has ended. */
  protected abstract summary(): string;

  /** Opens or closes it for the element's own reasons, unless the reader has decided. */
  protected openItself(open: boolean): void {
    if (!this.touched && open !== this.open) this.change(open, 'status');
  }

  /** Says something to screen readers. The same text twice is said once. */
  protected announce(message: string): void {
    this.announcement = message;
  }

  protected statusChanged(previous: AiStatus | null, status: AiStatus | null): void {
    if (status === 'running') {
      this.announcement = '';
      if (this.followsStatus) this.openItself(true);
    } else if (previous === 'running') {
      this.announcement = this.summary();
      if (this.followsStatus) this.openItself(false);
    }
  }

  private change(open: boolean, reason: AiOpenChangeReason): boolean {
    const allowed = this.dispatchEvent(
      new CustomEvent<AiOpenChangeDetail>(this.openEvent, {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { open, reason },
      }),
    );
    if (allowed) this.open = open;
    return allowed;
  }

  /** A press of the line, or find in page. */
  private onToggle(event: CustomEvent<TraceCollapsibleOpenChangeDetail>): void {
    // Those of a trace the page put inside pass through here too.
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    if (this.change(event.detail.open, event.detail.reason)) this.touched = true;
    else event.preventDefault();
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const status = this.shownStatus ?? null;
    if (status === this.seen) return;
    const previous = this.seen;
    this.seen = status;
    this.statusChanged(previous, status);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    // The status shown can follow from data, and a summary of steps reads it here.
    const shown = this.shownStatus ?? 'done';
    // Written only when it changes: a summary above watches for it.
    if (this.dataset.status !== shown) this.dataset.status = shown;
  }

  protected renderLine(): unknown {
    const description = this.renderDescription();
    return html`<shadcn-trace-line part="line" status=${this.shownStatus ?? nothing}>
      ${this.hideIcon
        ? nothing
        : html`<shadcn-trace-icon><slot name="icon">${this.renderIcon()}</slot></shadcn-trace-icon>`}
      <shadcn-trace-title>${this.renderTitle()}</shadcn-trace-title>
      ${description === nothing ? nothing : html`<shadcn-trace-description>${description}</shadcn-trace-description>`}
      ${this.hasSlotted('trailing-icon')
        ? html`<shadcn-trace-icon><slot name="trailing-icon"></slot></shadcn-trace-icon>`
        : nothing}
    </shadcn-trace-line>`;
  }

  /** Everything but what is announced: the row, unless an element shows something else in its place. */
  protected renderBody(): unknown {
    const content = this.renderContent();
    if (content === nothing) return this.renderLine();
    return html`<shadcn-trace-collapsible
      part="collapsible"
      .open=${live(this.open)}
      ?disabled=${this.disabled}
      @trace-collapsible-open-change=${this.onToggle}
    >
      <shadcn-trace-collapsible-trigger part="trigger">${this.renderLine()}</shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content class=${this.contentClass()} exportparts="panel, content"
        >${content}</shadcn-trace-collapsible-content
      >
    </shadcn-trace-collapsible>`;
  }

  override render() {
    return html`${this.renderBody()}<span class="sr-only" role="status">${this.announcement}</span>`;
  }
}
