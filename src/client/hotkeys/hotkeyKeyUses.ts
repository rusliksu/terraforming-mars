// Which shortcuts lie on a key of the drawn keyboard (shortcut dialog): colors the key by group and links key and
// row on hover. Reads the current bindings, so the keyboard follows every change at once.
import {FIXED_HOTKEYS, HOTKEY_ACTIONS, HotkeyGroup} from '@/client/hotkeys/hotkeyActions';
import {codeLabel} from '@/client/hotkeys/hotkeyKeyLabels';
import {KeyboardKey} from '@/client/hotkeys/hotkeyKeyboardLayouts';
import {keysOf} from '@/client/hotkeys/hotkeyStore';

export type KeyUse = {
  id: string;
  group: HotkeyGroup;
  /** Key color */
  color: string;
  /** Short label on the key (English, translated by the keyboard) */
  short: string;
  usesMod: boolean;
};

export function allKeyUses(): Array<KeyUse & {keys: ReadonlyArray<string>}> {
  const uses: Array<KeyUse & {keys: ReadonlyArray<string>}> = HOTKEY_ACTIONS.map((action) => {
    const keys: ReadonlyArray<string> = keysOf(action.id);
    return {
      id: action.id,
      group: action.group,
      color: action.tone ?? action.group,
      short: action.short ?? action.label,
      usesMod: keys.includes('Mod'),
      keys: keys.filter((key) => key !== 'Mod'),
    };
  });
  uses.push({id: 'help', group: 'general', color: 'general', short: 'Help', usesMod: false, keys: FIXED_HOTKEYS.help});
  return uses;
}

/** Character a drawn key shows on this device (real layout where the browser tells it) */
export function drawnCharacter(key: KeyboardKey): string | undefined {
  return (key.code !== undefined ? codeLabel(key.code) : undefined) ?? key.value;
}

// Single keys match the position, combinations the character, the help its "?" (Shift character of the key)
export function keyUses(key: KeyboardKey): Array<KeyUse> {
  if (key.code === undefined) {
    return [];
  }
  const character = drawnCharacter(key);
  return allKeyUses().filter((use) => use.keys.some((value) =>
    use.usesMod ? value === character : value === key.code || (value === '?' && key.shiftValue === '?')));
}
