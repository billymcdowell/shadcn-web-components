/**
 * What Enter in a field does, as the HTML standard has it. The browser cannot do
 * it for a field inside a shadow root, which is in no form of its own.
 */
import { requestSubmit } from './form-methods.js';
import { asSubmitAttempt } from './submit-attempt.js';

const blockingTypes = new Set([
  'text',
  'search',
  'url',
  'tel',
  'email',
  'password',
  'date',
  'month',
  'week',
  'time',
  'datetime-local',
  'number',
]);

/** Whether a field of this input type stops Enter submitting a form that has no submit button. */
export const blocksImplicitSubmission = (type: string): boolean => blockingTypes.has(type);

interface FormMember extends Element {
  readonly isSubmitButton?: boolean;
  readonly blocksImplicitSubmission?: boolean;
}

const isNativeSubmitButton = (element: Element): boolean =>
  (element instanceof HTMLButtonElement && element.type === 'submit') ||
  (element instanceof HTMLInputElement && (element.type === 'submit' || element.type === 'image'));

/** The form's submit buttons in tree order, native and shadcn. */
function submitButtons(form: HTMLFormElement): HTMLElement[] {
  const root = form.getRootNode() as Document | ShadowRoot | Element;
  // `form.elements` leaves image buttons out.
  const images = [...root.querySelectorAll<HTMLInputElement>('input[type="image"]')].filter(
    (input) => input.form === form,
  );
  return [...([...form.elements] as FormMember[]), ...images]
    .filter((element) => isNativeSubmitButton(element) || (element as FormMember).isSubmitButton === true)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)) as HTMLElement[];
}

const isBlockingNative = (element: Element): boolean =>
  element instanceof HTMLInputElement && blockingTypes.has(element.type);

/**
 * Submits `form` for Enter in a field the browser does not see. With
 * `buttonOnly`, only through a submit button: what browsers do for Enter on a
 * checkbox or radio.
 */
export function submitImplicitly(form: HTMLFormElement, { buttonOnly = false } = {}): void {
  const [button] = submitButtons(form);
  if (button) {
    // A disabled button ignores this, which is what the standard asks for.
    button.click();
    return;
  }
  if (buttonOnly) return;
  const blocking = ([...form.elements] as FormMember[]).filter(
    (element) => isBlockingNative(element) || element.blocksImplicitSubmission === true,
  );
  if (blocking.length <= 1) asSubmitAttempt(() => requestSubmit(form));
}

/**
 * Whether `button` has to answer Enter from a native field itself. With several
 * such fields and no native submit button, the browser does nothing: it does
 * not know a custom element can be the default button.
 */
export function isDefaultButtonForNativeFields(form: HTMLFormElement, button: HTMLElement): boolean {
  const buttons = submitButtons(form);
  return (
    buttons[0] === button &&
    !buttons.some(isNativeSubmitButton) &&
    [...form.elements].filter(isBlockingNative).length > 1
  );
}
