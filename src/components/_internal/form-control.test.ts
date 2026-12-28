import { css, html, LitElement } from 'lit';
import { describe, expect, test, vi } from 'vitest';
import { accessibleNodes, click, deepActiveElement, get, mount, press, settle } from '../../../test/helpers.js';
import '../label/index.js';
import { FormControl, type FormValue, type Validity } from './form-control.js';

// Properties are declared with `static properties`: the test files are not
// compiled with decorators.

/** A checked control around a native checkbox, as Checkbox will be built. */
class TestCheckbox extends FormControl {
  static properties = { checked: { type: Boolean } };
  private _checked = false;
  value = 'on';

  private get _input() {
    return this.renderRoot?.querySelector('input') ?? null;
  }

  get checked(): boolean {
    return this._checked;
  }

  set checked(checked: boolean) {
    this._checked = checked;
    this.syncForm();
  }

  protected get control() {
    return this._input;
  }

  protected formValue() {
    return this.checked ? this.value : null;
  }

  protected override formState() {
    return this.checked ? 'checked' : 'unchecked';
  }

  protected writeControl() {
    this._input!.checked = this.checked;
  }

  protected readControl() {
    const old = this._checked;
    this._checked = this._input!.checked;
    this.requestUpdate('checked', old);
  }

  protected resetValue() {
    this.checked = this.hasAttribute('checked');
  }

  protected restoreValue(state: FormValue) {
    this.checked = state === 'checked';
  }

  render() {
    return html`<input type="checkbox" ?required=${this.required} ?disabled=${this.isDisabled} />`;
  }
}
customElements.define('test-checkbox', TestCheckbox);

/** A control with no native input, so it validates and reports changes itself. */
class TestSwitch extends FormControl {
  static styles = css`
    button {
      width: 2rem;
      height: 1rem;
    }
  `;

  static properties = { checked: { type: Boolean } };
  private _checked = false;
  value = 'on';

  private get _button() {
    return this.renderRoot?.querySelector('button') ?? null;
  }

  get checked(): boolean {
    return this._checked;
  }

  set checked(checked: boolean) {
    this._checked = checked;
    this.syncForm();
  }

  protected get control() {
    return this._button;
  }

  protected formValue() {
    return this.checked ? this.value : null;
  }

  protected override validate(): Validity {
    const missing = this.required && !this.checked;
    return { flags: missing ? { valueMissing: true } : {}, message: missing ? 'Turn this on.' : '' };
  }

  protected writeControl() {
    this._button!.setAttribute('aria-checked', String(this.checked));
  }

  protected readControl() {}

  protected resetValue() {
    this.checked = this.hasAttribute('checked');
  }

  protected restoreValue(state: FormValue) {
    this.checked = state !== null;
  }

  render() {
    return html`<button
      type="button"
      role="switch"
      aria-checked=${this.checked}
      aria-label="Switch"
      ?disabled=${this.isDisabled}
      @click=${this._toggle}
    ></button>`;
  }

  private _toggle() {
    this.checked = !this.checked;
    this.commitUserChange();
  }
}
customElements.define('test-switch', TestSwitch);

type Checked = LitElement & TestCheckbox;

describe.each([
  ['test-checkbox', 'input'],
  ['test-switch', 'button'],
])('a checked control: %s', (tag, inner) => {
  const host = (page: Element) => get<Checked>(page, tag);
  const control = (page: Element) => get<HTMLElement>(host(page).shadowRoot!, inner);
  const data = (page: Element) => [...new FormData(get<HTMLFormElement>(page, 'form'))];
  const checked = (page: Element) => host(page).checked;

  function heard(page: Element) {
    const events: string[] = [];
    for (const name of ['click', 'input', 'change']) {
      host(page).addEventListener(name, () => events.push(name));
    }
    return events;
  }

  test('is submitted when checked, and reset to its attribute', async () => {
    const page = await mount(`<form><${tag} name="a" checked></${tag}><${tag} name="b"></${tag}></form>`);
    expect(data(page)).toEqual([['a', 'on']]);

    for (const element of page.querySelectorAll<Checked>(tag)) element.checked = !element.checked;
    expect(data(page)).toEqual([['b', 'on']]);

    get<HTMLFormElement>(page, 'form').reset();
    await settle();
    expect(data(page)).toEqual([['a', 'on']]);
  });

  test('takes back the state the browser saved', async () => {
    const page = await mount(`<form><${tag} name="a"></${tag}></form>`);

    (host(page) as Checked & { formStateRestoreCallback(state: string): void }).formStateRestoreCallback('checked');

    expect(data(page)).toEqual([['a', 'on']]);
  });

  test('is invalid when required and unchecked, and shows it after use', async () => {
    const page = await mount(`<form><${tag} required></${tag}></form>`);
    expect(get<HTMLFormElement>(page, 'form').checkValidity()).toBe(false);
    expect(host(page).validity.valueMissing).toBe(true);
    expect(host(page).validationMessage).not.toBe('');
    expect(host(page).hasAttribute('aria-invalid')).toBe(false);

    await click(control(page));
    expect(host(page).checkValidity()).toBe(true);
    await click(control(page));

    expect(host(page).getAttribute('aria-invalid')).toBe('true');
    expect(control(page).getAttribute('aria-invalid')).toBe('true');
  });

  test.each([
    ['its own box', `<${tag}></${tag}>`, null],
    ['a native label', `<label for="c">Label</label><${tag} id="c"></${tag}>`, 'label'],
    ['a wrapping label', `<label><span>Label</span><${tag}></${tag}></label>`, 'span'],
    ['its own box inside a label', `<label><span>Label</span><${tag}></${tag}></label>`, null],
    ['a shadcn-label', `<shadcn-label for="c">Label</shadcn-label><${tag} id="c"></${tag}>`, 'shadcn-label'],
  ])('toggles once from a click on %s', async (_, markup, target) => {
    const page = await mount(markup);
    const events = heard(page);

    // The host has the size of the control, so its centre is on the control.
    await click(target ? get(page, target) : host(page));

    expect(checked(page)).toBe(true);
    // A control without a native input reports the change while the click is on its way.
    expect([...events].sort()).toEqual(['change', 'click', 'input']);
    expect(deepActiveElement()).toBe(control(page));
  });

  test('click() toggles it, and preventDefault undoes a native checkbox', async () => {
    const page = await mount(`<${tag}></${tag}>`);

    host(page).click();
    expect(checked(page)).toBe(true);

    if (inner !== 'input') return;
    host(page).addEventListener('click', (event) => event.preventDefault());
    host(page).click();
    await settle();
    expect(checked(page)).toBe(true);
  });

  test('its events are heard outside the shadow root', async () => {
    const page = await mount(`<${tag}></${tag}>`);
    const onInput = vi.fn();
    const onChange = vi.fn();
    page.addEventListener('input', onInput);
    page.addEventListener('change', onChange);

    control(page).focus();
    await press(' ');

    expect(onInput).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledOnce();
  });

  test('does not change while a fieldset disables it', async () => {
    const page = await mount(`<form><fieldset disabled><${tag} name="a" checked></${tag}></fieldset></form>`);
    const events = heard(page);

    host(page).click();
    await settle();

    expect(events).toEqual([]);
    expect(data(page)).toEqual([]);
    expect(host(page).hasAttribute('disabled')).toBe(false);
    expect((await accessibleNodes(page)).find((node) => node.disabled)).toBeDefined();
  });
});
