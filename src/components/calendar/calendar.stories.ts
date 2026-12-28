import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import './calendar.js';
import type { CalendarDayInfo } from './calendar.js';

const meta: Meta = {
  title: 'Components/Calendar',
  component: 'shadcn-calendar',
  tags: ['autodocs'],
  argTypes: {
    mode: { control: 'inline-radio', options: ['single', 'multiple', 'range'] },
    value: { control: 'text', description: 'Chosen date, dates or range.' },
    month: { control: 'text', description: 'First month shown, YYYY-MM.' },
    captionLayout: { control: 'select', options: ['label', 'dropdown', 'dropdown-months', 'dropdown-years'] },
    numberOfMonths: { control: { type: 'number', min: 1, max: 3 } },
    min: { control: 'text' },
    max: { control: 'text' },
    locale: { control: 'text' },
    showWeekNumber: { control: 'boolean' },
    fixedWeeks: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: {
    mode: 'single',
    value: '',
    month: '2026-06',
    captionLayout: 'label',
    numberOfMonths: 1,
    min: '',
    max: '',
    locale: '',
    showWeekNumber: false,
    fixedWeeks: false,
    disabled: false,
  },
  render: (args) => html`
    <shadcn-calendar
      aria-label="Date"
      mode=${args.mode}
      value=${args.value}
      month=${args.month}
      caption-layout=${args.captionLayout}
      number-of-months=${args.numberOfMonths}
      min=${args.min}
      max=${args.max}
      locale=${args.locale}
      ?show-week-number=${args.showWeekNumber}
      ?fixed-weeks=${args.fixedWeeks}
      ?disabled=${args.disabled}
    ></shadcn-calendar>
  `,
};

export default meta;
type Story = StoryObj;

export const Default: Story = {};
export const Selected: Story = { args: { value: '2026-06-21' } };
export const Multiple: Story = { args: { mode: 'multiple', value: '2026-06-08 2026-06-12 2026-06-19' } };
export const Range: Story = { args: { mode: 'range', value: '2026-06-24/2026-07-07', numberOfMonths: 2 } };
export const Dropdowns: Story = { args: { captionLayout: 'dropdown', showWeekNumber: true } };
export const Constrained: Story = { args: { value: '2026-06-21', min: '2026-06-10', max: '2026-06-25' } };
export const Arabic: Story = {
  render: () => html`
    <div dir="rtl">
      <shadcn-calendar
        locale="ar-EG"
        month="2026-06"
        value="2026-06-21"
        aria-label="التاريخ"
        previous-label="الشهر السابق"
        next-label="الشهر التالي"
        selected-label="محدد"
      ></shadcn-calendar>
    </div>
  `,
};
export const Prices: Story = {
  render: () => html`
    <shadcn-calendar
      month="2026-06"
      aria-label="Fare"
      style="--calendar-cell-size: 2.75rem"
      .dayContent=${({ day, outside }: CalendarDayInfo) => (outside ? '' : `£${40 + (day % 7) * 5}`)}
    ></shadcn-calendar>
  `,
};
export const Disabled: Story = { args: { value: '2026-06-21', disabled: true } };
