import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './chart.js';
import type { ChartConfig } from './config.js';

const months = ['January', 'February', 'March', 'April', 'May', 'June'];
const devices = () => ({
  labels: months,
  datasets: [
    { key: 'desktop', data: [186, 305, 237, 73, 209, 214] },
    { key: 'mobile', data: [80, 200, 120, 190, 130, 140] },
  ],
});
const config: ChartConfig = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
};
const browsers = () => ({
  labels: ['Chrome', 'Safari', 'Firefox', 'Edge', 'Other'],
  datasets: [{ label: 'Visitors', data: [275, 200, 187, 173, 90] }],
});

const meta: Meta = {
  title: 'Components/Chart',
  component: 'shadcn-chart',
  tags: ['autodocs'],
  argTypes: {
    type: {
      control: 'select',
      options: ['bar', 'line', 'area', 'pie', 'doughnut', 'radar', 'radial', 'polarArea', 'bubble', 'scatter'],
    },
    grid: { control: 'select', options: ['solid', 'dashed', 'none'] },
    indicator: { control: 'select', options: ['dot', 'line', 'dashed'] },
    showData: { control: 'boolean' },
  },
  args: { type: 'bar', grid: 'solid', indicator: 'dot', showData: false },
  render: (args) => {
    const slices = ['pie', 'doughnut', 'radial', 'polarArea'].includes(args.type);
    return html`<div style="max-width:32rem">
      <shadcn-chart
        type=${args.type}
        grid=${args.grid}
        ?show-data=${args.showData}
        aria-label="Visitors"
        .config=${slices ? {} : config}
        .data=${slices ? browsers() : devices()}
      >
        <shadcn-chart-tooltip indicator=${args.indicator}></shadcn-chart-tooltip>
      </shadcn-chart>
    </div>`;
  },
};

export default meta;
type Story = StoryObj;

export const Bar: Story = {};
export const Line: Story = { args: { type: 'line', indicator: 'line' } };
export const Area: Story = { args: { type: 'area', indicator: 'dashed', grid: 'dashed' } };
export const Pie: Story = { args: { type: 'pie' } };
export const Radar: Story = { args: { type: 'radar' } };
export const Radial: Story = { args: { type: 'radial' } };
export const WithTable: Story = { args: { showData: true } };
export const Empty: Story = {
  render: () => html`<shadcn-chart aria-label="Visitors" empty-message="No visits yet"></shadcn-chart>`,
};
