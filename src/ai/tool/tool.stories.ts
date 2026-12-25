import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './tool.js';

const meta: Meta = {
  title: 'Components/Tool',
  component: 'shadcn-ai-tool',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const States: Story = {
  render: () => html`
    <shadcn-trace style="max-width: 24rem">
      <shadcn-ai-tool name="git status --short" output=" M app/api/chat/route.ts"></shadcn-ai-tool>
      <shadcn-ai-tool name="pnpm dev" status="error" error="Command timed out after 120 seconds."></shadcn-ai-tool>
      <shadcn-ai-tool name="rm -rf dist" approval="denied"></shadcn-ai-tool>
      <shadcn-ai-tool name="pnpm test" status="running"></shadcn-ai-tool>
    </shadcn-trace>
  `,
};

export const Approval: Story = {
  render: () => html`
    <shadcn-ai-tool
      name="rm -rf dist"
      approval="requested"
      approval-description="The command runs in this project."
      style="max-width: 24rem"
    ></shadcn-ai-tool>
  `,
};

export const InputAndOutput: Story = {
  render: () => html`
    <shadcn-ai-tool
      name="Leeds"
      label="Looked up the weather in {name}"
      open
      .input=${{ city: 'Leeds', days: 2 }}
      .output=${{ low: 4, high: 9 }}
      style="max-width: 24rem"
    ></shadcn-ai-tool>
  `,
};
