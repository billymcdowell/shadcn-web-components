import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './index.js';
import type { AiFileTreeNode } from './index.js';

const meta: Meta = {
  title: 'AI/File Tree',
  component: 'shadcn-ai-file-tree',
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj;

const file = (path: string): AiFileTreeNode => ({ type: 'file', name: path.split('/').pop()!, path });
const folder = (path: string, children: AiFileTreeNode[], open?: boolean): AiFileTreeNode => ({
  type: 'folder',
  name: path.split('/').pop()!,
  path,
  children,
  open,
});

const files = [
  folder('app', [file('app/layout.tsx'), file('app/page.tsx')]),
  folder('components', [
    folder('components/ui', [file('components/ui/button.tsx')]),
    file('components/login-form.tsx'),
  ]),
];

export const Default: Story = {
  render: () =>
    html`<shadcn-ai-file-tree
      style="max-width: 20rem"
      selected="components/ui/button.tsx"
      .files=${files}
    ></shadcn-ai-file-tree>`,
};

export const Closed: Story = {
  render: () =>
    html`<shadcn-ai-file-tree
      style="max-width: 20rem"
      .files=${[folder('lib', [file('lib/utils.ts')], false), file('package.json')]}
    ></shadcn-ai-file-tree>`,
};
