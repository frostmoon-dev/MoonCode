import { useEffect } from 'react';
import { getCommands, type Command } from './registry';
import { isMac } from '../lib/platform';

/** Normalizes a KeyboardEvent to "mod+shift+p" form. */
function chord(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (isMac ? e.metaKey : e.ctrlKey) parts.push('mod');
  if (isMac && e.ctrlKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey) parts.push('shift');
  // e.code keeps the physical key when Alt/Shift change e.key (e.g. Alt+N → "˜" on macOS).
  let key = e.key.toLowerCase();
  if (e.code.startsWith('Key')) key = e.code.slice(3).toLowerCase();
  else if (e.code.startsWith('Digit')) key = e.code.slice(5);
  else if (e.code === 'Backquote') key = '`';
  else if (e.code === 'Backslash') key = '\\';
  else if (e.code === 'BracketLeft') key = '[';
  else if (e.code === 'BracketRight') key = ']';
  else if (e.code === 'Equal') key = '=';
  else if (e.code === 'Minus') key = '-';
  parts.push(key);
  return parts.join('+');
}

/** Global keybindings, captured before Monaco or xterm see the key. */
export function useKeybindings() {
  useEffect(() => {
    let map: Map<string, Command> | null = null;
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) return;
      map ??= new Map(getCommands().filter((c) => c.keybinding).map((c) => [c.keybinding!, c]));
      const cmd = map.get(chord(e));
      if (!cmd) return;
      e.preventDefault();
      e.stopPropagation();
      void cmd.run();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, []);
}
