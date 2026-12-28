import '@billy_mcdowell/shadcn-web-components';
import type {} from '@billy_mcdowell/shadcn-web-components/react';
import type { Input } from '@billy_mcdowell/shadcn-web-components';
import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { columns, people } from './people.ts';

export function ReactApp() {
  const [name, setName] = useState('Ada');
  const [open, setOpen] = useState(false);
  const [fruit, setFruit] = useState('');
  const input = useRef<Input>(null);

  return (
    <>
      <shadcn-input ref={input} name="name" value={name} onInput={(event) => setName(event.currentTarget.value)} />
      <shadcn-button size="sm" data-testid="clear" onClick={() => setName('')}>
        Clear
      </shadcn-button>
      <shadcn-button data-testid="focus" onClick={() => input.current?.focus()}>
        Focus
      </shadcn-button>
      <shadcn-switch checked name="news" className="switch" />

      <shadcn-select value={fruit} onselect-value-change={(event) => setFruit(event.detail.value)}>
        <shadcn-select-trigger size="sm">
          <shadcn-select-value placeholder="Fruit" />
        </shadcn-select-trigger>
        <shadcn-select-content side-offset={8}>
          <shadcn-select-item value="apple">Apple</shadcn-select-item>
        </shadcn-select-content>
      </shadcn-select>

      <shadcn-button data-testid="open" onClick={() => setOpen(true)}>
        Open
      </shadcn-button>
      <shadcn-dialog open={open} ondialog-open-change={(event) => setOpen(event.detail.open)}>
        <shadcn-dialog-content showCloseButton={false}>
          <shadcn-dialog-title>Hello {name}</shadcn-dialog-title>
        </shadcn-dialog-content>
      </shadcn-dialog>

      <shadcn-data-table data={people} columns={columns} pageSize={5} />
      <output>
        {name}, {fruit || 'nothing'}, {open ? 'open' : 'closed'}
      </output>
    </>
  );
}

const never = () => () => {};

/** Leaves its children out of the server's HTML, and of the first render in the browser. */
export function ClientOnly({ children }: { children?: ReactNode }) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? children : null;
}

/** Events that say what they hold. */
export const events = () => [
  <shadcn-alert-dialog onalert-dialog-open-change={(event) => event.detail.reason} />,
  <shadcn-drawer ondrawer-open-change={(event) => event.detail.open} />,
  <shadcn-sheet onsheet-open-change={(event) => event.detail.open} />,
  <shadcn-input-otp oninput-otp-complete={(event) => event.detail.value.length} />,
];

// What the types must refuse.
export const mistakes = () => [
  // @ts-expect-error -- no such variant
  <shadcn-button variant="huge" />,
  // @ts-expect-error -- a property takes a number, not text
  <shadcn-progress value="60" />,
  // @ts-expect-error -- `false` would only remove the attribute; the property is showCloseButton
  <shadcn-dialog-content show-close-button={false} />,
  // @ts-expect-error -- no such element
  <shadcn-buton />,
];
