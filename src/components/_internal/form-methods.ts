/**
 * The methods of a form, reached past the form itself: a control with the name or
 * id `reset` or `requestSubmit` takes the place of `form.reset`.
 */

export function requestSubmit(form: HTMLFormElement, submitter?: HTMLElement): void {
  HTMLFormElement.prototype.requestSubmit.call(form, submitter);
}

export function reset(form: HTMLFormElement): void {
  HTMLFormElement.prototype.reset.call(form);
}
