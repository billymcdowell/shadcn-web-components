export default {
  title: 'Input OTP',
  summary: 'A form control for fixed-length one-time codes, shown as separate slots.',
  useWhen: 'verification, authentication, or recovery codes',
  avoidWhen: 'asking for a password, a new PIN or a number that is not a code',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-input-otp name="code" aria-label="Verification code" required>
  <shadcn-input-otp-group>
    <shadcn-input-otp-slot></shadcn-input-otp-slot>
    <shadcn-input-otp-slot></shadcn-input-otp-slot>
    <shadcn-input-otp-slot></shadcn-input-otp-slot>
  </shadcn-input-otp-group>
  <shadcn-input-otp-separator></shadcn-input-otp-separator>
  <shadcn-input-otp-group>
    <shadcn-input-otp-slot></shadcn-input-otp-slot>
    <shadcn-input-otp-slot></shadcn-input-otp-slot>
    <shadcn-input-otp-slot></shadcn-input-otp-slot>
  </shadcn-input-otp-group>
</shadcn-input-otp>`,
  guide: `## Layout

Without children it draws \`length\` slots: \`<shadcn-input-otp length="6"></shadcn-input-otp>\`. With your own groups and slots, the number of slots is the length unless \`length\` says otherwise.

## Characters

Digits only by default. \`mode="text"\` takes anything. \`pattern\` is a regular expression that what has been typed has to match as a whole, so it has to allow a partial code: \`[A-Za-z0-9]*\`, not \`[A-Za-z0-9]{6}\`. Characters that do not match are dropped from pasted and autofilled text.

## In forms

The value is submitted under \`name\`, \`required\` means complete, and a reset goes back to the \`value\` attribute. Listen for \`input-otp-complete\` to verify a code as soon as it is full.`,
  accessibility:
    'Assistive technology meets one text input. It is called "One-time password" until you name it with `aria-label`, a `shadcn-label` or a `shadcn-field` label.',
  rules: {
    do: 'Say how many characters the code has, in the label or a description.',
    dont: 'Do not put other controls between the slots.',
  },
};
