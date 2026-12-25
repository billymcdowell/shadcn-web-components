import { css, html, nothing, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import type { TraceCollapsibleOpenChangeDetail } from '../../components/trace/trace.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { deepActiveElement, flatContains } from '../../components/_internal/focus.js';
import { circleCheckIcon } from '../../components/_internal/icons.js';
import { countText, formatList, keyed, objects, text } from '../reasoning/format.js';
import { circleDotIcon, circleIcon, listChecksIcon, listTodoIcon } from '../reasoning/icons.js';
import { AgentRow, rowStyles, type AiOpenChangeDetail } from '../reasoning/row.js';

export type AiQueueTodoStatus = 'pending' | 'running' | 'done';

export interface AiQueueTodo {
  title: string;
  /** Without one the todo is pending. */
  status?: AiQueueTodoStatus;
  /** A todo with one opens to show it. */
  description?: string;
  /** Keeps the row when the list is sent again with its todos reworded. */
  id?: string;
}

export type AiQueueSection = 'pending' | 'completed';

export interface AiQueueOpenChangeDetail extends AiOpenChangeDetail {
  section: AiQueueSection;
}

interface Todo {
  item: AiQueueTodo;
  key: string;
}

const statusOf = (todo: AiQueueTodo): AiQueueTodoStatus =>
  todo.status === 'done' || todo.status === 'running' ? todo.status : 'pending';

/**
 * The agent's todo list, in two sections, to do and completed, each with its
 * count. A todo moves to the second when it is done. Send the whole list each
 * time: rows that are still there are kept, with what the reader opened.
 *
 * A todo in progress shimmers while the queue's `status` is `running`. A section
 * with nothing in it is not shown.
 *
 * `aria-label` names the list.
 *
 * @element shadcn-ai-queue
 *
 * @fires {CustomEvent<AiQueueOpenChangeDetail>} ai-queue-open-change - Before the
 * reader opens or closes a section. Cancelable. Detail
 * `{ open, reason, section }`, where `section` is `pending` or `completed`.
 *
 * @csspart queue - The list of sections.
 */
@customElement('shadcn-ai-queue')
export class AiQueue extends AgentRow {
  static override styles = [
    rowStyles,
    css`
      shadcn-trace-collapsible-content::part(content) {
        overflow-wrap: anywhere;
      }
    `,
  ];

  /** Every todo, in order. */
  @property({ type: Array }) todos?: AiQueueTodo[] | null;

  /** Whether the completed section is shown. `open` is the one for what is left. */
  @property({ type: Boolean, reflect: true, attribute: 'completed-open' }) completedOpen = false;

  /** The heading of what is left, for any number but one. */
  @property({ type: String }) label = '{count} to do';

  @property({ type: String, attribute: 'one-label' }) oneLabel = '{count} to do';

  @property({ type: String, attribute: 'completed-label' }) completedLabel = '{count} completed';

  @property({ type: String, attribute: 'completed-one-label' }) completedOneLabel = '{count} completed';

  /** Read before a done todo. */
  @property({ type: String, attribute: 'done-label' }) doneLabel = 'Done:';

  @property({ type: String, attribute: 'running-step-label' }) runningStepLabel = 'In progress:';

  @property({ type: String, attribute: 'pending-step-label' }) pendingStepLabel = 'To do:';

  protected readonly openEvent = 'ai-queue-open-change';

  /** The todos the reader has open. */
  private readonly openTodos = new Set<string>();

  /** The todo that had focus before the list changed. */
  private focused?: string;

  private get list(): Todo[] {
    const todos = objects<AiQueueTodo>(this.todos);
    return keyed(todos, (todo) => text(todo.id) || text(todo.title));
  }

  protected override namedElement(): Element | null {
    return this.renderRoot.querySelector('shadcn-trace');
  }

  private heading(section: AiQueueSection, count: number): string {
    return section === 'pending'
      ? countText(this.locale, count, this.oneLabel, this.label)
      : countText(this.locale, count, this.completedOneLabel, this.completedLabel);
  }

  private counts(): Record<AiQueueSection, Todo[]> {
    const list = this.list;
    return {
      pending: list.filter(({ item }) => statusOf(item) !== 'done'),
      completed: list.filter(({ item }) => statusOf(item) === 'done'),
    };
  }

  private toggleSection(section: AiQueueSection, event: CustomEvent<TraceCollapsibleOpenChangeDetail>): void {
    // Those of the todos pass through here too.
    if (event.target !== event.currentTarget) return;
    event.stopPropagation();
    const { open, reason } = event.detail;
    const allowed = this.dispatchEvent(
      new CustomEvent<AiQueueOpenChangeDetail>(this.openEvent, {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { open, reason, section },
      }),
    );
    if (!allowed) return event.preventDefault();
    if (section === 'pending') this.open = open;
    else this.completedOpen = open;
  }

  private toggleTodo(key: string, event: CustomEvent<TraceCollapsibleOpenChangeDetail>): void {
    event.stopPropagation();
    if (event.detail.open) this.openTodos.add(key);
    else this.openTodos.delete(key);
  }

  private renderTodo({ item, key }: Todo) {
    const status = statusOf(item);
    const [icon, said] =
      status === 'done'
        ? [circleCheckIcon(), this.doneLabel]
        : status === 'running'
          ? [circleDotIcon(), this.runningStepLabel]
          : [circleIcon(), this.pendingStepLabel];
    const line = html`<shadcn-trace-line
      status=${status === 'running' && this.status === 'running' ? 'running' : nothing}
    >
      <shadcn-trace-icon>${icon}</shadcn-trace-icon>
      <shadcn-trace-title><span class="sr-only">${said} </span>${text(item.title)}</shadcn-trace-title>
    </shadcn-trace-line>`;
    const description = text(item.description);
    if (!description) return html`<div data-key=${key}>${line}</div>`;
    return html`<shadcn-trace-collapsible
      data-key=${key}
      .open=${live(this.openTodos.has(key))}
      ?disabled=${this.disabled}
      @trace-collapsible-open-change=${(event: CustomEvent<TraceCollapsibleOpenChangeDetail>) =>
        this.toggleTodo(key, event)}
    >
      <shadcn-trace-collapsible-trigger>${line}</shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content>${description}</shadcn-trace-collapsible-content>
    </shadcn-trace-collapsible>`;
  }

  private renderSection(section: AiQueueSection, todos: Todo[]) {
    if (!todos.length) return nothing;
    return html`<shadcn-trace-collapsible
      data-section=${section}
      .open=${live(section === 'pending' ? this.open : this.completedOpen)}
      ?disabled=${this.disabled}
      @trace-collapsible-open-change=${(event: CustomEvent<TraceCollapsibleOpenChangeDetail>) =>
        this.toggleSection(section, event)}
    >
      <shadcn-trace-collapsible-trigger>
        <shadcn-trace-line>
          ${this.hideIcon
            ? nothing
            : html`<shadcn-trace-icon>${section === 'pending' ? listTodoIcon() : listChecksIcon()}</shadcn-trace-icon>`}
          <shadcn-trace-title>${this.heading(section, todos.length)}</shadcn-trace-title>
        </shadcn-trace-line>
      </shadcn-trace-collapsible-trigger>
      <shadcn-trace-collapsible-content>
        <shadcn-trace
          >${repeat(
            todos,
            ({ key }) => key,
            (todo) => this.renderTodo(todo),
          )}</shadcn-trace
        >
      </shadcn-trace-collapsible-content>
    </shadcn-trace-collapsible>`;
  }

  protected renderTitle() {
    return nothing;
  }

  protected override renderBody() {
    const { pending, completed } = this.counts();
    return html`<shadcn-trace part="queue"
      >${this.renderSection('pending', pending)}${this.renderSection('completed', completed)}</shadcn-trace
    >`;
  }

  protected summary(): string {
    const { pending, completed } = this.counts();
    return formatList(this.locale, [
      this.heading('pending', pending.length),
      this.heading('completed', completed.length),
    ]);
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const active = deepActiveElement();
    const todo = active
      ? [...this.renderRoot.querySelectorAll('[data-key]')].find((row) => flatContains(row, active))
      : undefined;
    this.focused = todo?.getAttribute('data-key') ?? undefined;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const key = this.focused;
    if (key !== undefined) void this.keepFocus(key);
  }

  /** A todo that moved to the other section takes focus with it. */
  private async keepFocus(key: string): Promise<void> {
    const row = this.renderRoot.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (row && flatContains(row, deepActiveElement())) return;
    const section = row?.closest('[data-section]');
    const target =
      section?.hasAttribute('open') === false
        ? section.querySelector<HTMLElement>(':scope > shadcn-trace-collapsible-trigger')
        : row?.querySelector<HTMLElement>(':scope > shadcn-trace-collapsible-trigger');
    if (!target) return;
    // The trace draws a new row's button in its own turn.
    await (target as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete;
    target.focus();
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-queue': AiQueue;
  }
}
