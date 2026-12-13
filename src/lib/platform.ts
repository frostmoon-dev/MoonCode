export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Renders a keybinding like "mod+shift+p" for the current platform. */
export function formatKeys(binding: string): string {
  return binding
    .split('+')
    .map((k) => {
      switch (k) {
        case 'mod':
          return isMac ? '⌘' : 'Ctrl';
        case 'shift':
          return isMac ? '⇧' : 'Shift';
        case 'alt':
          return isMac ? '⌥' : 'Alt';
        case '`':
          return '`';
        default:
          return k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1);
      }
    })
    .join(isMac ? '' : '+');
}
