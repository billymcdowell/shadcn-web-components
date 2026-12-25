import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail } from '../reasoning/row.js';

export type AiTaskOpenChangeDetail = AiOpenChangeDetail;

/**
 * A piece of work the agent is doing, such as finding the project files, with
 * each step under it as the agent takes it. It opens while `status` is `running`
 * and closes when it is done, until the reader has opened or closed it
 * themselves.
 *
 * The steps are not known up front: use Plan when they are. Write the title in
 * the present tense while the task runs, and in the past tense once it is done.
 *
 * Group it with other rows in a `shadcn-trace`.
 *
 * @element shadcn-ai-task
 *
 * @slot title - What the task is.
 * @slot - A `shadcn-trace` with the steps.
 * @slot icon - An icon instead of the one that shows the status.
 *
 * @fires {CustomEvent<AiTaskOpenChangeDetail>} ai-task-open-change - Before it
 * opens or closes, by the reader or with the status. Cancelable. Detail
 * `{ open, reason }`.
 *
 * @csspart line - The task's line.
 * @csspart trigger - The line's button, once there are steps.
 * @csspart content - The box around the steps.
 */
@customElement('shadcn-ai-task')
export class AiTask extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2);
      }
    `,
  ];

  /** The title when the page slots none. */
  @property({ type: String }) label = 'Task';

  protected readonly openEvent = 'ai-task-open-change';
  protected override readonly followsStatus = true;

  protected renderTitle() {
    return html`<slot name="title">${this.label}</slot>`;
  }

  protected override renderContent() {
    return this.hasSlotted() ? html`<slot></slot>` : nothing;
  }

  protected summary(): string {
    return this.slottedText('title') || this.label;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-task': AiTask;
  }
}
