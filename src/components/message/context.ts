/** What the parts of a message, and the bubbles in it, need to know about it. */
import { createContext } from '@lit/context';

export type MessageAlign = 'start' | 'end';

export type MessageTrait =
  /** A bubble with no surface, so header and footer are not indented. */
  | 'ghost'
  /** A footer, which the avatar stays level above. */
  | 'footer';

/** A new object for each change, so that the parts render again. */
export interface MessageState {
  align: MessageAlign;
  ghost: boolean;
  footer: boolean;
  /** A part says whether it gives the message `trait`. */
  report: (part: Element, trait: MessageTrait, present: boolean) => void;
}

export const messageContext = createContext<MessageState>(Symbol('shadcn-message'));
