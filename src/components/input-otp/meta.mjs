export default {
  title: 'Input OTP',
  summary: 'A form-associated control for fixed-length one-time codes.',
  useWhen: 'verification, authentication, or recovery codes',
  avoidWhen: 'passwords, PIN setup, or arbitrary numeric input',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: '<shadcn-input-otp name="code" length="6" mode="numeric" aria-label="Verification code" required></shadcn-input-otp>',
};
