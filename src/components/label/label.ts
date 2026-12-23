import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';

const isLabelable = (element: Element): element is HTMLElement =>
    element.matches('button, input:not([type="hidden"]), select, textarea, meter, output, progress') ||
    (element.constructor as { formAssociated?: boolean }).formAssociated === true;

/**
 * A label for a form control. Clicking it focuses or activates the control it
 * names with `for`, or the one inside it. The shadcn form controls take their
 * accessible name from it.
 * 
 * @element shadcn-label
 * 
 * @slot - Label text content
 * 
 * @cssprop --label-color - Label text color override
 */
@customElement('shadcn-label')
export class Label extends LitElement {
    static styles = [
        css`
      :host {
        display: inline-block;
      }

      .label {
        font-size: var(--font-size-sm);
        font-weight: var(--font-medium);
        line-height: var(--leading-none);
        color: var(--label-color, var(--foreground));
        cursor: default;
        user-select: none;
      }

      .label:has(+ :disabled) {
        cursor: not-allowed;
        opacity: 0.7;
      }
    `,
    ];

    /**
     * The ID of the form control this label is for
     */
    @property({ type: String, reflect: true }) for?: string;

    constructor() {
        super();
        this.addEventListener('click', this._activateControl);
    }

    /** The control this label names, as on a native `<label>`. */
    get control(): HTMLElement | null {
        if (this.for) {
            const root = this.getRootNode() as Document | ShadowRoot;
            return root.getElementById?.(this.for) ?? null;
        }
        return [...this.querySelectorAll<HTMLElement>('*')].find(isLabelable) ?? null;
    }

    render() {
        return html`
      <label
        part="label"
        class="label"
      >
        <slot></slot>
      </label>
    `;
    }

    private _activateControl(event: Event) {
        if (event.defaultPrevented) return;
        const control = this.control;
        // A click on the control, or on a link in the label, already does its own thing.
        const path = event.composedPath();
        const handled = path.slice(0, path.indexOf(this)).some(
            (node) => node instanceof Element && (node === control || node.matches('a[href]') || isLabelable(node)),
        );
        if (!control || handled || !isLabelable(control)) return;
        control.focus();
        control.click();
    }
}

declare global {
    interface HTMLElementTagNameMap {
        'shadcn-label': Label;
    }
}
