import { html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { safeUrl } from '../../components/_internal/safe-url.js';
import { countText, objects, text } from '../reasoning/format.js';
import { arrowUpRightIcon, globeIcon } from '../reasoning/icons.js';
import { AgentRow, type AiOpenChangeDetail } from '../reasoning/row.js';

export type AiSourcesOpenChangeDetail = AiOpenChangeDetail;

export interface AiSource {
  url: string;
  /** Without one the host of the URL is shown. */
  title?: string;
}

function hostOf(url: string): string {
  try {
    return new URL(url, document.baseURI).hostname || url;
  } catch {
    return url;
  }
}

/**
 * The links the agent used for a reply: a line that says how many, "Used 3
 * sources", and opens into them. A URL that comes twice is listed once. Links
 * open in a new tab. A URL that could run a script, such as `javascript:`, is
 * shown as text without a link.
 *
 * With no sources and no `status` it shows nothing. Group it with other rows in a
 * `shadcn-trace`.
 *
 * @element shadcn-ai-sources
 *
 * @slot icon - An icon instead of the globe.
 *
 * @fires {CustomEvent<AiSourcesOpenChangeDetail>} ai-sources-open-change - Before
 * the reader opens or closes it. Cancelable. Detail `{ open, reason }`.
 *
 * @csspart line - The line that counts.
 * @csspart trigger - The line's button, once there are sources.
 * @csspart content - The box around the list.
 */
@customElement('shadcn-ai-sources')
export class AiSources extends AgentRow {
  /** The pages used, in the order to list them. */
  @property({ type: Array }) sources?: AiSource[] | null;

  /** Shows a globe before each source. */
  @property({ type: Boolean, attribute: 'item-icons' }) itemIcons = false;

  /** The title once done, for any number of sources but one. */
  @property({ type: String }) label = 'Used {count} sources';

  @property({ type: String, attribute: 'one-label' }) oneLabel = 'Used {count} source';

  @property({ type: String, attribute: 'running-label' }) runningLabel = 'Searching for sources';

  @property({ type: String, attribute: 'error-label' }) errorLabel = 'Failed to get sources';

  @property({ type: String, attribute: 'pending-label' }) pendingLabel = 'Waiting to search for sources';

  /** Read after the title of each link. */
  @property({ type: String, attribute: 'new-tab-label' }) newTabLabel = '(opens in a new tab)';

  protected readonly openEvent = 'ai-sources-open-change';

  /** Each URL once, as it first came. */
  private get list(): AiSource[] {
    const seen = new Set<string>();
    return objects<AiSource>(this.sources).filter((source) => {
      const url = text(source.url);
      if (!url || seen.has(url)) return false;
      seen.add(url);
      return true;
    });
  }

  private get heading(): string {
    if (this.status === 'running') return this.runningLabel;
    if (this.status === 'error') return this.errorLabel;
    if (this.status === 'pending') return this.pendingLabel;
    return countText(this.locale, this.list.length, this.oneLabel, this.label);
  }

  protected override renderIcon() {
    return globeIcon();
  }

  protected renderTitle() {
    return this.heading;
  }

  private renderSource(source: AiSource) {
    const url = safeUrl(text(source.url));
    const title = text(source.title) || hostOf(source.url);
    const icon = this.itemIcons ? html`<shadcn-trace-icon>${globeIcon()}</shadcn-trace-icon>` : nothing;
    if (url === undefined) {
      return html`<shadcn-trace-line>${icon}<shadcn-trace-title>${title}</shadcn-trace-title></shadcn-trace-line>`;
    }
    return html`<a href=${url} target="_blank" rel="noreferrer noopener">
      <shadcn-trace-line>
        ${icon}
        <shadcn-trace-title
          ><bdi>${title}</bdi><span class="sr-only"> ${this.newTabLabel}</span></shadcn-trace-title
        >
        <shadcn-trace-icon>${arrowUpRightIcon()}</shadcn-trace-icon>
      </shadcn-trace-line>
    </a>`;
  }

  protected override renderContent() {
    const list = this.list;
    if (!list.length) return nothing;
    return html`<shadcn-trace
      >${repeat(
        list,
        (source) => source.url,
        (source) => this.renderSource(source),
      )}</shadcn-trace
    >`;
  }

  protected override renderBody() {
    return this.list.length || this.status ? super.renderBody() : nothing;
  }

  protected summary(): string {
    return this.heading;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-sources': AiSources;
  }
}
