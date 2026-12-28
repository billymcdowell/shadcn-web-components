export default {
  title: 'Kbd',
  summary: 'A visual representation of keyboard input.',
  useWhen: 'documenting shortcuts, keys, or command hints',
  avoidWhen: 'creating an interactive keyboard-like button',
  category: 'Data and content',
  gallery: 'Layout and data',
  example: `<span>Save with <shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>S</shadcn-kbd></shadcn-kbd-group></span>`,
  guide: 'Wrap keys that belong together in a `shadcn-kbd-group`. `--kbd-bg`, `--kbd-color` and `--kbd-border` set other colours.',
  accessibility:
    'Keys are read as their text, so prefer words or add hidden text where a symbol would be read badly. A key hint does not register the shortcut.',
};
