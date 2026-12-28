/**
 * The base-nova look that Select, Combobox and Command share. A component that
 * differs overrides the rule in its own styles.
 */
import { css } from 'lit';

export const listItemStyles = css`
  :host {
    display: block;
    outline: none;
  }

  :host([hidden]),
  :host([filtered]) {
    display: none;
  }

  .item {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--spacing-1-5);
    width: 100%;
    padding-block: var(--spacing-1);
    padding-inline: var(--spacing-1-5) var(--spacing-8);
    border-radius: var(--radius-md);
    font-size: var(--font-size-sm);
    line-height: 1.25rem;
    cursor: default;
    -webkit-user-select: none;
    user-select: none;
  }

  :host([data-highlighted]) .item {
    background-color: var(--accent);
    color: var(--accent-foreground);
    /* Forced colours drop the background but paint this outline. */
    outline: 2px solid transparent;
    outline-offset: -2px;
  }

  :host([disabled]) {
    pointer-events: none;
  }

  :host([disabled]) .item {
    opacity: 0.5;
  }

  ::slotted(svg) {
    flex-shrink: 0;
    pointer-events: none;
  }

  ::slotted(svg:not([class*='size-'])) {
    width: 1rem;
    height: 1rem;
  }

  .indicator {
    position: absolute;
    inset-inline-end: var(--spacing-2);
    display: none;
    width: 1rem;
    height: 1rem;
    pointer-events: none;
  }

  :host([aria-selected='true']) .indicator {
    display: flex;
  }
`;

export const listGroupStyles = css`
  :host {
    display: block;
  }

  :host([hidden]) {
    display: none;
  }
`;

export const listLabelStyles = css`
  :host {
    display: block;
  }

  :host([hidden]) {
    display: none;
  }

  .label {
    padding: var(--spacing-1) var(--spacing-1-5);
    color: var(--muted-foreground);
    font-size: var(--font-size-xs);
    line-height: 1rem;
  }
`;

export const listSeparatorStyles = css`
  :host {
    display: block;
    pointer-events: none;
  }

  :host([hidden]) {
    display: none;
  }

  .separator {
    height: 1px;
    margin-block: var(--spacing-1);
    margin-inline: calc(-1 * var(--spacing-1));
    background: var(--border);
  }

  /* Forced colours drop the background, and the line with it. */
  @media (forced-colors: active) {
    .separator {
      background: CanvasText;
    }
  }
`;

/** The box of a popup list, for the `.surface` of floating content. */
export const listSurfaceStyles = css`
  :host {
    display: block;
  }

  :host([hidden]) {
    display: none;
  }

  .surface {
    min-width: 9rem;
    max-width: var(--available-width);
    max-height: var(--available-height);
    overflow: hidden;
    border-radius: var(--radius-lg);
    background: var(--popover);
    color: var(--popover-foreground);
    font-family: var(--font-sans);
    font-size: var(--font-size-sm);
    line-height: 1.25rem;
    box-shadow:
      0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent),
      var(--shadow-md);
  }

  .surface:popover-open {
    display: flex;
    flex-direction: column;
  }
`;

export const visuallyHiddenStyles = css`
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
