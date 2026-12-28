/**
 * The base-nova look that Dropdown Menu, Context Menu and Menubar share. A menu
 * that differs overrides the rule in its own styles.
 *
 * Custom properties starting `--_menu` pass a state from the surface or an item
 * down to what is slotted into it, which only inheritance reaches: the page's
 * styles beat `::slotted()`.
 */
import { css } from 'lit';

export const menuSurfaceStyles = css`
  :host {
    display: contents;
  }

  :host([hidden]) {
    display: none;
  }

  .surface {
    min-width: 8rem;
    max-width: var(--available-width);
    max-height: var(--available-height);
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--spacing-1);
    border-radius: var(--radius-lg);
    background: var(--popover);
    color: var(--popover-foreground);
    font-size: var(--font-size-sm);
    line-height: 1.25rem;
    box-shadow:
      0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent),
      var(--shadow-md);
  }

  .surface[data-state='closed'] {
    overflow: hidden;
  }

  /* While a text field in the menu has focus the pointer does not move it, so hovering shows by itself. */
  .surface[data-typing] {
    --_menu-hover: var(--accent);
  }
`;

export const submenuSurfaceStyles = css`
  .surface {
    min-width: 96px;
    box-shadow:
      0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent),
      var(--shadow-lg);
  }
`;

export const menuItemStyles = css`
  :host {
    display: block;
    outline: none;
  }

  :host([hidden]) {
    display: none;
  }

  /* The item inside lets the pointer through; the element around it must too. */
  :host([disabled]) {
    pointer-events: none;
  }

  .item {
    box-sizing: border-box;
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--spacing-1-5);
    padding: var(--spacing-1) var(--spacing-1-5);
    border-radius: var(--radius-md);
    color: inherit;
    text-align: start;
    text-decoration: none;
    cursor: default;
    -webkit-user-select: none;
    user-select: none;
    outline: none;
  }

  :host([inset]) .item {
    padding-inline-start: var(--spacing-7);
  }

  .item:hover {
    background-color: var(--_menu-hover, transparent);
  }

  .item:focus,
  .item[aria-expanded='true'] {
    background-color: var(--accent);
    color: var(--accent-foreground);
    --_menu-shortcut: var(--accent-foreground);
  }

  /* Forced colours drop the background but paint this outline. */
  .item:focus {
    outline: 2px solid transparent;
    outline-offset: -2px;
  }

  .item.destructive {
    /* Upstream's light red is under 4.5:1 on its own tint, so it is darkened. */
    color: light-dark(color-mix(in oklab, var(--destructive) 85%, var(--foreground)), var(--destructive));
  }

  .item.destructive:focus {
    background-color: light-dark(
      color-mix(in oklab, var(--destructive) 10%, transparent),
      color-mix(in oklab, var(--destructive) 20%, transparent)
    );
  }

  .item[aria-disabled='true'] {
    pointer-events: none;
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

  .shortcut {
    margin-inline-start: auto;
    color: var(--_menu-shortcut, var(--muted-foreground));
    font-size: var(--font-size-xs);
    line-height: 1rem;
    letter-spacing: var(--tracking-widest);
  }

  .shortcut[hidden] {
    display: none;
  }

  /* Keys read in their own direction, also in a right-to-left menu. */
  .shortcut > slot {
    unicode-bidi: plaintext;
    display: block;
  }

  .chevron {
    display: flex;
    flex-shrink: 0;
    margin-inline-start: auto;
  }

  .chevron:dir(rtl) svg {
    transform: scaleX(-1);
  }
`;

/** The check at the inline end of checkbox and radio items. */
export const menuCheckableStyles = css`
  .item {
    padding-inline-end: var(--spacing-8);
  }

  .indicator {
    position: absolute;
    inset-inline-end: var(--spacing-2);
    display: flex;
    width: 1rem;
    height: 1rem;
    pointer-events: none;
  }
`;

export const menuLabelStyles = css`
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
    font-weight: var(--font-medium);
    line-height: 1rem;
  }

  :host([inset]) .label {
    padding-inline-start: var(--spacing-7);
  }
`;

export const menuGroupStyles = css`
  :host {
    display: block;
  }

  :host([hidden]) {
    display: none;
  }
`;

export const menuSeparatorStyles = css`
  :host {
    display: block;
  }

  :host([hidden]) {
    display: none;
  }

  .separator {
    height: 1px;
    margin: var(--spacing-1) calc(-1 * var(--spacing-1));
    background: var(--border);
  }

  /* Forced colours drop the background, and the line with it. */
  @media (forced-colors: active) {
    .separator {
      background: CanvasText;
    }
  }
`;

export const menuShortcutStyles = css`
  :host {
    display: contents;
  }

  :host([hidden]) {
    display: none;
  }

  .shortcut {
    margin-inline-start: auto;
    color: var(--_menu-shortcut, var(--muted-foreground));
    font-size: var(--font-size-xs);
    line-height: 1rem;
    letter-spacing: var(--tracking-widest);
  }

  .shortcut > slot {
    unicode-bidi: plaintext;
    display: block;
  }
`;
