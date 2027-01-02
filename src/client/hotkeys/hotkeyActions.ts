// Every keyboard shortcut of the game view: id, group in the help dialog, English label (translated like all texts)
// and the default keys. Locked shortcuts are fixed (Enter, Space, Esc, arrows …) and cannot be changed in the help dialog.

/**
 * Keys of a shortcut: a single key is a physical position (KeyboardEvent.code, e.g. 'KeyQ', 'Slash'); a combination
 * is 'Mod' (⌘ on Mac, Ctrl elsewhere) plus a character (KeyboardEvent.key, letters uppercase), like the system does
 */
export type HotkeyKeys = ReadonlyArray<string>;

export type HotkeyGroup = 'general' | 'selection';

export type HotkeyAction = {
  id: string;
  group: HotkeyGroup;
  label: string;
  /** Second line of the label in the list, set apart on purpose instead of a random wrap */
  detail?: string;
  /** Short label on the drawn keyboard, when the label is too long for a key */
  short?: string;
  /** Default keys; single keys by physical position */
  keys: HotkeyKeys;
  /** Fixed key, shown in the dialog but not editable */
  locked?: boolean;
  /** Optional color of the label in the dialog */
  tone?: 'success' | 'danger';
};

export const HOTKEY_ACTIONS: ReadonlyArray<HotkeyAction> = [
  {id: 'setup-menu', group: 'general', label: 'Setup menu', short: 'Menu', keys: ['Backquote']},
  {id: 'log-search', group: 'general', label: 'Search the log', short: 'Log', keys: ['Slash']},
  {id: 'undo', group: 'general', label: 'Undo', keys: ['Mod', 'Z']},
  {id: 'rate-ai', group: 'general', label: 'Rate AI decision', short: 'AI', keys: ['KeyI']},
  {id: 'select-all', group: 'selection', label: 'Select all', short: 'All', keys: ['Mod', 'A']},
  {id: 'amount', group: 'selection', label: 'Move through cards / change amount', short: 'Move', keys: ['ArrowLeft', 'ArrowRight'], locked: true},
  {id: 'scroll', group: 'selection', label: 'Move through cards / scroll', detail: '(Enter chooses)', short: 'Move', keys: ['ArrowUp', 'ArrowDown'], locked: true},
  {id: 'confirm', group: 'selection', label: 'Binding', detail: '(costs / ends)', keys: ['Enter'], locked: true},
  {id: 'proceed', group: 'selection', label: 'Continue', detail: '(normal steps)', keys: ['Space'], locked: true},
  {id: 'cancel', group: 'selection', label: 'Cancel / discard', detail: 'Close / no', short: 'Cancel', keys: ['Escape'], locked: true},
];

/** Shortcuts outside the game view, fixed and not listed in the help dialog */
export const FIXED_HOTKEYS: Readonly<Record<string, HotkeyKeys>> = {
  'create-game': ['Mod', 'Enter'],
  'help': ['?'],
};


export function findHotkeyAction(id: string): HotkeyAction | undefined {
  return HOTKEY_ACTIONS.find((action) => action.id === id);
}
