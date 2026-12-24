import { LitElement, html, css } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';

/**
 * Sidebar container.
 * 
 * @element shadcn-sidebar
 * 
 * @slot - Sidebar content
 */
@customElement('shadcn-sidebar')
export class Sidebar extends LitElement {
    static styles = [
        css`
      :host {
        display: block;
        height: 100%;
      }

      .sidebar {
        display: flex;
        flex-direction: column;
        height: 100%;
        background-color: var(--background);
        border-inline-end: 1px solid var(--border);
        width: var(--sidebar-width, 250px);
        transition: width var(--transition-normal);
      }
      
      :host([collapsed]) .sidebar {
        width: var(--sidebar-collapsed-width, 64px);
      }
    `,
    ];

    @property({ type: Boolean, reflect: true }) collapsed = false;

    render() {
        return html`
      <aside class="sidebar">
        <slot></slot>
      </aside>
    `;
    }
}

defineElements();

declare global {
    interface HTMLElementTagNameMap {
        'shadcn-sidebar': Sidebar;
    }
}
