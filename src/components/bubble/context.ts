import { createContext } from '@lit/context';
import type { BubbleAlign, BubbleVariant } from './bubble.js';

/** What the content of a bubble takes from it. A new object for each change. */
export interface BubbleState {
  variant: BubbleVariant;
  align: BubbleAlign;
}

export const bubbleContext = createContext<BubbleState>(Symbol('shadcn-bubble'));
