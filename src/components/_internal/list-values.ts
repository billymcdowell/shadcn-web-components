/** What Select and Combobox share as form controls with one value or several. */

/** How far Page Up and Page Down move. */
export const pageStep = 10;

/** The strings of an array, and nothing of anything else. */
export const asList = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

export const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((each, index) => each === b[index]);

let requiredMessage: string | undefined;

/** The message a native select shows, in the browser's language. */
export function missingMessage(): string {
  if (requiredMessage === undefined) {
    const probe = document.createElement('select');
    probe.required = true;
    probe.add(new Option('', ''));
    requiredMessage = probe.validationMessage;
  }
  return requiredMessage || 'Please select an item in the list.';
}
