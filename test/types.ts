export interface AccessibleNode {
  role: string;
  name: string;
  description: string;
  checked?: boolean | 'mixed' | string;
  disabled?: boolean;
  expanded?: boolean;
  pressed?: boolean | 'mixed' | string;
  required?: boolean;
  selected?: boolean;
  level?: number;
}
