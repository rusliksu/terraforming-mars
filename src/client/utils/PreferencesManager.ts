import {reactive} from 'vue';
import {safeLocalStorage} from '@/client/utils/SafeLocalStorage';

export type Preferences = {
  learner_mode: boolean,
  enable_sounds: boolean,
  magnify_cards: boolean,
  show_alerts: boolean,
  hide_hand: boolean,
  hide_awards_and_milestones: boolean,
  show_milestone_details: boolean,
  show_award_details: boolean,
  small_cards: boolean,
  remove_background: boolean,
  hide_active_cards: boolean,
  hide_automated_cards: boolean,
  hide_event_cards: boolean,
  hide_tile_confirmation: boolean,
  hide_discount_on_cards: boolean,
  hide_animated_sidebar: boolean,
  debug_view: boolean,
  symbol_overlay: boolean,
  animated_title: boolean,
  experimental_ui: boolean,
  experimental_layout: boolean,
  classic_mobile: boolean,
  remember_create_game_settings: boolean,
  lang: string,
}

export type Preference = keyof Preferences;

const defaults: Preferences = {
  learner_mode: true,
  enable_sounds: true,
  magnify_cards: true,
  show_alerts: true,
  lang: 'en',

  hide_hand: false,
  hide_awards_and_milestones: false,
  show_milestone_details: true,
  show_award_details: true,
  small_cards: false,
  remove_background: false,
  hide_active_cards: false,
  hide_automated_cards: false,
  hide_event_cards: false,
  hide_tile_confirmation: false,
  hide_discount_on_cards: false,
  hide_animated_sidebar: false,

  symbol_overlay: false,
  animated_title: true,

  experimental_ui: false,
  experimental_layout: false,
  classic_mobile: false,
  debug_view: false,

  remember_create_game_settings: false,
};

function isPhone(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) {
    return false;
  }
  // The classic viewport reports 1260px even on phones. Screen size also works in landscape.
  const shortSide = Math.min(window.screen.width, window.screen.height);
  return shortSide > 0 && shortSide < 600;
}

// Older versions persisted both switches, including a mobile opt-out when enabling Wrybit.
// Ignore those local values so a new tab starts with the layout for its device.
function isLayoutPreference(key: Preference): boolean {
  return key === 'experimental_layout' || key === 'classic_mobile';
}

function readPreference(key: Preference): string | null {
  if (!isLayoutPreference(key)) {
    return safeLocalStorage.getItem(key);
  }
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export class PreferencesManager {
  public static INSTANCE = new PreferencesManager();
  private readonly _values: Preferences;

  public static resetForTest() {
    this.INSTANCE = new PreferencesManager();
  }

  private constructor() {
    // Reactive so components update when preferences change, without a page refresh.
    this._values = reactive({...defaults, classic_mobile: isPhone()});
    for (const key of Object.keys(defaults) as Array<Preference>) {
      const value = readPreference(key);
      if (value) {
        this._set(key, value);
      }
    }
  }

  private _set(key: Preference, val: string | boolean) {
    if (key === 'lang') {
      this._values.lang = String(val);
    } else {
      this._values[key] = typeof(val) === 'boolean' ? val : (val === '1');
    }
  }

  // Making this Readonly means that it's Typescript-impossible to
  // set preferences through the fields themselves.
  values(): Readonly<Preferences> {
    return this._values;
  }

  set(name: Preference, val: string | boolean, setOnChange = false): void {
    // Don't set values if nothing has changed.
    if (setOnChange && this._values[name] === val) {
      return;
    }
    this._set(name, val);
    const value = name === 'lang' ? this._values.lang : (this._values[name] ? '1' : '0');
    if (isLayoutPreference(name)) {
      try {
        sessionStorage.setItem(name, value);
      } catch {
        // With storage disabled the selection lasts until the page closes.
      }
    } else {
      safeLocalStorage.setItem(name, value);
    }
  }
}

export function getPreferences(): Readonly<Preferences> {
  return PreferencesManager.INSTANCE.values();
}
