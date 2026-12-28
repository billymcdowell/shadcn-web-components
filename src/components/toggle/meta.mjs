export default {
  title: 'Toggle',
  summary: 'A pressable control with an on/off pressed state.',
  useWhen: 'toolbar actions such as bold, mute, pin, or favorite',
  avoidWhen: 'changing a persistent setting; use Switch',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: '<shadcn-toggle aria-label="Bold"><strong>B</strong></shadcn-toggle>',
  guide:
    'A user’s press fires `toggle-pressed-change` before `pressed` changes; `preventDefault()` keeps it. Setting `pressed` from a script fires nothing. `variant` is `default` or `outline`, and `size` is `default`, `sm` or `lg`. A toggle is not part of a form’s data.',
  accessibility:
    'It is a real button with `aria-pressed`. Name an icon-only toggle with `aria-label`, and keep the name the same in both states.',
  rules: {
    do: 'Listen for `toggle-pressed-change`, or read `pressed`.',
    dont: 'Do not change the label with the state; `aria-pressed` already says it.',
  },
};
