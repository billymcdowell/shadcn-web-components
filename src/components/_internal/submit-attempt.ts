/**
 * Tells a submit attempt from a script that only checks validity. Both fire
 * `invalid`, so it counts as an attempt when it comes while the user presses a
 * button or Enter.
 */

let pressing = false;
let watching = false;

function press(): void {
  pressing = true;
  setTimeout(() => {
    pressing = false;
  });
}

const isButton = (node: EventTarget): boolean =>
  node instanceof HTMLButtonElement ||
  (node instanceof HTMLInputElement && ['button', 'submit', 'image'].includes(node.type));

/** Starts listening for presses. Safe to call again. */
export function watchSubmitAttempts(): void {
  if (watching) return;
  watching = true;
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter') press();
    },
    true,
  );
  window.addEventListener(
    'click',
    (event) => {
      if (event.composedPath().some(isButton)) press();
    },
    true,
  );
}

export const isSubmitAttempt = (): boolean => pressing;

/** Runs a submission that answers a press which is already over. */
export function asSubmitAttempt(submit: () => void): void {
  const before = pressing;
  pressing = true;
  try {
    submit();
  } finally {
    pressing = before;
  }
}
