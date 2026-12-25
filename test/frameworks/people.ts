import type { DataTableColumn } from '@billy_mcdowell/shadcn-web-components';

// An interface, as rows usually are: it is not a Record.
export interface Person {
  id: number;
  name: string;
}

export const people: Person[] = [
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Grace' },
];

export const columns: DataTableColumn<Person>[] = [{ accessorKey: 'name', header: 'Name', cell: (_value, row) => `${row.id}. ${row.name}` }];
