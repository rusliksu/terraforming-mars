import {normalizeBoardName} from '@/common/boards/BoardName';
import {JSONObject} from '@/common/Types';
import {sanitizeSettingsForStorage} from './TemplateManager';

const SETTINGS_KEY = 'tm_last_settings';

function getLocalStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export class CreateGameSettingsStorage {
  constructor(private readonly storage?: Storage) {
  }

  private getStorage(): Storage | undefined {
    return this.storage ?? getLocalStorage();
  }

  public saveSettings(settings: JSONObject): void {
    const storage = this.getStorage();
    if (storage === undefined) {
      return;
    }
    try {
      storage.setItem(SETTINGS_KEY, JSON.stringify(sanitizeSettingsForStorage(settings, 'lastGame')));
    } catch (err) {
      console.warn('Unable to save create game settings:', err);
    }
  }

  public loadSettings(): JSONObject | undefined {
    const storage = this.getStorage();
    if (storage === undefined) {
      return undefined;
    }
    try {
      const data = storage.getItem(SETTINGS_KEY);
      if (data === null) {
        return undefined;
      }
      const raw = JSON.parse(data) as JSONObject;
      const settings = sanitizeSettingsForStorage(raw, 'lastGame');
      // `JSONProcessor` warns about old board names, but a player can't edit these settings.
      if (Array.isArray(settings.boards)) {
        settings.boards = settings.boards.map((name) => typeof name === 'string' ? normalizeBoardName(name) : name);
      }
      if (typeof settings.board === 'string') {
        settings.board = normalizeBoardName(settings.board);
      }
      if (JSON.stringify(raw) !== JSON.stringify(settings)) {
        storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      }
      return settings;
    } catch (err) {
      console.warn('Unable to load create game settings:', err);
      return undefined;
    }
  }

  public clearSettings(): void {
    const storage = this.getStorage();
    if (storage === undefined) {
      return;
    }
    try {
      storage.removeItem(SETTINGS_KEY);
    } catch (err) {
      console.warn('Unable to clear create game settings:', err);
    }
  }
}
