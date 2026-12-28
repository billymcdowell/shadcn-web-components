/** The small button in the corner of a group or of a menu item. */
import { css, html } from 'lit';
import { FormElement } from '../_internal/form-element.js';
import { SidebarController } from './context.js';

export const actionStyles = css`
  :host {
    position: absolute;
    display: flex;
    width: var(--spacing-5);
    height: var(--spacing-5);
  }

  :host([hidden]),
  :host([data-collapsible='icon']) {
    display: none;
  }

  button {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--sidebar-foreground);
    cursor: pointer;
    outline: none;
  }

  button:hover {
    background: var(--sidebar-accent);
    color: var(--sidebar-accent-foreground);
  }

  button:focus-visible {
    /* Forced colours drop box shadows but paint this outline. */
    outline: 2px solid transparent;
    box-shadow: 0 0 0 2px var(--sidebar-ring);
  }

  button:disabled,
  button[aria-disabled='true'] {
    cursor: default;
    opacity: 0.5;
    pointer-events: none;
  }

  /* A finger needs more room than the icon. */
  @media not all and (min-width: 768px) {
    button::after {
      content: '';
      position: absolute;
      inset: calc(var(--spacing-2) * -1);
    }
  }

  ::slotted(svg) {
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
  }
`;

export abstract class ActionElement extends FormElement {
  constructor() {
    super();
    new SidebarController(this);
  }

  override render() {
    return html`<button part="button" type="button" ?disabled=${this.isDisabled}><slot></slot></button>`;
  }
}
