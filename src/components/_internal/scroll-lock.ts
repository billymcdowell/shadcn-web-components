/**
 * Stops the page scrolling while anything holds the lock. The scrollbar's room
 * is kept, so the page does not move when it goes.
 */
let holders = 0;
let unlock: (() => void) | undefined;

function lock(): () => void {
  const root = document.documentElement;
  const { body } = document;
  const restore: (() => void)[] = [];
  const set = (element: HTMLElement, property: string, value: string) => {
    const before = element.style.getPropertyValue(property);
    const priority = element.style.getPropertyPriority(property);
    element.style.setProperty(property, value, 'important');
    restore.push(() => {
      if (before) element.style.setProperty(property, before, priority);
      else element.style.removeProperty(property);
    });
  };

  const scrollbar = window.innerWidth - root.clientWidth;
  if (scrollbar > 0) {
    if (CSS.supports('scrollbar-gutter', 'stable')) set(root, 'scrollbar-gutter', 'stable');
    else set(body, 'padding-right', `${parseFloat(getComputedStyle(body).paddingRight) + scrollbar}px`);
  }
  set(root, 'overflow', 'hidden');
  return () => restore.forEach((each) => each());
}

/** Takes the lock. Returns how to give it back; calling that twice does no harm. */
export function lockScroll(): () => void {
  if (holders === 0) unlock = lock();
  holders += 1;
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holders -= 1;
    if (holders === 0) unlock?.();
  };
}
