import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { circleCheckIcon } from '../../components/_internal/icons.js';
import { fillText, formatNumber, keyed, objects, text } from '../reasoning/format.js';
import { circleAlertIcon, circleDotIcon, circleIcon, routeIcon } from '../reasoning/icons.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail, type AiStatus } from '../reasoning/row.js';

export type AiPlanOpenChangeDetail = AiOpenChangeDetail;
export type AiPlanStepStatus = 'done' | 'running' | 'pending' | 'error';

export interface AiPlanStep {
  title: string;
  /** Without one the step is pending. */
  status?: AiPlanStepStatus;
  /** Keeps the row when the plan is sent again with its steps reworded. */
  id?: string;
}

const statusOf = (step: AiPlanStep): AiPlanStepStatus =>
  step.status === 'done' || step.status === 'running' || step.status === 'error' ? step.status : 'pending';

/**
 * The steps the agent decided on before it started, with how many are done. Each
 * step is done, running, pending or failed; a running step shimmers while the
 * plan's own `status` is `running`. A failed step marks the plan as failed.
 *
 * What you put inside is shown above the steps, such as why the plan is what it
 * is.
 *
 * When the steps are not known up front, use Task. Group it with other rows in a
 * `shadcn-trace`.
 *
 * @element shadcn-ai-plan
 *
 * @slot title - The goal, such as "Plan: migrate to Base UI".
 * @slot - More about the plan, above the steps.
 * @slot icon - An icon instead of the route.
 *
 * @fires {CustomEvent<AiPlanOpenChangeDetail>} ai-plan-open-change - Before the
 * reader opens or closes it. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart line - The plan's line.
 * @csspart trigger - The line's button, once there are steps.
 * @csspart content - The box around the details and steps.
 */
@customElement('shadcn-ai-plan')
export class AiPlan extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-3);
      }

      ::slotted(p) {
        margin: 0;
      }
    `,
  ];

  /** The steps, in order. */
  @property({ type: Array }) steps?: AiPlanStep[] | null;

  /** The title when the page slots none. */
  @property({ type: String }) label = 'Plan';

  /** How far it has got, with `{done}` and `{total}`. */
  @property({ type: String, attribute: 'progress-label' }) progressLabel = '{done} of {total} done';

  /** Read before a done step. */
  @property({ type: String, attribute: 'done-label' }) doneLabel = 'Done:';

  @property({ type: String, attribute: 'running-step-label' }) runningStepLabel = 'In progress:';

  @property({ type: String, attribute: 'pending-step-label' }) pendingStepLabel = 'To do:';

  @property({ type: String, attribute: 'error-step-label' }) errorStepLabel = 'Failed:';

  protected readonly openEvent = 'ai-plan-open-change';
  protected override readonly watches = { childList: true };

  private get list(): AiPlanStep[] {
    return objects<AiPlanStep>(this.steps);
  }

  protected override get shownStatus(): AiStatus | null | undefined {
    return this.status ?? (this.list.some((step) => statusOf(step) === 'error') ? 'error' : undefined);
  }

  private get progress(): string | undefined {
    const steps = this.list;
    if (!steps.length) return undefined;
    return fillText(this.progressLabel, {
      done: formatNumber(this.locale, steps.filter((step) => statusOf(step) === 'done').length),
      total: formatNumber(this.locale, steps.length),
    });
  }

  protected override renderIcon() {
    return routeIcon();
  }

  protected renderTitle() {
    return html`<slot name="title">${this.label}</slot>`;
  }

  protected override renderDescription() {
    return this.progress ?? nothing;
  }

  private renderStep(step: AiPlanStep) {
    const status = statusOf(step);
    // A step said to be running is not while the agent has stopped.
    const shown =
      status === 'pending' || status === 'error'
        ? status
        : status === 'running' && this.status === 'running'
          ? 'running'
          : nothing;
    const [icon, said] =
      status === 'done'
        ? [circleCheckIcon(), this.doneLabel]
        : status === 'running'
          ? [circleDotIcon(), this.runningStepLabel]
          : status === 'error'
            ? [circleAlertIcon(), this.errorStepLabel]
            : [circleIcon(), this.pendingStepLabel];
    return html`<shadcn-trace-line status=${shown}>
      <shadcn-trace-icon>${icon}</shadcn-trace-icon>
      <shadcn-trace-title><span class="sr-only">${said} </span>${text(step.title)}</shadcn-trace-title>
    </shadcn-trace-line>`;
  }

  protected override renderContent() {
    const steps = this.list;
    if (!steps.length && !this.hasSlotted()) return nothing;
    return html`<slot></slot>${steps.length
        ? html`<shadcn-trace
            >${repeat(
              keyed(steps, (step) => text(step.id) || text(step.title)),
              ({ key }) => key,
              ({ item }) => this.renderStep(item),
            )}</shadcn-trace
          >`
        : nothing}`;
  }

  protected summary(): string {
    return [this.slottedText('title') || this.label, this.progress].filter(Boolean).join(', ');
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-plan': AiPlan;
  }
}
