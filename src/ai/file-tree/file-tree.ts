import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { Button } from '../../components/button/button.js';
import { customElement, defineElements } from '../../components/_internal/define.js';
import { isRtl } from '../../components/_internal/direction.js';
import { inlineStyle } from '../../components/_internal/inline-style.js';
import { Typeahead } from '../../components/_internal/menu-typeahead.js';
import { NamingController } from '../../components/_internal/naming.js';
import type { OpenChangeReason } from '../../components/_internal/overlay-root.js';
import { chevronIcon, fileIcon, folderIcon } from './icons.js';

export interface AiFileTreeFile {
  type: 'file';
  name: string;
  /** Tells the file apart from every other file and folder. */
  path: string;
}

export interface AiFileTreeFolder {
  type: 'folder';
  name: string;
  path: string;
  children: AiFileTreeNode[];
  /** Whether it starts open. `true` by default. */
  open?: boolean;
}

export type AiFileTreeNode = AiFileTreeFile | AiFileTreeFolder;

export interface AiFileTreeSelectedChangeDetail {
  path: string;
}

export interface AiFileTreeOpenChangeDetail {
  path: string;
  open: boolean;
  reason: OpenChangeReason;
}

interface Row {
  node: AiFileTreeNode;
  level: number;
  position: number;
  size: number;
  parent: Row | undefined;
  /** Of a folder: whether it is open. */
  open: boolean;
  /** Inside a closed folder. */
  concealed: boolean;
}

/**
 * The files of a project, or those an agent changed, as folders that open.
 *
 * It is a tree with one Tab stop: the arrow keys move and open, Home and End go
 * to the ends, `*` opens the sibling folders and typing a name goes to it. What
 * the reader opened or closed is kept, by path, when `files` is set again.
 *
 * @element shadcn-ai-file-tree
 *
 * @fires {CustomEvent<AiFileTreeSelectedChangeDetail>} ai-file-tree-selected-change -
 * Before a user action selects a file. Cancelable. Detail `{ path }`.
 * @fires {CustomEvent<AiFileTreeOpenChangeDetail>} ai-file-tree-open-change -
 * Before a user action opens or closes a folder. Cancelable. Detail
 * `{ path, open, reason }`.
 *
 * @csspart tree - The tree.
 * @csspart item - Every file and folder.
 * @csspart file - A file.
 * @csspart folder - A folder.
 */
@customElement('shadcn-ai-file-tree')
export class AiFileTree extends LitElement {
  // A row looks like a small ghost button. It cannot be one: a tree item holds
  // the focus and the role itself.
  static override styles = [
    Button.styles,
    css`
      :host {
        display: block;
      }

      :host([hidden]) {
        display: none;
      }

      .tree {
        display: flex;
        flex-direction: column;
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
      }

      .row {
        flex: none;
        justify-content: flex-start;
        min-width: 0;
        margin-inline-start: calc((var(--_level) - 1) * var(--spacing-4));
        font-weight: var(--font-normal);
        text-align: start;
      }

      .row .icon {
        flex: none;
        width: var(--_icon-size);
        height: var(--_icon-size);
        pointer-events: none;
      }

      .row bdi {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .row.ghost[aria-expanded='true']:not(:hover) {
        background-color: transparent;
      }

      .row[aria-selected='true'] {
        --button-bg: var(--accent);
        --button-color: var(--accent-foreground);
      }

      .row[aria-expanded] .chevron {
        transition: rotate var(--transition-fast);
      }

      .row[aria-expanded='true'] .chevron {
        rotate: 90deg;
      }

      .row:dir(rtl) .chevron {
        scale: -1 1;
      }

      .row[aria-expanded='true']:dir(rtl) .chevron {
        rotate: -90deg;
      }

      /* Find in page still sees what is until-found, so it has a box of no size. */
      .row[hidden='until-found'] {
        position: absolute;
        height: 0;
        border-width: 0;
        overflow: hidden;
      }

      .row[hidden]:not([hidden='until-found']) {
        display: none;
      }

      .sr-only {
        display: none;
      }

      /* Forced colours drop the background that says what is chosen. */
      @media (forced-colors: active) {
        .row[aria-selected='true'] {
          forced-color-adjust: none;
          --button-bg: Highlight;
          --button-color: HighlightText;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .row,
        .row[aria-expanded] .chevron {
          transition: none;
        }
      }
    `,
  ];

  /** The files and folders at the top. Set a new array to change them. */
  @property({ attribute: false }) files: AiFileTreeNode[] = [];

  /** The path of the selected file. */
  @property({ type: String }) selected = '';

  /** The name of the tree. */
  @property({ type: String }) label = 'Files';

  /** Where Tab goes: the row that last had focus. */
  @state() private current = '';

  private readonly opened = new Map<string, boolean>();
  private readonly typeahead = new Typeahead();
  private rows: Row[] = [];
  private hadFocus = '';

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('.tree'),
      fallbackLabelledBy: () => [this.renderRoot.querySelector('.sr-only')],
    });
  }

  /** Whether the folder at `path` is open. */
  isOpen(path: string): boolean {
    const row = this.flatten().find((each) => each.node.path === path);
    return row ? row.open : (this.opened.get(path) ?? false);
  }

  /** Opens or closes the folder at `path`. Fires nothing. */
  setOpen(path: string, open: boolean): void {
    this.opened.set(path, open);
    this.requestUpdate();
  }

  /** Focuses the row that Tab would go to. */
  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector<HTMLElement>('[tabindex="0"]')?.focus(options);
  }

  private flatten(): Row[] {
    const rows: Row[] = [];
    const paths = new Set<string>();
    const walk = (nodes: AiFileTreeNode[], parent: Row | undefined): void => {
      // A path names one row. A second one, say half of a streamed list, is left out.
      const own = nodes.filter((node) => {
        if (paths.has(node.path)) return false;
        paths.add(node.path);
        return true;
      });
      own.forEach((node, index) => {
        const row: Row = {
          node,
          parent,
          level: parent ? parent.level + 1 : 1,
          position: index + 1,
          size: own.length,
          open: node.type === 'folder' && (this.opened.get(node.path) ?? node.open ?? true),
          concealed: !!parent && (parent.concealed || !parent.open),
        };
        rows.push(row);
        if (node.type === 'folder') walk(node.children ?? [], row);
      });
    };
    walk(this.files ?? [], undefined);
    return rows;
  }

  private get visible(): Row[] {
    return this.rows.filter((row) => !row.concealed);
  }

  private element(path: string): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`);
  }

  private get focused(): string {
    return (this.shadowRoot?.activeElement as HTMLElement | null)?.dataset.path ?? '';
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.hadFocus = this.focused;
    const before = this.hadFocus ? this.visible.map((row) => row.node.path) : [];
    this.rows = this.flatten();
    if (!this.hadFocus) return;
    const visible = this.visible;
    if (visible.some((row) => row.node.path === this.hadFocus)) return;
    // Its folder was closed, or it is gone: go to the folder, or to what took its place.
    let folder = this.rows.find((row) => row.node.path === this.hadFocus)?.parent;
    while (folder?.concealed) folder = folder.parent;
    const near = visible[Math.min(before.indexOf(this.hadFocus), visible.length - 1)];
    this.hadFocus = (folder ?? near)?.node.path ?? '';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    // Moving a row in the DOM takes its focus away.
    if (this.hadFocus && this.focused !== this.hadFocus) this.element(this.hadFocus)?.focus();
    this.hadFocus = '';
  }

  private requestOpen(row: Row, open: boolean, reason: OpenChangeReason = 'trigger-press'): boolean {
    if (row.node.type !== 'folder' || row.open === open) return false;
    const { path } = row.node;
    const event = new CustomEvent<AiFileTreeOpenChangeDetail>('ai-file-tree-open-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { path, open, reason },
    });
    if (!this.dispatchEvent(event)) return false;
    this.setOpen(path, open);
    return true;
  }

  private activate(row: Row): void {
    const { node } = row;
    if (node.type === 'folder') {
      this.requestOpen(row, !row.open);
      return;
    }
    if (node.path === this.selected) return;
    const event = new CustomEvent<AiFileTreeSelectedChangeDetail>('ai-file-tree-selected-change', {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: { path: node.path },
    });
    if (this.dispatchEvent(event)) this.selected = node.path;
  }

  private rowOf(event: Event): Row | undefined {
    const path = (event.target as HTMLElement).dataset?.path;
    return path === undefined ? undefined : this.rows.find((row) => row.node.path === path);
  }

  private onClick(event: Event): void {
    const row = this.rowOf(event);
    if (!row) return;
    // Safari does not focus what is clicked.
    (event.target as HTMLElement).focus();
    this.activate(row);
  }

  private onFocus(event: Event): void {
    const row = this.rowOf(event);
    if (row) this.current = row.node.path;
  }

  private onKeyDown(event: KeyboardEvent): void {
    const row = this.rowOf(event);
    if (!row || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const visible = this.visible;
    const index = visible.indexOf(row);
    const rtl = isRtl(this);
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backward = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next: Row | undefined;

    if (event.key === 'ArrowDown') next = visible[index + 1];
    else if (event.key === 'ArrowUp') next = visible[index - 1];
    else if (event.key === 'Home') next = visible[0];
    else if (event.key === 'End') next = visible[visible.length - 1];
    else if (event.key === forward) {
      if (row.node.type === 'folder' && !row.open) this.requestOpen(row, true);
      else if (visible[index + 1]?.parent === row) next = visible[index + 1];
    } else if (event.key === backward) {
      if (row.open) this.requestOpen(row, false);
      else next = row.parent;
    } else if (event.key === 'Enter' || (event.key === ' ' && !this.typeahead.typing)) {
      this.activate(row);
    } else if (event.key === '*') {
      for (const sibling of visible) {
        if (sibling.parent === row.parent) this.requestOpen(sibling, true);
      }
    } else if (event.key.length === 1) {
      const items = visible.map((each) => ({ textValue: each.node.name, row: each }));
      next = this.typeahead.find(event.key, items, items[index])?.row;
    } else {
      return;
    }

    event.preventDefault();
    if (next) this.element(next.node.path)?.focus();
  }

  /** Find in page matched a file in a closed folder, which the browser now shows. */
  private onBeforeMatch(event: Event): void {
    const row = this.rowOf(event);
    if (!row) return;
    const closed: Row[] = [];
    for (let folder = row.parent; folder; folder = folder.parent) if (!folder.open) closed.unshift(folder);
    if (closed.every((folder) => this.requestOpen(folder, true))) return;
    const target = event.target as HTMLElement;
    // Refused: hide it again once the browser is done with it.
    setTimeout(() => {
      if (this.rows.find((each) => each.node.path === row.node.path)?.concealed) {
        target.setAttribute('hidden', 'until-found');
      }
    });
  }

  private renderRow(row: Row, stop: string) {
    const { node, concealed } = row;
    const folder = node.type === 'folder';
    const hidden = !concealed ? nothing : 'onbeforematch' in HTMLElement.prototype ? 'until-found' : '';
    return html`<div
      part="item ${node.type}"
      class="row button ghost size-sm"
      role="treeitem"
      tabindex=${node.path === stop ? '0' : '-1'}
      data-path=${node.path}
      style=${inlineStyle({ '--_level': String(row.level) })}
      hidden=${hidden}
      aria-hidden=${concealed ? 'true' : nothing}
      aria-level=${row.level}
      aria-posinset=${row.position}
      aria-setsize=${row.size}
      aria-expanded=${folder ? String(row.open) : nothing}
      aria-selected=${folder ? nothing : String(node.path === this.selected)}
    >
      ${folder ? [chevronIcon(), folderIcon()] : fileIcon()}<bdi dir="ltr">${node.name}</bdi>
    </div>`;
  }

  override render() {
    const visible = this.visible;
    const has = (path: string) => visible.some((row) => row.node.path === path);
    const stop = has(this.current) ? this.current : has(this.selected) ? this.selected : visible[0]?.node.path;
    return html`<span class="sr-only">${this.label}</span>
      ${this.rows.length
        ? html`<div
            part="tree"
            class="tree"
            role="tree"
            @click=${this.onClick}
            @keydown=${this.onKeyDown}
            @focusin=${this.onFocus}
            @beforematch=${this.onBeforeMatch}
          >
            ${repeat(
              this.rows,
              (row) => row.node.path,
              (row) => this.renderRow(row, stop ?? ''),
            )}
          </div>`
        : html`<div part="tree"></div>`}`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-ai-file-tree': AiFileTree;
  }
}
