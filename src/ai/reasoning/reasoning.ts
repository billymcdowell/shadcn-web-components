import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { fillText, formatDuration, seconds } from './format.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail, type AiStatus } from './row.js';

export type AiReasoningOpenChangeDetail = AiOpenChangeDetail;
export type AiReasoningDurationPosition = 'title' | 'description';

/**
 * The agent's thinking, as a line that opens while it thinks and closes when it
 * is done. Once the reader has opened or closed it, it stays as they left it.
 * With nothing to show yet it is a plain line.
 *
 * Put the thinking inside, as text or as elements. Text keeps its line breaks.
 * Append to it while it streams: nothing that is there is drawn again.
 *
 * Give `duration` in seconds, or the element times the thinking itself, from
 * when `status` becomes `running` until it changes.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-reasoning
 *
 * @slot - The thinking.
 * @slot icon - An icon instead of the one that shows the status.
 *
 * @fires {CustomEvent<AiReasoningOpenChangeDetail>} ai-reasoning-open-change -
 * Before it opens or closes, by the reader or with the status. Cancelable.
 * Detail `{ open, reason }`, where `reason` is `trigger-press`, `find-in-page` or
 * `status`.
 *
 * @csspart line - The line.
 * @csspart trigger - The line's button, once there is something to open.
 * @csspart content - The box around the thinking.
 */
@customElement('shadcn-ai-reasoning')
export class AiReasoning extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content.plain::part(content) {
        white-space: pre-wrap;
      }
    `,
  ];

  /** How long it thought, in seconds. Without it the element measures. */
  @property({ type: Number }) duration?: number | null;

  /** Where the time goes: in the title, "Thought for 5s", or after it. */
  @property({ type: String, attribute: 'duration-position' }) durationPosition: AiReasoningDurationPosition = 'title';

  /** The title once it has thought, when the time is not in it. */
  @property({ type: String }) label = 'Thought';

  /** The title with the time, `{duration}`. */
  @property({ type: String, attribute: 'duration-label' }) durationLabel = 'Thought for {duration}';

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Thinking';

  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Failed to think';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to think';

  protected readonly openEvent = 'ai-reasoning-open-change';
  protected override readonly followsStatus = true;
  protected override readonly watches = { childList: true, characterData: true, subtree: true };

  private startedAt?: number;
  private measured?: number;

  protected override statusChanged(previous: AiStatus | null, status: AiStatus | null): void {
    if (status === 'running') {
      this.startedAt = performance.now();
      this.measured = undefined;
    } else if (previous === 'running' && this.startedAt !== undefined) {
      this.measured = Math.max(1, Math.round((performance.now() - this.startedAt) / 1000));
    }
    super.statusChanged(previous, status);
  }

  /** The time to show: the page's, or the one measured. */
  private get time(): string | undefined {
    const value = seconds(this.duration) ?? this.measured;
    return this.status || value === undefined ? undefined : formatDuration(this.locale, value);
  }

  private get heading(): string {
    if (this.status === 'running') return this.runningLabel;
    if (this.status === 'error') return this.errorLabel;
    if (this.status === 'pending') return this.pendingLabel;
    const { time } = this;
    return time && this.durationPosition !== 'description'
      ? fillText(this.durationLabel, { duration: time })
      : this.label;
  }

  protected renderTitle() {
    return this.heading;
  }

  protected override renderDescription() {
    return this.durationPosition === 'description' ? (this.time ?? nothing) : nothing;
  }

  protected override renderContent() {
    return this.hasSlotted() ? html`<slot></slot>` : nothing;
  }

  /** Text keeps its line breaks. Elements are laid out as they are. */
  protected override contentClass(): string {
    return [...this.children].some((child) => !child.slot) ? '' : 'plain';
  }

  protected summary(): string {
    const after = this.durationPosition === 'description' ? this.time : undefined;
    return after ? `${this.heading} ${after}` : this.heading;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-reasoning': AiReasoning;
  }
}
