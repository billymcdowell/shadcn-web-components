export default {
  title: 'Select',
  summary: 'A button that opens a list of options. It works in forms as a native `select` does.',
  useWhen: 'choosing one or several options from a list that needs groups or styled options',
  avoidWhen: 'the system picker is better, as often on phones (use Native Select), or the list is long enough to search (use Combobox)',
  category: 'Actions and selection',
  gallery: 'Actions and forms',
  example: `<shadcn-label for="role">Role</shadcn-label>
<shadcn-select id="role" name="role" placeholder="Choose a role" required>
  <shadcn-select-trigger></shadcn-select-trigger>
  <shadcn-select-content>
    <shadcn-select-item value="admin">Administrator</shadcn-select-item>
    <shadcn-select-item value="member">Member</shadcn-select-item>
  </shadcn-select-content>
</shadcn-select>`,
  accessibility: `The trigger is a \`combobox\` and focus stays on it. The options are in a \`listbox\`, and the trigger names the highlighted one with \`aria-activedescendant\`. In a browser that cannot make that link from a shadow root, the highlighted option is announced instead. A group is named by its label.

Name the select with a \`<label>\`, \`shadcn-label\`, \`shadcn-field\` or \`aria-label\`. A click on a label focuses it and does not open the list.

Closed: Enter, Space, Up and Down open the list at the chosen option, Home and End at the first and last. Typing chooses the option that starts with what you type.

Open: Up and Down move, Home and End jump, Page Up and Page Down move ten, typing moves to an option. Enter, Space and Alt+Up choose. Escape closes. Tab closes, chooses nothing and moves on. Disabled options are skipped.`,
  dependencies: `Select uses \`@floating-ui/dom\`. npm installs it automatically. On a CDN, add it to your import map (see [Getting Started: Dependencies](../../getting-started.mdx#dependencies)).`,
  rules: {
    do: 'Give every item its own `value`, and name the select with a label.',
    dont: 'Do not put buttons, links or fields inside an option.',
  },
  guide: `## The value

\`value\` is the chosen value. With \`multiple\` use \`values\`, an array; the form gets every one of them under \`name\`. A value may be set before its item exists, for options that arrive later.

A user's choice fires the cancelable \`select-value-change\` with \`{ value, values }\`, then \`input\` and \`change\`. Setting \`value\` from a script fires nothing.

## Open state

\`open\` shows or hides the list. A user action first fires the cancelable \`select-open-change\` with \`{ open, reason }\`.

## The trigger

It shows the chosen label, or \`placeholder\`. Put a \`shadcn-select-value\` and an icon in it to draw it yourself. \`size="sm"\` makes it smaller.

The list opens below the trigger, or above when there is no room. It does not move the chosen option over the trigger.`,
};
