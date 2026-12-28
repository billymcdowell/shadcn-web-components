import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import type { Direction } from './watch.js';

/**
 * Sets the reading direction for what is in it. It puts `dir` on itself, so the
 * browser's layout, `:dir()` in CSS, this library's components and their
 * shadow roots all agree, and so do their popups, which stay where they are in
 * the page. It has no box of its own.
 *
 * Put `dir` on `<html>` when the whole page reads one way: something a script
 * adds to `document.body` is not inside the provider.
 *
 * Read the direction with `getDirection(element)` and follow it with
 * `onDirectionChange(element, listener)`, both exported beside the element.
 *
 * @element shadcn-direction-provider
 *
 * @slot - What reads in this direction.
 */
@customElement('shadcn-direction-provider')
export class DirectionProvider extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  private _direction?: Direction;

  /**
   * `ltr` or `rtl`. Without it the element leaves `dir` to the page, and what is
   * in it reads like what is around it.
   */
  @property({ type: String })
  get direction(): Direction | undefined {
    return this._direction;
  }

  set direction(value: Direction | null | undefined) {
    const had = this._direction;
    this._direction = value ?? undefined;
    // At once, not at the next render: a script may ask straight afterwards.
    if (this._direction) this.setAttribute('dir', this._direction);
    else if (had) this.removeAttribute('dir');
  }

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-direction-provider': DirectionProvider;
  }
}
