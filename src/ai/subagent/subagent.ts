import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import '../../components/badge/badge.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { fill, fillText, formatDuration, seconds, text } from '../reasoning/format.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail } from '../reasoning/row.js';

export type AiSubagentOpenChangeDetail = AiOpenChangeDetail;

/**
 * Work the agent hands to a subagent. The line names the run, "Ran the research
 * agent". Under it are the model and tools it has, then what you put inside: the
 * task it was given, a `shadcn-trace` of its calls, what it found.
 *
 * With nothing to show it is a plain line. Set `open` to show it as it runs.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-subagent
 *
 * @slot - The task, the calls and the report.
 * @slot icon - An icon instead of the one that shows the status.
 *
 * @fires {CustomEvent<AiSubagentOpenChangeDetail>} ai-subagent-open-change - Before
 * the reader opens or closes it. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart line - The line.
 * @csspart trigger - The line's button, once there is something to open.
 * @csspart content - The box around the details.
 * @csspart badges - The model and tools.
 */
@customElement('shadcn-ai-subagent')
export class AiSubagent extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-3);
      }

      .badges {
        display: flex;
        flex-wrap: wrap;
        gap: var(--spacing-1-5);
      }

      .tool::part(badge) {
        font-family: var(--font-mono);
      }

      /* A paragraph's own margins would add to the gap. */
      ::slotted(p) {
        margin: 0;
      }
    `,
  ];

  /** What ran, as it reads in the title. */
  @property({ type: String }) name = 'the subagent';

  /** The model it runs on. */
  @property({ type: String }) model?: string | null;

  /** The names of the tools it has. */
  @property({ type: Array }) tools?: string[] | null;

  /** How long it ran, in seconds. */
  @property({ type: Number }) duration?: number | null;

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Running {name}';

  @property({ type: String }) label = 'Ran {name}';

  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Failed to run {name}';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to run {name}';

  protected readonly openEvent = 'ai-subagent-open-change';

  private get template(): string {
    if (this.status === 'running') return this.runningLabel;
    if (this.status === 'error') return this.errorLabel;
    if (this.status === 'pending') return this.pendingLabel;
    return this.label;
  }

  protected renderTitle() {
    return fill(this.template, { name: html`<bdi>${text(this.name)}</bdi>` });
  }

  protected override renderDescription() {
    const value = seconds(this.duration);
    return value === undefined ? nothing : formatDuration(this.locale, value);
  }

  protected override renderContent() {
    const tools = (Array.isArray(this.tools) ? this.tools : []).map(text).filter(Boolean);
    const badged = Boolean(this.model) || tools.length > 0;
    if (!badged && !this.hasSlotted()) return nothing;
    return html`${badged
        ? html`<div part="badges" class="badges">
            ${this.model
              ? html`<shadcn-badge variant="secondary"><bdi>${this.model}</bdi></shadcn-badge>`
              : nothing}${tools.map(
              (tool) => html`<shadcn-badge variant="outline" class="tool"><bdi>${tool}</bdi></shadcn-badge>`,
            )}
          </div>`
        : nothing}<slot></slot>`;
  }

  protected summary(): string {
    return fillText(this.template, { name: text(this.name) });
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-subagent': AiSubagent;
  }
}
