import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './test-results.js';

const meta: Meta = {
  title: 'Components/Test Results',
  component: 'shadcn-ai-test-results',
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj;

export const Default: Story = {
  render: () => html`
    <shadcn-ai-test-results
      style="max-width: 24rem"
      .suites=${[
        {
          name: 'user-api.test.ts',
          tests: [
            { name: 'creates a user', status: 'passed' },
            { name: 'updates a user profile', status: 'failed', error: 'Expected status 200, received 500' },
            { name: 'deletes a user', status: 'skipped' },
          ],
        },
      ]}
    ></shadcn-ai-test-results>
  `,
};
