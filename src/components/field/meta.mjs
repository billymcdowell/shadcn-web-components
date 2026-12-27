export default {
  title: 'Field',
  summary: 'A form control with its label, description and error, and the parts to lay out a form.',
  useWhen: 'giving a control a consistent accessible presentation and validation context',
  avoidWhen: 'laying out unrelated prose or controls',
  category: 'Forms',
  gallery: 'Actions and forms',
  example: `<shadcn-field-group>
  <shadcn-field>
    <shadcn-field-label>Email</shadcn-field-label>
    <shadcn-input type="email" name="email" required></shadcn-input>
    <shadcn-field-description>We will never share it.</shadcn-field-description>
    <shadcn-field-error></shadcn-field-error>
  </shadcn-field>
</shadcn-field-group>`,
  guide: `## Naming

The field's control is the one a label points at with \`for\`, else the first control inside, native or shadcn, also inside a \`shadcn-input-group\`. A \`shadcn-field-label\` names it without an \`id\`. \`shadcn-field-description\` and \`shadcn-field-error\` describe it. Parts and controls added later are picked up. An \`aria-label\` or \`aria-labelledby\` on the control wins over the label.

## Errors

\`shadcn-field-error\` is an alert. Keep it in the field and give it text, or set \`errors\`, when the value is wrong; it is linked to the control only while it has content.

\`\`\`js
error.errors = [{ message: 'At least 8 characters.' }, { message: 'At least one digit.' }];
\`\`\`

The field does not validate. Mark the control with \`aria-invalid="true"\` and the field with \`data-invalid="true"\` or \`invalid\`; a field with an error message is coloured as invalid by itself.

## A form with its own error messages

The controls validate as native ones do. This puts the browser's message in the field instead of a bubble, for every control of the form:

\`\`\`html
<form>
  <shadcn-field-group>
    <shadcn-field>
      <shadcn-field-label>Email</shadcn-field-label>
      <shadcn-input type="email" name="email" required></shadcn-input>
      <shadcn-field-error></shadcn-field-error>
    </shadcn-field>
    <shadcn-field>
      <shadcn-field-label>Role</shadcn-field-label>
      <shadcn-select name="role" placeholder="Choose a role" required>
        <shadcn-select-trigger></shadcn-select-trigger>
        <shadcn-select-content>
          <shadcn-select-item value="admin">Administrator</shadcn-select-item>
          <shadcn-select-item value="member">Member</shadcn-select-item>
        </shadcn-select-content>
      </shadcn-select>
      <shadcn-field-error></shadcn-field-error>
    </shadcn-field>
    <shadcn-button type="submit">Invite</shadcn-button>
  </shadcn-field-group>
</form>

<script type="module">
  import '@billy_mcdowell/shadcn-web-components/button';
  import '@billy_mcdowell/shadcn-web-components/select';

  const form = document.querySelector('form');
  const errorOf = (control) => control.closest('shadcn-field').querySelector('shadcn-field-error');

  // \`invalid\` does not bubble, so listen while it goes down.
  form.addEventListener('invalid', (event) => {
    event.preventDefault();
    errorOf(event.target).textContent = event.target.validationMessage;
    if (event.target === form.querySelector(':invalid')) event.target.focus();
  }, true);
  form.addEventListener('input', ({ target }) => {
    if (target.validity.valid) errorOf(target).textContent = '';
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    console.log(Object.fromEntries(new FormData(form))); // { email: 'ada@example.com', role: 'admin' }
  });
</script>
\`\`\`

## Layout

\`orientation="responsive"\` is vertical until its \`shadcn-field-group\` is at least 28rem wide. A \`shadcn-field-label\` around a whole field makes a card for a radio, checkbox or switch.

## The short form

\`<shadcn-field label="Email" helper="Work address." error="">\` needs no parts. \`required\` only draws the asterisk; put \`required\` on the control too.`,
  accessibility:
    'Give every field a label. Use `shadcn-field-set` and `shadcn-field-legend` for a set of choices or related fields.',
  rules: {
    do: 'Put one control in each field, and set `required` and `aria-invalid` on the control itself.',
    dont: 'Do not use `shadcn-field-title` where a `shadcn-field-label` would do: a title is not clickable.',
  },
};
