import type { OverlayRoot } from '../../components/_internal/overlay-root.js';

/**
 * A hover card opens on hover and on keyboard focus, which leaves out a finger.
 * These listeners make a press on the trigger open it too: a tap opens and
 * closes it, and a click or a key opens it, such as after Escape.
 */
export function pressToOpen(card: () => OverlayRoot | null): {
  pointerdown: (event: PointerEvent) => void;
  click: (event: MouseEvent) => void;
} {
  let touched = false;
  return {
    pointerdown: (event) => {
      touched = event.pointerType === 'touch' || event.pointerType === 'pen';
    },
    click: (event) => {
      const root = card();
      // A click with no count came from a key.
      const tap = touched && event.detail > 0;
      touched = false;
      if (root) root.requestOpenChange(tap ? !root.open : true, 'trigger-press');
    },
  };
}
