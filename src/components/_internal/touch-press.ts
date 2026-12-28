/**
 * Shows what a finger presses. A finger has no hover, so without this an item
 * would only light up once the finger has lifted and the item is chosen.
 *
 * `press` marks the item the finger landed on and returns what takes the mark
 * away again. That runs when the press comes to nothing, because the finger
 * scrolls or slides off the item. A press that chooses keeps its mark.
 */
export function showTouchPress<T extends Element>(
  host: HTMLElement,
  itemIn: (event: PointerEvent) => T | undefined,
  press: (item: T) => () => void,
): void {
  let pressed: T | undefined;
  let undo: (() => void) | undefined;

  const release = (): void => {
    undo?.();
    pressed = undo = undefined;
  };

  host.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    pressed = itemIn(event);
    undo = pressed && press(pressed);
  });
  host.addEventListener('pointermove', (event) => {
    if (!pressed || event.pointerType !== 'touch') return;
    const { left, right, top, bottom } = pressed.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) release();
  });
  // The browser sends this when it takes the finger for a scroll.
  host.addEventListener('pointercancel', release);
  host.addEventListener('pointerup', () => {
    pressed = undo = undefined;
  });
}
